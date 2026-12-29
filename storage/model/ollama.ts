import {
  type ModelClient,
  type ModelClientOptions,
  type ModelCompletion,
  AgentToolSchema,
} from "@victor/agent";

/**
 * The local model client, spoken over Ollama's HTTP API (localhost, no
 * key). It is the implementation of the ModelClient port the agent
 * domain owns: this file knows Ollama's wire shape, the domain knows
 * only the port. Swap the adapter, not the domain, when the model
 * provider changes.
 *
 * Ollama's /api/chat accepts a messages array, an optional tools
 * table, and streams (or not) a message back with either `content`
 * (the model's answer) or `tool_calls` (the model's tool request). We
 * use the non-streaming variant for the first cut: one request, one
 * completion, no incremental update.
 *
 * The adapter is honest about its own failure modes: Ollama's HTTP
 * errors are mapped to a thrown Error the domain will turn into its
 * own MODEL_FAILURE. We do not retry here — the harness decides what
 * a retry looks like, if it wants one.
 */

export interface OllamaClientOptions {
  /** the Ollama base URL; default: http://localhost:11434 */
  baseUrl?: string;
  /** the model name (the string the user sees in their ollama run; e.g. "llama3.2") */
  model: string;
  /** timeout per call in ms; default 120_000 */
  timeoutMs?: number;
}

export function createOllamaModelClient(
  options: OllamaClientOptions,
): ModelClient {
  const baseUrl = options.baseUrl ?? "http://localhost:11434";
  const model = options.model;
  const timeoutMs = options.timeoutMs ?? 120_000;

  /**
   * Translate the harness's ModelClientOptions to Ollama's body shape.
   *
   * Ollama 0.34.x does not accept "tool"-role messages in the request
   * body. The accepted pattern for feeding results back is to encode
   * the call and its result into a user message:
   *
   *   [user: goal]
   *   [user: TOOL RESULT: notes_create → {…json…}]
   *   [user: ... next instruction]
   *
   * This loses the assistant/tool framing the OpenAI API provides,
   * but it is the only path that works. When Ollama adds tool-role
   * message support, switch back to the canonical shape.
   */
  function toOllamaMessages(o: ModelClientOptions): {
    role: string;
    content: string;
  }[] {
    const out: { role: string; content: string }[] = [];
    const ctx = o.context ?? [];
    const goal = (ctx[0] as { goal?: string } | undefined)?.goal ?? "";
    if (goal) out.push({ role: "user", content: goal });
    for (let i = 1; i < ctx.length; i++) {
      const step = ctx[i] as {
        kind: string;
        tool?: { name: string };
        args?: Record<string, unknown>;
        result?: unknown;
        isError?: boolean;
        summary?: string;
      };
      if (step.kind === "tool") {
        const label = step.isError ? "ERROR" : "RESULT";
        out.push({
          role: "user",
          content:
            `${label} from "${step.tool?.name ?? "unknown"}": ` +
            `${JSON.stringify(step.result ?? null)}\n` +
            `Continue based on the result above. ` +
            `If the goal is complete, give your final answer. ` +
            `Otherwise, use another tool to continue.`,
        });
      } else if (step.kind === "answer" && step.summary) {
        // Only appears in replay of a previous run; defensively include it.
        out.push({ role: "user", content: `(previous answer) ${step.summary}` });
      }
    }
    return out;
  }

  return {
    async complete(o: ModelClientOptions): Promise<ModelCompletion> {
      const body = {
        model: o.model ?? model,
        stream: false,
        messages: toOllamaMessages(o),
        ...(o.tools && o.tools.length > 0
          ? {
              tools: o.tools.map((t) => ({
                type: "function" as const,
                function: {
                  name: t.name,
                  description: t.description,
                  parameters: t.inputSchema,
                },
              })),
            }
          : {}),
      };

      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      let res: Response;
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: ctrl.signal,
        });
      } catch (cause) {
        throw new Error(
          `ollama unreachable at ${baseUrl}: ` +
            (cause instanceof Error ? cause.message : String(cause)),
        );
      } finally {
        clearTimeout(t);
      }

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(
          `ollama ${res.status} ${res.statusText}: ${text.slice(0, 400)}`,
        );
      }

      const json = (await res.json()) as {
        message?: {
          content?: string;
          tool_calls?: {
            function: { name: string; arguments: unknown };
          }[];
        };
      };

      const msg = json.message ?? {};
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        const call = msg.tool_calls[0];
        const rawArgs = call.function.arguments;
        // Ollama may return arguments as a JSON object or as a JSON string,
        // depending on the model and version. Handle both.
        let args: Record<string, unknown>;
        if (typeof rawArgs === "string") {
          try {
            args = JSON.parse(rawArgs);
          } catch {
            args = { _raw: rawArgs };
          }
        } else if (rawArgs && typeof rawArgs === "object") {
          args = rawArgs as Record<string, unknown>;
        } else {
          args = {};
        }
        return {
          kind: "tool",
          tool: { name: call.function.name, args },
        };
      }
      return { kind: "answer", text: msg.content ?? "" };
    },
  };
}
