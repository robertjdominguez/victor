import {
  createAgentService as agentFactory,
  type AgentStorage,
  type ModelClient,
} from "@victor/agent";
import {
  type NotesService,
  CreateNoteSchema,
  UpdateNoteSchema,
  type CreateInput,
  type UpdateInput,
} from "@victor/notes";
import { z } from "zod";
import type { McpTool, McpToolset } from "../mcp.ts";
import { asAgentTools } from "../services/agent.ts";

/**
 * The agent domain on the MCP face: the harness runs here — the model
 * calls tools, the tools call the notes service, the transcript is
 * what the agent client reads. The agent's tools reference the same
 * notes service instance as the notes tools (one service, two views).
 */

const WORDING = {
  goal: "What the agent should accomplish, in plain language.",
  model:
    "Optional: the model's id (when omitted the harness's default is used).",
  maxSteps: "Optional: the harness's bound on model turns (default 8, max 64).",
} as const;

function described(
  contract: z.ZodType,
  wording: Record<string, string> = {},
): Record<string, unknown> {
  const schema = z.toJSONSchema(contract) as unknown as {
    properties?: Record<string, Record<string, unknown>>;
  };
  for (const [field, words] of Object.entries(wording)) {
    const property = schema.properties?.[field];
    if (property) property.description = words;
  }
  return schema;
}

/**
 * The agent's tool table, derived from the notes service. Names and
 * schemas must agree with the MCP notes registrar (./mcp/notes.ts) —
 * one domain, one naming rule, across faces.
 */
function buildTools(
  notesService: NotesService,
): (import("@victor/agent").AgentTool & {
  handler?: import("@victor/agent").ToolHandler;
})[] {
  return [
    {
      name: "notes_create",
      description:
        "Create a note. The title is required; the body defaults to empty.",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string" },
          body: { type: "string" },
        },
        required: ["title"],
      },
      handler: { handle: (args) => notesService.create(args as CreateInput) },
    },
    {
      name: "notes_get",
      description: "Fetch a note by id.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
      },
      handler: { handle: (args) => notesService.get(args.id as string) },
    },
    {
      name: "notes_list",
      description: "List all notes, oldest first.",
      inputSchema: { type: "object", properties: {} },
      handler: { handle: () => notesService.list() },
    },
    {
      name: "notes_search",
      description:
        "Find notes whose title or body contains the query, case-insensitively.",
      inputSchema: {
        type: "object",
        properties: {
          q: {
            type: "string",
            description: "The text to search for, case-insensitively.",
          },
        },
        required: ["q"],
      },
      handler: { handle: (args) => notesService.search(args.q as string) },
    },
    {
      name: "notes_update",
      description:
        "Change a note's title and/or body. At least one must be provided.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          body: { type: "string" },
        },
        required: ["id"],
      },
      handler: {
        handle: (args) => {
          const { id, ...changes } = args;
          return notesService.update(id as string, changes as UpdateInput);
        },
      },
    },
    {
      name: "notes_delete",
      description: "Delete a note by id. It is gone when this returns.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
      },
      handler: { handle: (args) => notesService.delete(args.id as string) },
    },
  ];
}

const RunInputSchema = z
  .object({
    goal: z.string().trim().min(1),
    model: z.string().optional(),
    maxSteps: z.int().positive().max(64).optional(),
  })
  .describe("A goal for the agent to accomplish, using the domains' tools.");

export function registerAgentTools(
  toolset: McpToolset,
  notesService: NotesService,
  model: ModelClient,
  storage: AgentStorage,
  domainTools: McpTool[] = [],
): void {
  const tools = [...buildTools(notesService), ...asAgentTools(domainTools)];
  const agentService = agentFactory({
    tools,
    model,
    storage,
  });

  toolset.register({
    name: "agent_run",
    description:
      "Hand the agent a goal in plain language. It will make model calls, " +
      "invoke the domains' tools, and return the finished run " +
      "(transcript + status + answer).",
    inputSchema: described(RunInputSchema, {
      goal: WORDING.goal,
      model: WORDING.model,
      maxSteps: WORDING.maxSteps,
    }),
    handle: (args) => agentService.run(args),
  });
}
