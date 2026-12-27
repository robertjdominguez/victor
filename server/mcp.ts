import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  composeNotesService,
  composeOptionsFromEnv,
  type ComposeOptions,
} from "./index.ts";
import { registerNotesTools } from "./mcp/notes.ts";

/**
 * The MCP face: the domains' contracts spoken over one more protocol,
 * for agent clients that speak tool calls.
 *
 * The same discipline as routes.ts: the adapter maps and the domain
 * decides — a domain's failure (whatever domain) carries its own wire
 * shape and travels through unchanged; the unexpected is given a sink.
 * The core here knows no domain names: each domain contributes one
 * registrar (a module in ./mcp/), and a face is a registry of those
 * registrations. Adding a domain to this face is one module and one
 * line of composition — exactly as it is on the HTTP face.
 */

export interface McpTool {
  /** namespaced by the domain it serves: notes_*, todos_*, ... The face hosts many domains; their names must not collide. */
  name: string;
  description: string;
  /** the wire schema of the tool's arguments: generated from the domain's contract, then phrased by the adapter */
  inputSchema: Record<string, unknown>;
  /** maps the arguments onto exactly one domain operation; expected to fail with a domain error */
  handle: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

export type McpToolset = ReturnType<typeof createToolset>;

export function createToolset() {
  const tools = new Map<string, McpTool>();
  return {
    /** a duplicate name is a composition error — two domains must not speak in one tool's voice */
    register(tool: McpTool) {
      if (tools.has(tool.name)) {
        throw new Error(`tool name collision: ${tool.name}`);
      }
      tools.set(tool.name, tool);
    },
    list(): McpTool[] {
      return [...tools.values()];
    },
    resolve(name: string): McpTool | undefined {
      return tools.get(name);
    },
  };
}

/**
 * Success: the value as JSON text. A void operation resolves to "{}" —
 * the adapter's presentation choice, made in one place.
 */
function ok(value: unknown) {
  return {
    content: [
      { type: "text", text: JSON.stringify(value === undefined ? {} : value) },
    ],
  };
}

function failure(payload: unknown) {
  return { ...ok(payload), isError: true as const };
}

/**
 * The repo's error contract, whatever the domain: an Error shape that
 * knows its own wire form (code, message, issues; toJSON). A protocol
 * rule, not a domain rule — the MCP core does not import any domain.
 */
function domainWireShapeOf(err: unknown): unknown | undefined {
  if (
    err instanceof Error &&
    typeof (err as { toJSON?: unknown }).toJSON === "function"
  ) {
    return (err as { toJSON: () => unknown }).toJSON();
  }
  return undefined;
}

export interface McpServerOptions {
  /** where the unexpected gets spoken (stderr by default: stdout belongs to the protocol) */
  log?: (error: unknown) => void;
}

/**
 * Bind the protocol to a toolset: List and Call, and the failure rules
 * the HTTP face also speaks — the domain's contract passes through, the
 * unexpected goes to the sink and answers INTERNAL.
 */
export function bindToolset(
  toolset: McpToolset,
  options: McpServerOptions = {},
): Server {
  const sink = options.log ?? ((error: unknown) => console.error(error));

  const server = new Server(
    { name: "victor", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: toolset.list().map(({ name, description, inputSchema }) => ({
      name,
      description,
      inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const tool = toolset.resolve(req.params.name);
    if (!tool) {
      return failure({
        error: {
          code: "UNKNOWN_TOOL",
          message: `no such tool: ${req.params.name}`,
          issues: [],
        },
      });
    }

    let value: unknown;
    try {
      value = await tool.handle(req.params.arguments ?? {});
    } catch (err) {
      const wire = domainWireShapeOf(err);
      if (wire !== undefined) return failure(wire);
      sink(err);
      return failure({
        error: {
          code: "INTERNAL",
          message: "unexpected failure while calling " + req.params.name,
          issues: [],
        },
      });
    }
    return ok(value);
  });

  return server;
}

/**
 * The face, composed: the notes domain on its shared storage choice
 * (server/index.ts decides where the domain speaks), one tool per
 * operation. A second domain joins as one registrar and one line here.
 */
export function createMcpServer(
  options: ComposeOptions & McpServerOptions = {},
): Server {
  const service = composeNotesService(options);
  const toolset = createToolset();
  registerNotesTools(toolset, service);
  return bindToolset(toolset, { log: options.log });
}

/** `bun server/mcp.ts` — the server for an agent's client (stdio). */
if (import.meta.main) {
  const server = createMcpServer(composeOptionsFromEnv());
  await server.connect(new StdioServerTransport());
}
