import { createNotesService } from "@victor/notes";
import {
  createNotesJsonStorage,
  createNotesMemoryStorage,
} from "@victor/storage";
import { createNotesRoutes } from "./routes.ts";

/**
 * The composition root: the single place where the choices are made.
 * The domain is wired to a storage (JSON-on-disk by default, memory on
 * request), unexpected failures are given a sink (console today; a file
 * or a logger would be the same one-line swap), and the result is
 * exposed over HTTP through the routes.
 *
 * It returns the base URL: the one promise the server makes.
 */
export interface ServerOptions {
  /** the JSON store's directory; default "notes" (explicit when passed) */
  dir?: string;
  /** "memory" skips the disk entirely (embedding, tests); default "json" */
  store?: "json" | "memory";
  /** port to listen on; 0 = let the OS choose (default) */
  port?: number;
}

export function createServer(options: ServerOptions = {}): string {
  const service = createNotesService({
    storage:
      options.store === "memory"
        ? createNotesMemoryStorage()
        : createNotesJsonStorage(options.dir ?? "notes"),
  });

  const routes = createNotesRoutes({
    service,
    log: console.error, // the choice: where failures speak. Only here.
  });

  const server = Bun.serve({
    port: options.port ?? 0,
    fetch: (req) => routes.handle(req, new URL(req.url)),
  });

  return `http://localhost:${server.port}`;
}

/** `bun server/index.ts` — the server for a person's shell. */
if (import.meta.main) {
  const url = createServer({ dir: process.env.NOTES_DIR });
  console.log(`notes: ${url}`);
}
