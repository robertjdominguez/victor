import { createNotesRoutes } from "./http/routes.ts";
import { createAgentRoutes } from "./http/agent-routes.ts";
import type { HttpRoutes } from "./http-routes.ts";
import {
  composeNotesService,
  composeAgentService,
  composeOptionsFromEnv,
  type AgentComposeOptions,
} from "./services/index.ts";

export type { ComposeOptions } from "./services/index.ts";

/**
 * Transport options: CORS is a transport choice (same family as the
 * port), not a domain rule, so it sits with the HTTP face.
 */
export interface ServerOptions extends AgentComposeOptions {
  /** port to listen on; wins over the PORT environment (0 = let the OS choose) */
  port?: number;
  /** which origins may cross (CORS); wins over NOTES_CORS_ORIGIN */
  corsOrigin?: string | string[];
}

/**
 * The CORS origin(s) may cross from the browser: a comma-separated list
 * (the env contract is one line, so it is a string) and an explicit
 * value when composed. The wildcard "*" is a supported value for a
 * public API; the default (no origin) lets no browser through.
 */
function resolveCorsOrigin(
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
 * The composition root: the composition (composeNotesService), the
 * protocol (the routes), and the socket (Bun.serve) are each a
 * swappable piece. It returns the base URL: the one promise the
 * server makes.
 *
 * The root dispatches over an HttpRoutes registry. Notes is always
 * present; the agent route object is added when a model is configured.
 * The root does not name any domain: each route object carries its
 * domain, its match rule, and its handler, so adding a domain is an
 * additive change.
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

  const agentService = composeAgentService(notesService, options);
  const routes: HttpRoutes[] = [
    createNotesRoutes({
      service: notesService,
      log,
      cors: corsConfig,
    }),
  ];

  if (agentService) {
    routes.push(
      createAgentRoutes({
        service: agentService,
        log,
        cors: corsConfig,
      }),
    );
  }

  const dispatch = (req: Request, url: URL): Promise<Response> => {
    const route = routes.find((r) => r.matches(url));
    if (route) return route.handle(req, url);
    return Promise.resolve(
      new Response(
        JSON.stringify({
          error: {
            code: "UNKNOWN_PATH",
            message: "unknown resource",
            issues: [],
          },
        }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        },
      ),
    );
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
