import { NotesError, type NotesService } from "@victor/notes";
import type { HttpRoutes } from "../http-routes.ts";

/**
 * The HTTP face: a translation from requests to the service's
 * operations, and from the domain's error contract onto the wire.
 *
 * Web standards only (Request, Response, URL) — Bun is a choice made
 * elsewhere (the composition root); nothing here knows about Bun.
 * No domain rules live in this file: it maps, it does not decide.
 *
 * Even where to speak is not decided here: unexpected failures are
 * handed to the caller's `log`. A sink (console, file, nowhere) is a
 * choice the composition root makes, like storage and transport.
 */

const JSON_HEADERS = { "content-type": "application/json" } as const;

/**
 * CORS: which origins may drive the API from a browser. A transport
 * choice (same as the port), not a domain rule, so it lives here. The
 * value is an exact origin (no wildcards) so we can prove it in a
 * test; a deployment that needs a wider allow-list passes one in.
 * "*" is a supported value (for a public API). Requests without an
 * Origin (curl, the MCP, same-origin) get no CORS headers — they do
 * not need any.
 */
export interface NotesRoutesCors {
  /** which origins may cross; default: none (no CORS headers) */
  origin?: string | string[];
}

function corsHeaders(requested?: string, cors?: NotesRoutesCors): Headers {
  if (!cors || !requested) return new Headers();
  const allowed = Array.isArray(cors.origin) ? cors.origin : [cors.origin];
  for (const o of allowed) {
    if (o === "*" || o === requested) {
      const h = new Headers();
      h.set("access-control-allow-origin", o === "*" ? "*" : requested);
      h.set("vary", "origin");
      if (o !== "*") h.set("access-control-allow-credentials", "true");
      return h;
    }
  }
  return new Headers();
}

function json(
  body: unknown,
  status = 200,
  cors: Headers = new Headers(),
): Response {
  const headers = new Headers({ ...JSON_HEADERS, ...Object.fromEntries(cors) });
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * `Headers` has no portable `size` (Bun's does not implement the
 * WHATWG field — `h.size` is `undefined`), so "is this an empty cors
 * bag?" becomes "is there no allow-origin in it?" — the one header
 * that marks a matched origin.
 */
const hasCors = (h: Headers) => h.has("access-control-allow-origin");

/** The adapter's own failure: well-formed enough to carry the contract. */
class MalformedBodyError extends Error {
  constructor() {
    super("the request body must be a JSON object");
    this.name = "MalformedBodyError";
  }

  toJSON() {
    return {
      error: { code: "MALFORMED_BODY", message: this.message, issues: [] },
    };
  }
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = (await req.text()).trim();
  if (text === "") return {};
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new MalformedBodyError();
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new MalformedBodyError();
  }
  return value as Record<string, unknown>;
}

/**
 * The domain's failures become the wire's failures: one code-to-status
 * decision (NOT_FOUND is 404, anything else is a 400 the client fix),
 * and the body is the domain's own toJSON() — the machine-readable
 * contract a person's client and an agent's script both rely on.
 */
function domainFailure(cors: Headers, err: NotesError): Response {
  const status = err.code === "NOT_FOUND" ? 404 : 400;
  return json(err.toJSON(), status, cors);
}

export interface NotesRoutes extends HttpRoutes {
  handle(req: Request, url: URL): Promise<Response>;
}

export interface NotesRoutesOptions {
  service: NotesService;
  /** where unexpected failures go: the caller's choice, not the routes' */
  log: (error: unknown) => void;
  /** CORS: the origin(s) a browser may call from; optional */
  cors?: NotesRoutesCors;
}

export function createNotesRoutes({
  service,
  log,
  cors,
}: NotesRoutesOptions): NotesRoutes {
  const originOf = (req: Request) => req.headers.get("origin") ?? undefined;
  const corsH = (req: Request) => corsHeaders(originOf(req), cors);
  const matches = (url: URL) =>
    url.pathname === "/notes" || url.pathname.startsWith("/notes/");
  return {
    domain: "notes",
    matches,
    async handle(req, url) {
      if (req.method === "OPTIONS") {
        const h = corsH(req);
        if (!hasCors(h)) {
          return json(
            {
              error: {
                code: "UNKNOWN_PATH",
                message: "unknown resource",
                issues: [],
              },
            },
            404,
          );
        }
        h.set(
          "access-control-allow-methods",
          "GET, POST, PATCH, DELETE, OPTIONS",
        );
        h.set("access-control-allow-headers", "content-type");
        h.set("access-control-max-age", "600");
        return new Response(null, { status: 204, headers: h });
      }

      const match = /^\/notes(?:\/([^/]+))?$/.exec(url.pathname);
      if (!match) {
        return json(
          {
            error: {
              code: "UNKNOWN_PATH",
              message: "unknown resource",
              issues: [],
            },
          },
          404,
          corsH(req),
        );
      }

      const id = match[1];

      // /notes/search is a reserved operation, not a note id: NoteSchema.id
      // is a uuid and can never read as "search", so the collision is
      // impossible and the one-route shape (an id, or none, or search)
      // stands. Search is a different operation from the collection's
      // GET, so it is its own route rather than a q-parameter on it.
      if (id === "search") {
        if (req.method === "GET") {
          const query = url.searchParams.get("q") ?? "";
          try {
            const notes = await service.search(query);
            return json({ notes, query, count: notes.length }, 200, corsH(req));
          } catch (err) {
            if (err instanceof NotesError)
              return domainFailure(corsH(req), err);
            log(err);
            return json(
              {
                error: {
                  code: "INTERNAL",
                  message: "unexpected failure searching notes",
                  issues: [],
                },
              },
              500,
              corsH(req),
            );
          }
        } else {
          return json(
            {
              error: {
                code: "METHOD_NOT_ALLOWED",
                message: `no such route: ${req.method} /notes/search`,
                issues: [],
              },
            },
            405,
            corsH(req),
          );
        }
      }

      try {
        if (id === undefined) {
          if (req.method === "GET")
            return json(await service.list(), 200, corsH(req));
          if (req.method === "POST") {
            const note = await service.create(await readBody(req));
            return json(note, 201, corsH(req));
          }
        } else {
          if (req.method === "GET")
            return json(await service.get(id), 200, corsH(req));
          if (req.method === "PATCH") {
            return json(
              await service.update(id, await readBody(req)),
              200,
              corsH(req),
            );
          }
          if (req.method === "DELETE") {
            await service.delete(id);
            return new Response(null, { status: 204, headers: corsH(req) });
          }
        }
        return json(
          {
            error: {
              code: "METHOD_NOT_ALLOWED",
              message: `no such route: ${req.method} ${url.pathname}`,
              issues: [],
            },
          },
          405,
          corsH(req),
        );
      } catch (err) {
        if (err instanceof MalformedBodyError)
          return json(err.toJSON(), 400, corsH(req));
        if (err instanceof NotesError) return domainFailure(corsH(req), err);
        log(err);
        return json(
          {
            error: {
              code: "INTERNAL",
              message: "unexpected failure",
              issues: [],
            },
          },
          500,
          corsH(req),
        );
      }
    },
  };
}
