import { createNotesService } from "@victor/notes";
import {
  createNotesJsonStorage,
  createNotesMemoryStorage,
  createNotesPostgresStorage,
} from "@victor/storage";
import { createNotesRoutes } from "./routes.ts";

/**
 * The composition root: the single place where the choices are made.
 * The domain is wired to a storage (JSON-on-disk by default; memory or
 * Postgres on request), unexpected failures are given a sink (console
 * today; a file or a logger would be the same one-line swap), and the
 * result is exposed over HTTP through the routes.
 *
 * It returns the base URL: the one promise the server makes.
 */
export interface ServerOptions {
  /** the JSON store's directory; default "notes" (explicit when passed) */
  dir?: string;
  /**
   * "memory" skips the disk entirely (embedding, tests); "postgres"
   * trades the file for a shared database; default "json"
   */
  store?: "json" | "memory" | "postgres";
  /** the Postgres connection URL; wins over NOTES_DATABASE_URL */
  databaseUrl?: string;
  /** port to listen on; wins over the PORT environment (0 = let the OS choose) */
  port?: number;
}

/**
 * Port resolution: an explicit option is a programming choice and always
 * wins; otherwise PORT from the environment is a deployment choice
 * (containers, CI); neither = an ephemeral port, the safe default for tests
 * and tools. A PORT that cannot be a port is a startup error, not a silent
 * fallback — a bad deployment choice must fail loudly.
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

export function createServer(options: ServerOptions = {}): string {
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

  const service = createNotesService({ storage });

  const routes = createNotesRoutes({
    service,
    log: console.error, // the choice: where failures speak. Only here.
  });

  const server = Bun.serve({
    port: resolvePort(options.port),
    fetch: (req) => routes.handle(req, new URL(req.url)),
  });

  return `http://localhost:${server.port}`;
}

/** `bun server/index.ts` — the server for a person's shell. */
if (import.meta.main) {
  const store = (process.env.NOTES_STORE ?? "json") as NonNullable<
    ServerOptions["store"]
  >;
  const url =
    store === "json"
      ? createServer({ dir: process.env.NOTES_DIR })
      : createServer({ store });
  console.log(`notes: ${url}`);
}
