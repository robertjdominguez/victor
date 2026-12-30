import {
  AgentRunSchema,
  type AgentRun,
  type AgentStep,
  type AgentTool,
  type Conversation,
  type ConversationSummary,
  RunSchema,
  type RunInput,
} from "./schema.ts";
import {
  AgentStorage,
  type ModelClient,
  type ModelClientOptions,
  type ModelCompletion,
} from "./storage.ts";

/**
 * The service: the domain's public API. It sits in the inner layer —
 * it knows the entity, the tool table, and the two ports, nothing more;
 * the composition root (the server) constructs it, choosing which model
 * client and which storage to hang on it.
 *
 * It owns the rules that only the domain can own:
 *
 *  - a tool's result (or failure's wire shape) becomes the transcript
 *    and feeds the next turn — the harness decides nothing about what
 *    the model means by the result; it only hands it back;
 *  - the run's status: completed (the model answered), failed (a
 *    technical failure the domain maps), max-steps (the harness's
 *    bound, not the model's);
 *  - the boundary: every value crossing out has already been checked
 *    by the contract (schema) (and is checked again on the way back in
 *    from a model client that may lie to us).
 *
 * The model client is a seam like the clock in @victor/notes: injected
 * for tests, an adapter in production.
 */

export type AgentErrorCode =
  "UNKNOWN_TOOL" | "MODEL_FAILURE" | "VALIDATION_FAILED" | "NOT_FOUND";

export class AgentError extends Error {
  readonly code: AgentErrorCode;
  readonly issues: ReadonlyArray<{
    path: string[];
    code: string;
    message: string;
  }>;

  constructor(
    code: AgentErrorCode,
    message: string,
    issues: AgentError["issues"] = [],
  ) {
    super(message);
    this.name = "AgentError";
    this.code = code;
    this.issues = issues;
  }

  static unknownTool(name: string): AgentError {
    return new AgentError("UNKNOWN_TOOL", `no such tool: ${name}`);
  }

  static conversationNotFound(id: string): AgentError {
    return new AgentError("NOT_FOUND", `Conversation ${id} not found`);
  }

  /** A model-client failure; message is the adapter's. The harness
   *  re-runs the step only when the client said so; here it surfaces. */
  static modelFailure(cause: unknown): AgentError {
    if (cause instanceof Error) {
      return new AgentError("MODEL_FAILURE", cause.message);
    }
    return new AgentError("MODEL_FAILURE", "model client failed");
  }

  /** The documented wire shape: { error: { code, message, issues } } */
  toJSON() {
    return {
      error: { code: this.code, message: this.message, issues: this.issues },
    };
  }
}

/** The tool table: the harness's view of what the model may call. */
export interface ToolHandler {
  handle(args: Record<string, unknown>): unknown | Promise<unknown>;
}

export interface AgentServiceOptions {
  /** the tools the model may call, each wired at the composition root */
  tools: readonly (AgentTool & { handler?: ToolHandler })[];
  /** the model seam */
  model: ModelClient;
  /** the storage seam */
  storage: AgentStorage;
  /** the harness's bound; default: 8 */
  maxSteps?: number;
  /** the clock; default: the wall clock */
  clock?: () => Date;
}

export type StepCallback = (step: AgentStep) => void;

export interface AgentService {
  /**
   * Run the harness for a goal. Returns the finished run.
   * Throws AgentError for terminal technical failures (the model's
   * client gave up) — the run may still be stored with status failed.
   */
  run(input: RunInput, onStep?: StepCallback): Promise<AgentRun>;
  /** fetch a prior run by id, as persisted by the storage port */
  get(runId: string): Promise<unknown | null>;
  /** every conversation, most recently active first */
  conversations(): Promise<ConversationSummary[]>;
  /** one conversation with its runs; throws NOT_FOUND when it has none */
  conversation(id: string): Promise<Conversation>;
}

export function createAgentService(options: AgentServiceOptions): AgentService {
  const toolMap = new Map(options.tools.map((t) => [t.name, t]));
  const model = options.model;
  const storage = options.storage;
  const max = options.maxSteps ?? 8;
  const clock = options.clock ?? (() => new Date());

  const toolOf = (name: string) => {
    const t = toolMap.get(name);
    if (!t) throw AgentError.unknownTool(name);
    return t;
  };

  // A run that names no conversation is one of its own, under its run id.
  // Continuing it means naming that id, so the two then group together.
  const loadConversations = async (): Promise<Conversation[]> => {
    const groups = new Map<string, AgentRun[]>();
    for (const { runId, run } of await storage.list()) {
      const id = run.conversationId ?? runId;
      const runs = groups.get(id);
      if (runs) runs.push(run);
      else groups.set(id, [run]);
    }
    return [...groups].map(([id, runs]) => ({
      id,
      title: runs[0].goal,
      turns: runs.length,
      updatedAt: runs[runs.length - 1].finishedAt,
      runs,
    }));
  };

  const runTool = async (name: string, args: Record<string, unknown>) => {
    const t = toolOf(name);
    const handler = t.handler;
    if (!handler) {
      return { result: { echoed: name, args }, isError: false };
    }
    try {
      const res = await handler.handle(args);
      return { result: res, isError: false };
    } catch (cause) {
      const wire =
        cause && typeof (cause as { toJSON?: unknown }).toJSON === "function"
          ? (cause as { toJSON: () => unknown }).toJSON()
          : { error: { code: "INTERNAL", message: String(cause), issues: [] } };
      return { result: wire, isError: true };
    }
  };

  return {
    async run(input, onStep) {
      RunSchema.parse(input);
      const startedAt = clock();
      const runId = crypto.randomUUID();
      const goal = input.goal;
      const conversation =
        input.conversationId === undefined
          ? {}
          : { conversationId: input.conversationId };
      const steps = [] as unknown[];
      // Deltas are transport-only. The persisted transcript carries
      // only the final `answer` step (and any tool steps), not the
      // chunks that produced it.
      const dropDeltas = (arr: unknown[]) =>
        arr.filter((s) => (s as { kind: string }).kind !== "answer_delta");
      // Seed the context with the prior conversation (if any) so the
      // model sees its own past turns, then the current goal.
      const prior = (input.context ?? []).flatMap((t) => {
        const stepsForCtx = (t.steps as Array<{ kind: string }>).filter(
          (s) => s.kind !== "answer_delta",
        );
        const out: unknown[] = [{ goal: t.goal }];
        out.push(...stepsForCtx);
        if (t.answer) out.push({ kind: "answer", summary: t.answer });
        return out;
      });
      const ctx: unknown[] = [...prior, { goal }];

      // The harness loop: ask, do, hand back.
      for (let i = 0; i < max; i++) {
        let completion: ModelCompletion;
        try {
          // Prefer the streaming variant when one is available so the
          // answer lands token-by-token in the UI; fall back to the
          // one-shot face if the adapter does not implement it.
          const m = model as unknown as {
            completeStream?: (
              opts: ModelClientOptions,
              onDelta: (text: string) => void,
            ) => Promise<ModelCompletion>;
          };
          if (typeof m.completeStream === "function") {
            completion = await m.completeStream(
              {
                model: input.model,
                tools: [...toolMap.values()].map(
                  ({ name, description, inputSchema }) => ({
                    name,
                    description,
                    inputSchema,
                  }),
                ),
                context: ctx,
              },
              (text) => {
                // Forward the chunk as its own step; the harness does
                // not decide what a delta means, just that it happened.
                onStep?.({ kind: "answer_delta", text });
              },
            );
          } else {
            completion = await model.complete({
              model: input.model,
              tools: [...toolMap.values()].map(
                ({ name, description, inputSchema }) => ({
                  name,
                  description,
                  inputSchema,
                }),
              ),
              context: ctx,
            });
          }
        } catch (cause) {
          const err = AgentError.modelFailure(cause);
          const run = {
            ...conversation,
            goal,
            status: "failed" as const,
            steps,
            answer: err.message,
            startedAt: startedAt.toISOString(),
            finishedAt: clock().toISOString(),
          };
          await storage.append(runId, run);
          throw err;
        }

        if (completion.kind === "answer") {
          const step = { kind: "answer" as const, summary: completion.text };
          steps.push(step);
          ctx.push(step);
          onStep?.(step);
          const run = {
            ...conversation,
            goal,
            status: "completed" as const,
            steps: dropDeltas(steps),
            answer: completion.text,
            startedAt: startedAt.toISOString(),
            finishedAt: clock().toISOString(),
          };
          await storage.append(runId, run);
          return AgentRunSchema.parse(run);
        }

        // tool
        const { name, args } = completion.tool;
        let result: unknown;
        let isError = false;
        try {
          const out = await runTool(name, args);
          result = out.result;
          isError = out.isError;
        } catch (cause) {
          result =
            cause &&
            typeof (cause as { toJSON?: unknown }).toJSON === "function"
              ? (cause as { toJSON: () => unknown }).toJSON()
              : {
                  error: {
                    code: "INTERNAL",
                    message: String(cause),
                    issues: [],
                  },
                };
          isError = true;
        }
        const toolDef = toolOf(name);
        const step = {
          kind: "tool" as const,
          tool: {
            name: toolDef.name,
            description: toolDef.description,
            inputSchema: toolDef.inputSchema,
          },
          args,
          result,
          isError,
        };
        steps.push(step);
        ctx.push(step);
        onStep?.(step);
      }

      // max-steps reached: the model never finished; the harness says so.
      const run = {
        ...conversation,
        goal,
        status: "max-steps" as const,
        steps: dropDeltas(steps),
        startedAt: startedAt.toISOString(),
        finishedAt: clock().toISOString(),
      };
      await storage.append(runId, run);
      return AgentRunSchema.parse(run);
    },

    get: (runId) => storage.get(runId),

    async conversations() {
      const all = await loadConversations();
      return all
        .map(({ runs: _runs, ...summary }) => summary)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async conversation(id) {
      const found = (await loadConversations()).find((c) => c.id === id);
      if (!found) throw AgentError.conversationNotFound(id);
      return found;
    },
  };
}
