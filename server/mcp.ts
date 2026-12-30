import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  composeNotesService,
  composeOptionsFromEnv,
  type ComposeOptions,
} from "./services/index.ts";
import { registerNotesTools } from "./mcp/notes.ts";
import { registerAgentTools } from "./mcp/agent.ts";

/**
 * The MCP face: the domains' contracts spoken over one more protocol,
 * for agent clients that speak tool calls.
 *
 * The same discipline as the HTTP adapters: the adapter maps and the domain
 * decides — the core here knows no domain names; each domain contributes
 * one registrar (a module in ./mcp/), and a face is a registry of those
 * registrations. Adding a domain to this face is one module and one
 * line of composition — exactly as it is on the HTTP face.
 *
 * The agent domain joins the same way as any other: its registrar is
 * one module (./mcp/agent.ts) and one call in createMcpServer(). The
 * ModelClient is composed in server/services (the composition root),
 * as the notes storage is.
 */

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handle: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

export type McpToolset = ReturnType<typeof createToolset>;

export function createToolset() {
  const tools = new Map<string, McpTool>();
  return {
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
  log?: (error: unknown) => void;
}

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

export interface McpComposeOptions extends ComposeOptions {
  /**
   * the model client for the agent domain. When absent (no model
   * composed), the agent registrar is skipped and only the notes tools
   * are exposed — the face is still a valid MCP server.
   */
  agentModel?: import("@victor/agent").ModelClient;
  /**
   * the storage port for the agent domain. When the model is present
   * the runner needs a home for its runs; the caller chooses which
   * (memory, json on disk, postgres, ...). A fresh in-memory store is
   * the default, so a face composed without this stays single-process.
   */
  agentStore?: import("@victor/agent").AgentStorage;
}

/**
 * The face, composed: the notes domain and (when a model client is
 * composed) the agent domain. The notes service is shared: the
 * agent's tools call the same instance as the direct notes tools, so
 * a single run of the harness and a single direct MCP call land on the
 * same notes storage.
 */
export function createMcpServer(options: McpComposeOptions = {}): Server {
  const notesService = composeNotesService(options);
  const toolset = createToolset();

  registerNotesTools(toolset, notesService);

  if (options.agentModel) {
    const storage = options.agentStore;
    if (!storage) {
      throw new Error(
        "createMcpServer: agentStore is required when the agent is enabled",
      );
    }
    registerAgentTools(toolset, notesService, options.agentModel, storage);
  }

  return bindToolset(toolset, { log: options.log });
}

if (import.meta.main) {
  const { createOllamaModelClient, createAgentJsonStorage } =
    await import("@victor/storage");
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const agentDir = mkdtempSync(join(tmpdir(), "victor-mcp-"));
  const options = composeOptionsFromEnv();
  const server = createMcpServer({
    ...options,
    agentModel: process.env.AGENT_MODEL
      ? createOllamaModelClient({
          model: process.env.AGENT_MODEL,
          baseUrl: process.env.OLLAMA_BASE_URL,
        })
      : undefined,
    agentStore: createAgentJsonStorage(agentDir),
  });
  const { StdioServerTransport } =
    await import("@modelcontextprotocol/sdk/server/stdio.js");
  await server.connect(new StdioServerTransport());
}
