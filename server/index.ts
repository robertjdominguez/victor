import { createNotesService, type NotesService } from "@victor/notes";
import { createAgentService, type AgentService } from "@victor/agent";
import {
  createNotesJsonStorage,
  createNotesMemoryStorage,
  createNotesPostgresStorage,
  createAgentMemoryStorage,
  createOllamaModelClient,
} from "@victor/storage";
import { createNotesRoutes, type NotesRoutes } from "./routes.ts";
import { createAgentRoutes, buildNotesTools, type AgentRoutes } from "./agent-routes.ts";

/**
 * `dir`, `store`, `databaseUrl`: how a face composes the notes domain.
 */
export interface ComposeOptions {
  /** the JSON store's directory; default "notes" (explicit when passed) */
  dir?: string;
  /**
   * "memory" skips the disk entirely (embedding, tests); "postgres"
   * trades the file for a shared database; default "json"
   */
  store?: "json" | "memory" | "postgres";
  /** the Postgres connection URL; wins over NOTES_DATABASE_URL */
  databaseUrl?: string;
}

/**
 * Transport options: CORS is a transport choice (same family as the
 * port), not a domain rule, so it sits with the HTTP face.
 */
export interface ServerOptions extends ComposeOptions {
  /** port to listen on; wins over the PORT environment (0 = let the OS choose) */
  port?: number;
  /** which origins may cross (CORS); wins over NOTES_CORS_ORIGIN */
  corsOrigin?: string | string[];
  /**
   * Enable the agent domain on this HTTP face. When false, /agent
   * routes are not mounted and the notes face serves everything.
   * The agent needs a model; this flag is the explicit choice to
   * accept one. Default: false.
   */
  agent?: boolean;
  /**
   * Ollama base URL for the agent model; wins over OLLAMA_BASE_URL.
   * Only meaningful when agent is enabled.
   */
  agentOllamaBaseUrl?: string;
  /**
   * The agent model name (e.g. "qwen3:27b"). When set, the agent
   * domain is enabled (equivalent to agent: true). Wins over
   * AGENT_MODEL. When neither is set and agent is not explicitly
   * true, the agent is disabled.
   */
  agentModel?: string;
}

/**
 * The one shared choice about the notes domain: which storage it
 * speaks on. Every face (HTTP, MCP) composes through this, so a face
 * stays a pure mapping layer, and swapping the storage means changing
 * this function once, everywhere at once.
 */
export function composeNotesService(
  options: ComposeOptions = {},
): NotesService {
  const storage =
    options.store === "memory"
      ? createNotesMemoryStorage()
      : options.store === "postgres"
        ? createNotesPostgresStorage(
            options.databaseUrl ??
              process.env.NOTES_DATABASE_URL ??
              (() => {
                throw new Error(
                  "store is 'postgres' but there is no database URL: " +
                    "pass databaseUrl or set NOTES_DATABASE_URL",
                );
              })(),
          )
        : createNotesJsonStorage(options.dir ?? "notes");

  return createNotesService({ storage });
}

/**
 * The environment contract, identical for every face: NOTES_STORE picks
 * the store (json on disk by default; memory; postgres), NOTES_DIR
 * locates the json store. The port is an HTTP concern; it stays with the
 * HTTP face.
 */
export function composeOptionsFromEnv(): ComposeOptions {
  const store = (process.env.NOTES_STORE ?? "json") as NonNullable<
    ComposeOptions["store"]
  >;
  return store === "json" ? { dir: process.env.NOTES_DIR } : { store };
}

/**
 * The CORS origin(s) may cross from the browser: a comma-separated
 * list (the env contract is one line, so it is a string) and an
 * explicit value when composed. The wildcard "*" is a supported
 * value for a public API; the default (no origin) lets no browser through.
 */
export function resolveCorsOrigin(
  explicit?: string | string[],
): string | string[] | undefined {
  if (explicit !== undefined) return explicit;
  const raw = process.env.NOTES_CORS_ORIGIN;
  if (raw === undefined || raw === "") return undefined;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Port resolution: an explicit option is a programming choice and always
 * wins; otherwise PORT from the environment is a deployment choice
 * (containers, CI); neither = an ephemeral port, the safe default for
 * tests and tools. A PORT that cannot be a port is a startup error, not
 * a silent fallback — a bad deployment choice must fail loudly.
 */
function resolvePort(explicit?: number): number {
  if (explicit !== undefined) return explicit;
  const raw = process.env.PORT;
  if (raw === undefined || raw === "") return 0;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 0 and 65535, got "${raw}"`,
    );
  }
  return port;
}

/**
 * Compose the agent service from the options. Returns null when any
 * prerequisite is missing (no model name, or agent explicitly disabled).
 *
 * The notes service is reused — the agent's tools wrap the same
 * NotesService, so /agent and /notes see the same data.
 */
function composeAgentService(
  notesService: NotesService,
  options: ServerOptions = {},
): AgentService | null {
  const model = options.agentModel ?? process.env.AGENT_MODEL;
  if (model === undefined || model === "") {
    if (options.agent === false) return null;
    // agent not explicitly enabled and no model: skip it silently
    return null;
  }

  const baseUrl =
    options.agentOllamaBaseUrl ??
    process.env.OLLAMA_BASE_URL ??
    "http://localhost:11434";

  const modelClient = createOllamaModelClient({ model, baseUrl });
  const tools = buildNotesTools(notesService);

  return createAgentService({
    tools,
    model: modelClient,
    storage: createAgentMemoryStorage(),
  });
}

/**
 * The composition root: the composition (composeNotesService), the
 * protocol (the routes), and the socket (Bun.serve) are each a swappable
 * piece. It returns the base URL: the one promise the server makes.
 *
 * When the agent domain is enabled, the fetch handler dispatches notes
 * first (which owns /notes/*), then agent (which owns /agent/*), then 404.
 * Notes routes check their own prefix first and return a 404 for anything
 * that isn't /notes/*, so the notes 404 is a safe signal to try the agent
 * routes next. This ordering deliberately favors the established domain.
 */
export function createServer(options: ServerOptions = {}): string {
  const notesService = composeNotesService(options);

  const corsConfig = {
    origin:
      options.corsOrigin ??
      resolveCorsOrigin() ??
      (process.env.NOTES_CORS_ORIGIN
        ? (process.env.NOTES_CORS_ORIGIN as string | string[])
        : undefined),
  };

  const log = (error: unknown) => console.error(error);

  const notesRoutes = createNotesRoutes({
    service: notesService,
    log,
    cors: corsConfig,
  });

  const agentService = composeAgentService(notesService, options);
  const agentRoutes: AgentRoutes | null = agentService
    ? createAgentRoutes({ service: agentService, log, cors: corsConfig })
    : null;

  const dispatch = async (req: Request, url: URL): Promise<Response> => {
    const path = url.pathname;

    // Route /agent/* to the agent routes when the agent domain is enabled,
    // before trying notes. Agent routes handle their own 404 for unknown
    // paths under /agent, and notes handles everything else.
    if (agentRoutes && (path === "/agent" || path.startsWith("/agent/"))) {
      return agentRoutes.handle(req, url);
    }

    // Everything else (notes paths, unknown paths not belonging to agent)
    // goes through the notes routes first.
    return notesRoutes.handle(req, url);
  };

  const server = Bun.serve({
    port: resolvePort(options.port),
    fetch: (req) => dispatch(req, new URL(req.url)),
  });

  return `http://localhost:${server.port}`;
}

/** `bun server/index.ts` — the server for a person's shell. */
if (import.meta.main) {
  const url = createServer(composeOptionsFromEnv());
  console.log(`victor: ${url}`);
}
