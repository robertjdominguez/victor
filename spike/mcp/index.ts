import {
  NotesError,
  createNotesService,
  type NotesService,
} from "@victor/notes";
import { createNotesMemoryStorage } from "@victor/storage";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

/**
 * Spike: the notes domain over MCP (stdio) — the smallest possible surface
 * for an agent client, to answer: do our contracts travel into the
 * model context protocol intact?
 *
 * The same discipline as `server/routes.ts`: the adapter parses, calls,
 * serializes, and maps the domain's error contract onto the wire. No
 * domain rules live here; the tool set mirrors the service's five
 * operations one-for-one, and every guarantee the agent sees is one the
 * service already makes to every caller.
 *
 * Deliberate spike choices (see the PR for the findings):
 *  - stdio — no port, no auth, no session; stdout belongs to the protocol,
 *    so even a log goes to stderr;
 *  - in-memory storage — the spike proves nothing about a specific
 *    backend, and the composition choice is a one-line swap.
 */

/**
 * The tool surface: the domain's operations, one-for-one. The input
 * schemas are hand-written in the spike (a finding): the operation
 * inputs are TypeScript interfaces, not a zod contract of their own,
 * so `z.toJSONSchema` cannot generate them yet. Kept as small as the
 * domain's shape is small.
 */
const TOOLS = [
  {
    name: "create",
    description: "Create a note. title is required; body defaults to empty.",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          minLength: 1,
          description: "The note's title.",
        },
        body: { type: "string", description: "The note's body." },
      },
      required: ["title"],
    },
  },
  {
    name: "list",
    description: "List every note, oldest first.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get",
    description: "Fetch one note by id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "The note's id." } },
      required: ["id"],
    },
  },
  {
    name: "update",
    description:
      "Change a note's title and/or body. At least one must be given.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The note's id." },
        title: { type: "string", minLength: 1, description: "The new title." },
        body: { type: "string", description: "The new body." },
      },
      required: ["id"],
    },
  },
  {
    name: "delete",
    description: "Delete a note by id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "The note's id." } },
      required: ["id"],
    },
  },
] as const;

/** The success shape: the value, as JSON text. `delete` returns nothing; the
 *  adapter's envelope choice for a void result is "{}". */
function ok(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: value === undefined ? "{}" : JSON.stringify(value, null, 2),
      },
    ],
  };
}

/** The domain's failures become the protocol's failures: the body is the
 *  domain's own toJSON() — the same machine-readable contract the HTTP
 *  wire speaks — flagged isError so a client can branch on it. */
function fail(err: NotesError) {
  return { ...ok(err.toJSON()), isError: true as const };
}

export function createMcpServer(
  service: NotesService,
  options: { log?: (error: unknown) => void } = {},
): Server {
  const log = options.log ?? ((error: unknown) => console.error(error));

  const server = new Server(
    { name: "victor-notes-spike", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args = {} } = req.params;
    try {
      switch (name) {
        case "create":
          return ok(await service.create(args));
        case "list":
          return ok(await service.list());
        case "get":
          return ok(await service.get(args.id));
        case "update": {
          const { id, ...changes } = args;
          return ok(await service.update(id, changes));
        }
        case "delete":
          return ok(await service.delete(args.id));
        default:
          return {
            ...ok({
              error: {
                code: "UNKNOWN_TOOL",
                message: `no such tool: ${name}`,
                issues: [],
              },
            }),
            isError: true as const,
          };
      }
    } catch (err) {
      if (err instanceof NotesError) return fail(err);
      log(err); // to stderr — stdout is the protocol's
      return {
        ...ok({
          error: {
            code: "INTERNAL",
            message: "unexpected failure",
            issues: [],
          },
        }),
        isError: true as const,
      };
    }
  });

  return server;
}

/** `bun spike/mcp/index.ts` — the server for an agent client (stdio). */
if (import.meta.main) {
  const service = createNotesService({ storage: createNotesMemoryStorage() });
  await createMcpServer(service).connect(new StdioServerTransport());
}
