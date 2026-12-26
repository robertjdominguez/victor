import { NotesError, type NotesService } from "@victor/notes";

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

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
function domainFailure(err: NotesError): Response {
  const status = err.code === "NOT_FOUND" ? 404 : 400;
  return json(err.toJSON(), status);
}

export interface NotesRoutes {
  handle(req: Request, url: URL): Promise<Response>;
}

export interface NotesRoutesOptions {
  service: NotesService;
  /** where unexpected failures go: the caller's choice, not the routes' */
  log: (error: unknown) => void;
}

export function createNotesRoutes({
  service,
  log,
}: NotesRoutesOptions): NotesRoutes {
  return {
    async handle(req, url) {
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
        );
      }

      const id = match[1];
      try {
        if (id === undefined) {
          if (req.method === "GET") return json(await service.list());
          if (req.method === "POST") {
            const note = await service.create(await readBody(req));
            return json(note, 201);
          }
        } else {
          if (req.method === "GET") return json(await service.get(id));
          if (req.method === "PATCH") {
            return json(await service.update(id, await readBody(req)));
          }
          if (req.method === "DELETE") {
            await service.delete(id);
            return new Response(null, { status: 204 });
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
        );
      } catch (err) {
        if (err instanceof MalformedBodyError) return json(err.toJSON(), 400);
        if (err instanceof NotesError) return domainFailure(err);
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
        );
      }
    },
  };
}
