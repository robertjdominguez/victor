import { {{Plural}}Error, type {{Plural}}Service } from "@victor/{{name}}";
import type { HttpRoutes } from "./http-routes.ts";
import {
  corsHeaders,
  hasCors,
  json,
  MalformedBodyError,
  readBody,
  type RoutesCors,
} from "./wire.ts";

export interface {{Plural}}RoutesOptions {
  service: {{Plural}}Service;
  /** where unexpected failures go */
  log: (error: unknown) => void;
  /** the origin(s) a browser may call from */
  cors?: RoutesCors;
}

/** {{title}} over HTTP: it maps requests to the service, it does not decide. */
export function create{{Plural}}Routes({
  service,
  log,
  cors,
}: {{Plural}}RoutesOptions): HttpRoutes {
  return {
    domain: "{{name}}",
    matches: ({ pathname }) =>
      pathname === "/{{name}}" || pathname.startsWith("/{{name}}/"),

    async handle(req, url) {
      const h = corsHeaders(req.headers.get("origin") ?? undefined, cors);
      const refuse = (status: number, code: string, message: string) =>
        json({ error: { code, message, issues: [] } }, status, h);

      const match = /^\/{{name}}(?:\/([^/]+))?$/.exec(url.pathname);
      if (!match || (req.method === "OPTIONS" && !hasCors(h)))
        return refuse(404, "UNKNOWN_PATH", "unknown resource");
      if (req.method === "OPTIONS") {
        h.set(
          "access-control-allow-methods",
          "GET, POST, PATCH, DELETE, OPTIONS",
        );
        h.set("access-control-allow-headers", "content-type");
        h.set("access-control-max-age", "600");
        return new Response(null, { status: 204, headers: h });
      }

      // The service checks every input against the contract; the casts
      // below only say so to the compiler.
      const id = match[1];
      try {
        if (id === undefined) {
          if (req.method === "GET") return json(await service.list(), 200, h);
{{#if create}}
          if (req.method === "POST") {
            const body = await readBody(req);
            return json(await service.create(body as never), 201, h);
          }
{{/if}}
        } else {
          if (req.method === "GET") return json(await service.get(id), 200, h);
{{#if update}}
          if (req.method === "PATCH") {
            const body = await readBody(req);
            return json(await service.update(id, body as never), 200, h);
          }
{{/if}}
{{#if delete}}
          if (req.method === "DELETE") {
            await service.delete(id);
            return new Response(null, { status: 204, headers: h });
          }
{{/if}}
        }
        return refuse(
          405,
          "METHOD_NOT_ALLOWED",
          `no such route: ${req.method} ${url.pathname}`,
        );
      } catch (err) {
        if (err instanceof MalformedBodyError) return json(err.toJSON(), 400, h);
        if (err instanceof {{Plural}}Error)
          return json(err.toJSON(), err.code === "NOT_FOUND" ? 404 : 400, h);
        log(err);
        return refuse(500, "INTERNAL", "unexpected failure");
      }
    },
  };
}
