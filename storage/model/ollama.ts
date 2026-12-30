import {
  type ModelClient,
  type ModelClientOptions,
  type ModelCompletion,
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
 * (the model's answer) or `tool_calls` (the model's tool request).
 *
 * The adapter ships both faces: `complete` for one-shot (the original
 * variant) and `completeStream` which sets `stream: true` and forwards
 * each `message.content` chunk to an `onDelta` callback as it arrives.
 * The harness picks the streaming path for answers; tool calls are
 * not chunked by Ollama, so both faces treat them identically.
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

  type ToolCallInfo = {
    name: string;
    rawArgs: string | Record<string, unknown> | undefined;
  };

  type OllamaLine = {
    message?: {
      content?: string;
      tool_calls?: {
        function: { name: string; arguments: unknown };
      }[];
    };
    done?: boolean;
  };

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
    for (let i = 0; i < ctx.length; i++) {
      const step = ctx[i] as {
        goal?: string;
        kind?: string;
        tool?: { name: string };
        args?: Record<string, unknown>;
        result?: unknown;
        isError?: boolean;
        summary?: string;
      };
      // A bare { goal } entry is a new user turn: the current goal or a
      // prior turn's goal. Hand it back as a user message.
      if (typeof step.goal === "string" && !step.kind) {
        if (step.goal) out.push({ role: "user", content: step.goal });
        continue;
      }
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
        out.push({ role: "assistant", content: step.summary });
      }
    }
    return out;
  }

  function request(options: ModelClientOptions, stream: boolean): Promise<Response> {
    const body = {
      model: options.model ?? model,
      stream,
      messages: toOllamaMessages(options),
      ...(options.tools && options.tools.length > 0
        ? {
            tools: options.tools.map((t) => ({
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
    return fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
      .then((res) => {
        clearTimeout(t);
        return res;
      })
      .catch((cause: unknown) => {
        clearTimeout(t);
        throw new Error(
          `ollama unreachable at ${baseUrl}: ` +
            (cause instanceof Error ? cause.message : String(cause)),
        );
      });
  }

  function httpFailure(res: Response): Promise<never> {
    return res
      .text()
      .catch(() => "")
      .then((text) => {
        throw new Error(
          `ollama ${res.status} ${res.statusText}: ${text.slice(0, 400)}`,
        );
      });
  }

  /**
   * Shared tool-call / answer extraction from a single Ollama message
   * object. Used by both the non-streaming and streaming paths.
   */
  function toCompletion(msg: {
    content?: string;
    tool_calls?: {
      function: { name: string; arguments: unknown };
    }[];
  }): ModelCompletion {
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      const call = msg.tool_calls[0];
      const rawArgs = call.function.arguments;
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
      return { kind: "tool", tool: { name: call.function.name, args } };
    }
    return { kind: "answer", text: msg.content ?? "" };
  }

  return {
    async complete(o: ModelClientOptions): Promise<ModelCompletion> {
      const res = await request(o, false);
      if (!res.ok) return httpFailure(res);
      const json = (await res.json()) as OllamaLine;
      return toCompletion(json.message ?? {});
    },

    /**
     * Streaming variant of `complete`. Same body as the non-streaming
     * call except `stream: true`; Ollama then emits NDJSON lines, each
     * with a `message.content` chunk and a `done` flag. We forward each
     * chunk to `onDelta` as it arrives and accumulate the full answer
     * for the resolved value. Tool calls are not streamed — Ollama
     * emits them in a single final line, so the `tool` branch is
     * identical to `complete`.
     */
    async completeStream(
      o: ModelClientOptions,
      onDelta: (text: string) => void,
    ): Promise<ModelCompletion> {
      const res = await request(o, true);
      if (!res.ok) return httpFailure(res);
      if (!res.body) {
        // No body: some proxy dropped the stream. Surface it as a
        // technical failure the harness will map to MODEL_FAILURE.
        throw new Error("ollama returned no body for a streamed request");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let full = "";
      let toolCall: ToolCallInfo | null = null;
      let sawFinal = false;

      const finish = () => {
        if (toolCall) {
          const raw = toolCall.rawArgs;
          let args: Record<string, unknown>;
          if (typeof raw === "string") {
            try {
              args = JSON.parse(raw);
            } catch {
              args = { _raw: raw };
            }
          } else if (raw && typeof raw === "object") {
            args = raw as Record<string, unknown>;
          } else {
            args = {};
          }
          return {
            kind: "tool" as const,
            tool: { name: toolCall.name, args },
          };
        }
        return { kind: "answer" as const, text: full };
      };

      // Ollama's NDJSON body is finite; read() returns { done: true }
      // when the stream is finished. The outer `for(;;)` must break when
      // we have seen the final frame (done: true on a pure-answer, or a
      // tool_call message). `sawFinal` is the flag for "we have the last
      // Ollama frame"; `toolCall` distinguishes tool vs answer.
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline: number;
          while ((newline = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, newline).trim();
            buffer = buffer.slice(newline + 1);
            if (line === "") continue;
            let chunk: OllamaLine;
            try {
              chunk = JSON.parse(line);
            } catch {
              continue;
            }
            const msg = chunk.message ?? {};
            if (msg.tool_calls && msg.tool_calls.length > 0) {
              const call = msg.tool_calls[0];
              const raw = call.function.arguments;
              toolCall = {
                name: call.function.name,
                rawArgs:
                  typeof raw === "string" ? raw : raw === undefined ? undefined : (raw as Record<string, unknown>),
              };
              sawFinal = true;
              break;
            }
            const piece = msg.content ?? "";
            if (typeof piece === "string" && piece !== "") {
              full += piece;
              onDelta(piece);
            }
            if (chunk.done === true) {
              sawFinal = true;
            }
          }
          if (sawFinal) break;
        }
      } finally {
        try {
          reader.releaseLock();
        } catch {
          /* ignore */
        }
      }
      return finish();
    },
  };
}
