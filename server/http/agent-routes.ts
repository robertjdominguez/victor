import {
  type AgentService,
  type AgentStep,
  type AgentTool,
  RunSchema,
  AgentError,
} from "@victor/agent";
import {
  type NotesService,
  NotesError,
  CreateNoteSchema,
  UpdateNoteSchema,
} from "@victor/notes";
import { z, ZodError } from "zod";
import type { HttpRoutes } from "./http-routes.ts";

/**
 * The HTTP face for the agent domain. Translates requests to the
 * service and the domain's error contract onto the wire, no domain
 * rules in this file.
 *
 * The operations:
 *
 *   POST /agent         — run the harness, return the finished run (JSON)
 *   POST /agent/stream  — run the harness, emit each step as an SSE event
 *
 *   GET /agent/conversations      — past conversations, latest first
 *   GET /agent/conversations/:id  — one conversation, with its runs
 *
 * A run accepts an optional `conversationId`, which files it under that
 * conversation, and an optional `context` field: an array of prior turns
 * (each { goal, steps, answer? }) the harness will seed its model
 * context with, so the run continues a thread rather than starting a
 * new one.
 *
 * SSE event format:
 *
 *   event: step
 *   data: {"kind":"tool","tool":"notes_create","args":{...},"result":{...},"isError":false}
 *
 *   event: step
 *   data: {"kind":"answer_delta","text":"..."}
 *   (repeated, zero or more times, only when the model streams)
 *
 *   event: step
 *   data: {"kind":"answer","summary":"..."}
 *
 *   event: done
 *   data: {"status":"completed"}   (or "failed" / "max-steps")
 *
 * Each event is separated by a blank line. Content-Type is
 * text/event-stream. The response ends when the run finishes and
 * the stream closes.
 */

const JSON_HEADERS = { "content-type": "application/json" } as const;

function json(
  body: unknown,
  status = 200,
  cors: Headers = new Headers(),
): Response {
  const headers = new Headers({
    ...JSON_HEADERS,
    ...Object.fromEntries(cors),
  });
  return new Response(JSON.stringify(body), { status, headers });
}

function sseResponse(cors: Headers): Headers {
  const h = new Headers({
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    ...Object.fromEntries(cors),
  });
  return h;
}

function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** CORS: same rules as the notes face. */
function corsHeaders(
  requested?: string,
  cors?: { origin?: string | string[] },
): Headers {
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
 * Translate the agent domain's errors (and the zod validation errors
 * that can come out of RunSchema.parse) onto the wire.
 */
function agentFailure(cors: Headers, err: unknown): Response | null {
  if (err instanceof MalformedBodyError) return json(err.toJSON(), 400, cors);
  if (err instanceof AgentError) {
    // the rest are client-fixable at HTTP level
    const status = err.code === "NOT_FOUND" ? 404 : 400;
    return json(err.toJSON(), status, cors);
  }
  if (err instanceof ZodError) {
    return json(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "invalid goal or run input",
          issues: err.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
      },
      400,
      cors,
    );
  }
  return null; // not a known domain error; caller decides
}

export interface AgentRoutes extends HttpRoutes {
  handle(req: Request, url: URL): Promise<Response>;
}

export interface AgentRoutesOptions {
  service: AgentService;
  log: (error: unknown) => void;
  cors?: { origin?: string | string[] };
}

export function createAgentRoutes({
  service,
  log,
  cors,
}: AgentRoutesOptions): AgentRoutes {
  const originOf = (req: Request) => req.headers.get("origin") ?? undefined;
  const corsH = (req: Request) => corsHeaders(originOf(req), cors);
  const matches = (url: URL) =>
    url.pathname === "/agent" || url.pathname.startsWith("/agent/");

  const allow = () => {
    const h = new Headers();
    h.set("access-control-allow-methods", "GET, POST, OPTIONS");
    h.set("access-control-allow-headers", "content-type");
    h.set("access-control-max-age", "600");
    return h;
  };

  return {
    domain: "agent",
    matches,
    // A run is silent for as long as the model takes to write a tool
    // call; that is not an idle connection.
    idleTimeout: 0,
    async handle(req, url) {
      const path = url.pathname;
      const method = req.method;

      // CORS preflight
      if (method === "OPTIONS") {
        const base = corsH(req);
        if (!base.has("access-control-allow-origin"))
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
        const a = allow();
        const merged = new Headers();
        for (const [k, v] of base) merged.set(k, v);
        for (const [k, v] of a) merged.set(k, v);
        return new Response(null, { status: 204, headers: merged });
      }

      const methodNot = (resource: string) =>
        json(
          {
            error: {
              code: "METHOD_NOT_ALLOWED",
              message: `no such route: ${method} ${resource}`,
              issues: [],
            },
          },
          405,
          corsH(req),
        );

      const notFound = () =>
        json(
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

      // ── POST /agent ─────────────────────────────────────────────────────
      if (path === "/agent" || path === "/agent/") {
        if (method !== "POST") return methodNot("/agent");
        let body: Record<string, unknown>;
        try {
          body = await readBody(req);
        } catch (err) {
          const f = agentFailure(corsH(req), err);
          if (f) return f;
          throw err;
        }
        try {
          const input = RunSchema.parse(body);
          const run = await service.run(input);
          return json(run, 200, corsH(req));
        } catch (err) {
          const f = agentFailure(corsH(req), err);
          if (f) return f;
          log(err);
          return json(
            {
              error: {
                code: "INTERNAL",
                message: "unexpected failure running agent",
                issues: [],
              },
            },
            500,
            corsH(req),
          );
        }
      }

      // ── POST /agent/stream ──────────────────────────────────────────────
      if (path === "/agent/stream" || path === "/agent/stream/") {
        if (method !== "POST") return methodNot("/agent/stream");
        let body: Record<string, unknown>;
        try {
          body = await readBody(req);
        } catch (err) {
          const f = agentFailure(corsH(req), err);
          if (f) return f;
          throw err;
        }

        return new Response(
          new ReadableStream({
            async start(controller) {
              const enc = new TextEncoder();
              const send = (event: string, data: unknown) =>
                controller.enqueue(enc.encode(sseEvent(event, data)));

              try {
                const input = RunSchema.parse(body);
                const run = await service.run(input, (step: AgentStep) => {
                  try {
                    send("step", step);
                  } catch {
                    // stream already closed (client disconnected)
                  }
                });
                send("done", { status: run.status, run });
              } catch (err) {
                try {
                  const f = agentFailure(new Headers(), err);
                  const wire =
                    f === null
                      ? {
                          error: {
                            code: "INTERNAL",
                            message: String(err),
                            issues: [],
                          },
                        }
                      : await f.json();
                  send("done", { status: "failed", ...wire });
                } catch {
                  // stream already closed
                }
              } finally {
                try {
                  controller.close();
                } catch {
                  // already closed
                }
              }
            },
          }),
          { status: 200, headers: sseResponse(corsH(req)) },
        );
      }

      // ── GET /agent/conversations[/:id] ──────────────────────────────────
      const conversations = path.match(
        /^\/agent\/conversations(?:\/([^/]+))?\/?$/,
      );
      if (conversations) {
        if (method !== "GET") return methodNot(path);
        try {
          const id = conversations[1];
          const found =
            id === undefined
              ? await service.conversations()
              : await service.conversation(decodeURIComponent(id));
          return json(found, 200, corsH(req));
        } catch (err) {
          if (err instanceof URIError) return notFound();
          if (err instanceof AgentError) return agentFailure(corsH(req), err)!;
          log(err);
          return json(
            {
              error: {
                code: "INTERNAL",
                message: "unexpected failure loading conversations",
                issues: [],
              },
            },
            500,
            corsH(req),
          );
        }
      }

      return notFound();
    },
  };
}

/**
 * Build the agent tool table for the notes domain. The tool names match
 * the MCP face (notes_create, notes_list, etc.); input schemas are
 * generated from the domain's own contracts, the same way the MCP face
 * derives them. This is a composition-layer helper: it wires a specific
 * service into the harness's tool table and is not a domain concern.
 */
export function buildNotesTools(service: NotesService): (AgentTool & {
  handler: { handle: (args: Record<string, unknown>) => unknown };
})[] {
  const describe = (
    schema: z.ZodType,
    props?: Record<string, string>,
  ): Record<string, unknown> => {
    const out = z.toJSONSchema(schema) as Record<string, unknown> & {
      properties?: Record<string, Record<string, unknown>>;
      required?: string[];
    };
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        const p = out.properties?.[k];
        if (p) p.description = v;
      }
    }
    return out;
  };

  const withId = (
    base: Record<string, unknown> & {
      properties?: Record<string, Record<string, unknown>>;
      required?: string[];
    },
  ) => ({
    ...base,
    properties: {
      id: { type: "string", description: "The note's id." },
      ...(base.properties as Record<string, Record<string, unknown>>),
    },
    required: ["id", ...((base.required as string[] | undefined) ?? [])],
  });

  return [
    {
      name: "notes_create",
      description:
        "Create a note. The title is required; the body defaults to empty.",
      inputSchema: describe(CreateNoteSchema, {
        title: "The note's title.",
        body: "The note's body.",
      }),
      handler: {
        handle: (args) => service.create(args as never),
      },
    },
    {
      name: "notes_list",
      description: "List all notes, oldest first.",
      inputSchema: { type: "object", properties: {} },
      handler: { handle: () => service.list() },
    },
    {
      name: "notes_get",
      description: "Fetch a note by id.",
      inputSchema: withId({ type: "object", properties: {} }),
      handler: { handle: (args) => service.get(args.id as string) },
    },
    {
      name: "notes_update",
      description:
        "Change a note's title and/or body. At least one must be provided; the other is left as it is.",
      inputSchema: withId(
        describe(UpdateNoteSchema, {
          title: "The note's title.",
          body: "The note's body.",
        }),
      ),
      handler: {
        handle: (args) => {
          const { id, ...changes } = args;
          return service.update(id as string, changes as never);
        },
      },
    },
    {
      name: "notes_search",
      description:
        "Find notes that match a word or phrase in their title or body, case-insensitively. Returns matching notes.",
      inputSchema: {
        type: "object",
        properties: {
          q: {
            type: "string",
            description:
              "The text to search for. Matches case-insensitively anywhere in the title or the body.",
          },
        },
        required: ["q"],
      },
      handler: { handle: (args) => service.search(args.q as string) },
    },
    {
      name: "notes_delete",
      description: "Delete a note by id. It is gone when this returns.",
      inputSchema: withId({ type: "object", properties: {} }),
      handler: { handle: (args) => service.delete(args.id as string) },
    },
  ];
}
