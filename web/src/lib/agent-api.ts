/**
 * The wire contract of the agent API (POST /agent/stream and
 * GET /agent/conversations).
 * Mirrors domains/agent/schema.ts (AgentStep / AgentRun) and
 * server/http/agent-routes.ts (the SSE envelope). If the wire shape
 * changes, this file is the first place to look.
 *
 * Same rule as notes-api.ts: the boundary is HTTP, and these types are
 * the browser's view of it.
 */

export interface AgentToolWire {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolStep {
  kind: "tool";
  tool: Pick<AgentToolWire, "name">;
  args: Record<string, unknown>;
  result: unknown;
  isError: boolean;
}

export interface AnswerStep {
  kind: "answer";
  summary: string;
}

/**
 * A partial chunk of the final answer. Only present while a run is
 * being streamed — the UI accumulates these into a draft until the
 * terminal `answer` step arrives.
 */
export interface AnswerDeltaStep {
  kind: "answer_delta";
  text: string;
}

export type AgentStep = ToolStep | AnswerStep | AnswerDeltaStep;

export type AgentRunStatus = "completed" | "failed" | "max-steps";

export interface AgentRun {
  conversationId?: string;
  goal: string;
  status: AgentRunStatus;
  steps: AgentStep[];
  answer?: string;
  startedAt: string;
  finishedAt: string;
}

export interface AgentApiIssue {
  path: string[];
  message: string;
}

/** Carried on a failed `done` event. */
export interface AgentFailure {
  code: string;
  message: string;
  issues?: AgentApiIssue[];
}

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

/** A past conversation, as the history list shows it. */
export interface ConversationSummary {
  id: string;
  title: string;
  turns: number;
  updatedAt: string;
}

/** A past conversation with its runs, oldest first. */
export interface Conversation extends ConversationSummary {
  runs: AgentRun[];
}

async function getJson<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  } catch (cause) {
    throw new Error("could not reach the agent API", { cause });
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: AgentFailure;
    } | null;
    throw new Error(
      body?.error?.message ?? `the agent API returned ${res.status}`,
    );
  }
  return (await res.json()) as T;
}

export const listConversations = () =>
  getJson<ConversationSummary[]>("/agent/conversations");

export const getConversation = (id: string) =>
  getJson<Conversation>(`/agent/conversations/${encodeURIComponent(id)}`);

/** A single prior turn, as the client's view of the wire shape. */
export interface PriorTurn {
  goal: string;
  steps: AgentStep[];
  answer?: string;
}

/**
 * Run a goal against the agent and consume the stream.
 *
 *   onStep(step)   — called as each step lands (tool calls, then answer)
 *   onDone(...)    — called once, on the terminal event
 *
 * `context` (optional) carries the prior conversation, oldest first. The
 * harness seeds its model context with it before the current goal, so a
 * new run is a continuation rather than a fresh start.
 *
 * `conversationId` files the run under that conversation.
 *
 * Returns a promise that resolves on `done` and rejects on transport
 * failure, including a stream that closes before `done`.
 */
export async function runAgent(
  goal: string,
  onStep: (step: AgentStep) => void,
  onDone: (done: { status: AgentRunStatus; run?: AgentRun; failure?: AgentFailure }) => void,
  context?: PriorTurn[],
  conversationId?: string,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/agent/stream`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        goal,
        ...(conversationId ? { conversationId } : {}),
        ...(context && context.length > 0 ? { context } : {}),
      }),
      cache: "no-store",
    });
  } catch (cause) {
    throw new Error("could not reach the agent API", { cause });
  }

  if (!res.ok || !res.body) {
    let failure: AgentFailure = {
      code: "UNKNOWN",
      message: `the agent API returned ${res.status}`,
    };
    try {
      const body = (await res.json()) as { error?: AgentFailure };
      if (body?.error) failure = body.error;
    } catch {
      // leave the default
    }
    onDone({ status: "failed", failure });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const handleBlock = (block: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) return;
    const raw = dataLines.join("\n");
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (event === "step") onStep(data as AgentStep);
    else if (event === "done") {
      finished = true;
      const d = data as { status: AgentRunStatus; run?: AgentRun; error?: AgentFailure };
      onDone({
        status: d.status,
        run: d.run,
        failure: d.error,
      });
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      handleBlock(buffer.slice(0, sep));
      buffer = buffer.slice(sep + 2);
    }
  }

  if (!finished) {
    throw new Error(
      "The connection dropped before the run finished. It may still be " +
        "running: check your notes before asking again.",
    );
  }
}
