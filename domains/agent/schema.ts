import { z } from "zod";

/**
 * The contract of the agent domain. Single source of truth, as in
 * @victor/notes: types are derived, adapters/tests import this file.
 * The schema owns shape and per-field validity only.
 *
 * An AgentRun is what the domain calls a finished run of the harness:
 * a goal the user gave, the model's transcript (the decisions the model
 * made, and the results of what they did), and a terminal status. Steps
 * are one of: `tool` (the model asked for a tool and it ran),
 * `answer` (the model said done, with its summary), or
 * `answer_delta` (a partial chunk of that answer, only present while a
 * run is being streamed — the transcript persists only the final
 * `answer` step).
 */

/**
 * A tool as the model sees it: a name, a human/model-facing description,
 * and the JSON schema of its arguments. Names are scoped by the domain
 * they serve (notes_*, todos_*), exactly as on the MCP face — the
 * harness and the MCP registrar share one naming rule: tool names carry
 * their domain.
 */
export const AgentToolSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, "a tool name is a JSON identifier"),
  description: z.string(),
  inputSchema: z.record(z.string(), z.unknown()),
});

export type AgentTool = z.infer<typeof AgentToolSchema>;

export const AgentStepSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("tool"),
    tool: AgentToolSchema,
    args: z.record(z.string(), z.unknown()),
    /**
     * the tool's result, or its error's wire shape ({error:{code,message,issues}});
     * null when the tool returns nothing (a delete), since JSON drops undefined
     */
    result: z.unknown().default(null),
    isError: z.boolean(),
  }),
  z.object({
    kind: z.literal("answer"),
    summary: z.string(),
  }),
  z.object({
    kind: z.literal("answer_delta"),
    text: z.string(),
  }),
]);

export type AgentStep = z.infer<typeof AgentStepSchema>;

export const AgentRunStatusSchema = z.enum([
  "completed",
  "failed",
  "max-steps",
]);

/**
 * Names the conversation a run belongs to. The caller chooses it, so it
 * can follow a conversation whose first run never reported back.
 */
export const ConversationIdSchema = z.string().trim().min(1).max(128);

export const AgentRunSchema = z.object({
  /** absent on a run that was not part of a named conversation */
  conversationId: ConversationIdSchema.optional(),
  goal: z.string().trim().min(1),
  status: AgentRunStatusSchema,
  steps: z.array(AgentStepSchema),
  /** the run's answer text: the answer step's summary, or the last
   *  tool's error message when it failed; absent on a max-steps run */
  answer: z.string().optional(),
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime(),
});

export type AgentRun = z.infer<typeof AgentRunSchema>;

/** A conversation as a list shows it. */
export const ConversationSummarySchema = z.object({
  id: ConversationIdSchema,
  /** the first run's goal */
  title: z.string(),
  /** how many runs it holds */
  turns: z.int().positive(),
  /** when its last run finished */
  updatedAt: z.iso.datetime(),
});

export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;

/** A conversation in full: its runs, oldest first. */
export const ConversationSchema = ConversationSummarySchema.extend({
  runs: z.array(AgentRunSchema),
});

export type Conversation = z.infer<typeof ConversationSchema>;

/**
 * The service's operation input, as a contract in its own right — the
 * same rule that makes AgentRunSchema the single source of truth for
 * the run: adapters translate these one-for-one into their own language
 * (an HTTP body, an MCP tool's arguments) and may derive their wire
 * schema from it (zod's z.toJSONSchema).
 */
export const RunSchema = z.object({
  /** the user's goal in plain language */
  goal: z.string().trim().min(1),
  /** the conversation this run continues or starts */
  conversationId: ConversationIdSchema.optional(),
  /** the model's id; default: the harness's default model (chosen in composition) */
  model: z.string().optional(),
  /** the harness's bound; default: 8 */
  maxSteps: z.int().positive().max(64).optional(),
  /**
   * A previous conversation, oldest first, as the harness's own
   * transcript. When present, the harness seeds its context with the
   * full history before the current goal — the model sees its prior
   * answers and tool calls, not just the current ask.
   */
  context: z
    .array(
      z.object({
        goal: z.string().trim().min(1),
        steps: z.array(AgentStepSchema),
        answer: z.string().optional(),
      }),
    )
    .optional(),
});

export type RunInput = z.infer<typeof RunSchema>;
