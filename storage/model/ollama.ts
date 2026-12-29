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
   * Translate the harness's ModelClientOptions to Ollama's body shape:
   *
   *   { model, messages: [{ role, content, tool_calls? }], tools: [...] }
   *
   * The harness's `context` is a flat transcript — goal, then steps in
   * order — and we collapse it into Ollama's messages array. A step
   * that is a tool call becomes an assistant message with tool_calls;
   * the matching result (the next step, if it is a tool result) becomes
   * a tool-role message.
   */
  function toOllamaMessages(o: ModelClientOptions): {
    role: string;
    content: string;
    tool_calls?: { function: { name: string; arguments: string } }[];
    name?: string;
  }[] {
    const out: {
      role: string;
      content: string;
      tool_calls?: { function: { name: string; arguments: string } }[];
      name?: string;
    }[] = [];
    const ctx = o.context ?? [];
    // context[0] is { goal } — the system message
    const goal = (ctx[0] as { goal?: string } | undefined)?.goal ?? "";
    if (goal) out.push({ role: "user", content: goal });
    // the rest: steps in order. A step is { kind: "tool", tool, args, result, isError }
    // or { kind: "answer", summary }.
    for (let i = 1; i < ctx.length; i++) {
      const step = ctx[i] as {
        kind: string;
        tool?: { name: string; inputSchema: unknown };
        args?: Record<string, unknown>;
        result?: unknown;
        isError?: boolean;
        summary?: string;
      };
      if (step.kind === "tool") {
        // an assistant message carrying the tool_call the model issued
        out.push({
          role: "assistant",
          content: "",
          tool_calls: [
            {
              function: {
                name: step.tool?.name ?? "",
                arguments: JSON.stringify(step.args ?? {}),
              },
            },
          ],
        });
        // a tool-role message with the result
        out.push({
          role: "tool",
          name: step.tool?.name ?? "",
          content: JSON.stringify(step.result ?? null),
        });
      } else if (step.kind === "answer") {
        // an answer step is the terminal step of the previous run; in
        // the context of a new run we treat it as the model's prior
        // statement. In practice we only ever see it as the last step
        // of the last run; the harness does not feed it back as a new
        // input. Defensively: render it as an assistant message.
        out.push({ role: "assistant", content: step.summary ?? "" });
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
        tools: (o.tools ?? []).map((t) => ({
          type: "function",
          function: {
            name: t.name,
            description: t.description,
            parameters: t.inputSchema,
          },
        })),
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
          tool_calls?: { function: { name: string; arguments: string } }[];
        };
      };

      const msg = json.message ?? {};
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        const call = msg.tool_calls[0];
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments ?? "{}");
        } catch {
          args = { _raw: call.function.arguments };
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
