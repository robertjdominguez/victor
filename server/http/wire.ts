/**
 * What every domain's HTTP module needs to speak JSON over the wire:
 * responses, CORS headers, and body parsing. No domain names here.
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
export interface RoutesCors {
  /** which origins may cross; default: none (no CORS headers) */
  origin?: string | string[];
}

export function corsHeaders(requested?: string, cors?: RoutesCors): Headers {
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

export function json(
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
export const hasCors = (h: Headers) => h.has("access-control-allow-origin");

/** The adapter's own failure: well-formed enough to carry the contract. */
export class MalformedBodyError extends Error {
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

export async function readBody(req: Request): Promise<Record<string, unknown>> {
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
