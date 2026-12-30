"use client";

import * as React from "react";
import {
  BotIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  HistoryIcon,
  LoaderIcon,
  MousePointerClickIcon,
  RotateCcwIcon,
  SendIcon,
  SparklesIcon,
  UserIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { Skeleton } from "@/components/ui/skeleton";

import {
  type AgentRun,
  type AgentStep,
  type ConversationSummary,
  type PriorTurn,
  getConversation,
  listConversations,
  runAgent,
} from "@/lib/agent-api";
import { describeError } from "@/lib/describe-error";
import { useNotesStore } from "@/hooks/notes-store";

/**
 * Derive a human-readable title for a tool step from the wire shape
 * (tool name + args). The API carries no display text per step, so
 * the mapping lives here, in the UI layer.
 */
function stepTitle(step: Extract<AgentStep, { kind: "tool" }>): string {
  const args = step.args ?? {};
  const argOf = (...keys: string[]) => {
    for (const k of keys) {
      const v = args[k];
      if (typeof v === "string" && v !== "") return v;
    }
    return "";
  };
  switch (step.tool.name) {
    case "notes_search":
      return `Searched the notes for "${argOf("q")}"`;
    case "notes_create":
      return `Created note "${argOf("title")}"`;
    case "notes_get":
      return `Read note ${argOf("id")}`;
    case "notes_update":
      return `Updated note ${argOf("id")}`;
    case "notes_delete":
      return `Deleted note ${argOf("id")}`;
    case "notes_list":
      return "Listed the notes";
    default:
      return step.tool.name;
  }
}

type StepState = {
  key: string;
  title: string;
  isError: boolean;
};

/** The raw wire step, kept per turn so the next request can ship it back. */
type RawStep = Extract<AgentStep, { kind: "tool" } | { kind: "answer" }>;

/** A stretch of a turn: something the agent said, or tools it ran. */
type Block =
  | { key: string; kind: "text"; text: string }
  | { key: string; kind: "tools"; steps: StepState[] };

/**
 * Add a step to the turn's blocks, in the order things happened: the
 * model may speak before it reaches for a tool, and what is already on
 * screen must not move when it does.
 */
function appendStep(blocks: Block[], step: AgentStep): Block[] {
  const last = blocks.at(-1);

  if (step.kind === "tool") {
    // Whitespace before a tool call is not speech, and must not split
    // one run of tools into two.
    const blank = last?.kind === "text" && last.text.trim() === "";
    const kept = blank ? blocks.slice(0, -1) : blocks;
    const prev = kept.at(-1);
    const steps = prev?.kind === "tools" ? prev.steps : [];
    const next: StepState = {
      key: `s${steps.length}`,
      title: stepTitle(step),
      isError: step.isError,
    };
    return prev?.kind === "tools"
      ? [...kept.slice(0, -1), { ...prev, steps: [...steps, next] }]
      : [...kept, { key: `tools${kept.length}`, kind: "tools", steps: [next] }];
  }

  // A delta extends the text being streamed; the answer replaces it whole.
  const text =
    step.kind === "answer"
      ? step.summary
      : (last?.kind === "text" ? last.text : "") + step.text;
  return last?.kind === "text"
    ? [...blocks.slice(0, -1), { ...last, text }]
    : [...blocks, { key: `text${blocks.length}`, kind: "text", text }];
}

type TurnStatus = "pending" | "running" | "completed" | "failed";

/**
 * One turn of the conversation. The panel keeps them all, oldest
 * first; each turn is self-contained (goal, blocks, answer, status) so
 * the rendering is uniform and the prior turns double as the
 * `context` sent on the next request.
 */
type TurnState = {
  key: string;
  goal: string;
  blocks: Block[];
  rawSteps: RawStep[];
  answer: string | null;
  status: TurnStatus;
  failure: string | null;
};

const EMPTY_ANSWER = "The model returned an empty answer. Please try again.";

/** A stored run, as the turn the panel would have shown when it ended. */
function turnFromRun(run: AgentRun, key: string): TurnState {
  const rawSteps = run.steps.filter(
    (s): s is RawStep => s.kind !== "answer_delta",
  );
  const answered = run.status === "completed" && !!run.answer?.trim();
  return {
    key,
    goal: run.goal,
    blocks: rawSteps.reduce<Block[]>(appendStep, []),
    rawSteps,
    answer: answered ? (run.answer ?? null) : null,
    status: answered ? "completed" : "failed",
    failure: answered
      ? null
      : run.status === "completed"
        ? EMPTY_ANSWER
        : (run.answer ?? `run ended: ${run.status}`),
  };
}

/**
 * crypto.randomUUID exists only in secure contexts, and the ui is also
 * dialed over plain http on a tailnet; getRandomValues works in both.
 */
function newConversationId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function AgentPanel({ open }: { open: boolean }) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const [stickToBottom, setStickToBottom] = React.useState(true);
  const [turns, setTurns] = React.useState<TurnState[]>([]);
  const [draft, setDraft] = React.useState("");
  const { refresh } = useNotesStore();
  // null until the first message names the conversation
  const [conversationId, setConversationId] = React.useState<string | null>(
    null,
  );
  const [showHistory, setShowHistory] = React.useState(false);
  // null while the list is loading
  const [history, setHistory] = React.useState<ConversationSummary[] | null>(
    null,
  );
  const [historyError, setHistoryError] = React.useState<string | null>(null);
  const [loadingId, setLoadingId] = React.useState<string | null>(null);

  const busy =
    turns.length > 0 &&
    (turns[turns.length - 1].status === "pending" ||
      turns[turns.length - 1].status === "running");
  const hasAny = turns.length > 0;

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, stickToBottom]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom =
      el.scrollHeight - (el.scrollTop + el.clientHeight) < 80;
    setStickToBottom(atBottom);
  };

  const patch = (key: string, fn: (t: TurnState) => TurnState) =>
    setTurns((prev) => prev.map((t) => (t.key === key ? fn(t) : t)));

  async function send() {
    const text = draft.trim();
    if (text === "" || busy || showHistory) return;
    const conversation = conversationId ?? newConversationId();
    setConversationId(conversation);
    setDraft("");
    setStickToBottom(true);

    const key = `t${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newTurn: TurnState = {
      key,
      goal: text,
      blocks: [],
      rawSteps: [],
      answer: null,
      status: "pending",
      failure: null,
    };
    setTurns((prev) => [...prev, newTurn]);

    // The prior conversation, oldest first — the full runs the panel
    // already has, including their tool steps, so the model sees its
    // own past reasoning, not just its past answers.
    const context: PriorTurn[] = turns
      .filter((t) => t.status === "completed" && t.answer?.trim() !== "")
      .map((t) => ({
        goal: t.goal,
        steps: t.rawSteps as AgentStep[],
        ...(t.answer !== null ? { answer: t.answer } : {}),
      }));

    try {
      await runAgent(
        text,
        (step) => {
          const keep: RawStep | null =
            step.kind === "tool" || step.kind === "answer" ? step : null;
          patch(key, (t) => ({
            ...t,
            status: "running",
            blocks: appendStep(t.blocks, step),
            rawSteps: keep ? [...t.rawSteps, keep] : t.rawSteps,
            answer: step.kind === "answer" ? step.summary : t.answer,
          }));
        },
        (done) => {
          const hasAnswer = done.run?.answer && done.run.answer.trim() !== "";
          if (done.status === "completed") {
            if (!hasAnswer) {
              // completed but the model returned an empty answer —
              // treat it as a failed turn so the user sees a hint,
              // and do not let it poison the next turn's context.
              patch(key, (t) => ({
                ...t,
                status: "failed",
                failure: EMPTY_ANSWER,
              }));
            } else {
              patch(key, (t) => ({
                ...t,
                status: "completed",
              }));
            }
          } else {
            patch(key, (t) => ({
              ...t,
              status: "failed",
              failure: done.failure?.message ?? `run ended: ${done.status}`,
            }));
          }
        },
        context,
        conversation,
      );
    } catch (cause) {
      patch(key, (t) => ({
        ...t,
        status: "failed",
        failure:
          cause instanceof Error
            ? cause.message
            : "could not reach the agent API",
      }));
    } finally {
      // Even a failed run may have changed notes before it stopped.
      void refresh();
    }
  }

  function reset() {
    if (busy || loadingId !== null) return;
    setTurns([]);
    setConversationId(null);
    setShowHistory(false);
    setStickToBottom(true);
  }

  async function toggleHistory() {
    if (busy || loadingId !== null) return;
    if (showHistory) {
      setShowHistory(false);
      return;
    }
    setShowHistory(true);
    setHistory(null);
    setHistoryError(null);
    try {
      setHistory(await listConversations());
    } catch (err) {
      setHistoryError(describeError(err));
    }
  }

  async function openConversation(id: string) {
    if (busy || loadingId !== null) return;
    setLoadingId(id);
    setHistoryError(null);
    try {
      const { runs } = await getConversation(id);
      setTurns(runs.map((run, i) => turnFromRun(run, `${id}-${i}`)));
      setConversationId(id);
      setStickToBottom(true);
      setShowHistory(false);
    } catch (err) {
      setHistoryError(describeError(err));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <aside
      className={cn(
        "shrink-0 overflow-hidden border-l border-border bg-background transition-all duration-200 ease-in-out",
        open ? "w-[40rem] min-w-[40rem]" : "w-0 min-w-0 border-l-0",
      )}
    >
      <div className="flex h-full w-[40rem] flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
          <BotIcon className="size-4 text-muted-foreground" />
          <span className="text-sm font-semibold">Assistant</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={showHistory}
            disabled={busy || loadingId !== null}
            onClick={() => void toggleHistory()}
            className="ml-auto h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
          >
            <HistoryIcon className="size-3" /> History
          </Button>
          {hasAny && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="New conversation"
              disabled={busy || loadingId !== null}
              onClick={reset}
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcwIcon className="size-3" /> New
            </Button>
          )}
        </header>

        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {showHistory ? (
            <ConversationList
              conversations={history}
              error={historyError}
              currentId={conversationId}
              loadingId={loadingId}
              onPick={(id) => void openConversation(id)}
            />
          ) : (
            <div className="flex flex-col gap-3 p-3">
              {turns.map((turn) => (
                <Turn
                  key={turn.key}
                  turn={turn}
                  isBusy={busy && turn.key === turns[turns.length - 1].key}
                />
              ))}

              {!hasAny && <EmptyState onPick={(text) => setDraft(text)} />}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-border bg-background p-3">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void send();
            }}
            placeholder="Ask a question…"
            disabled={busy || showHistory}
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
          />
          <Button
            type="button"
            aria-label="Send"
            className="h-9 size-9"
            disabled={busy || showHistory}
            onClick={() => void send()}
          >
            <SendIcon />
          </Button>
        </div>
      </div>
    </aside>
  );
}

/** Past conversations, latest first; picking one loads it into the panel. */
function ConversationList({
  conversations,
  error,
  currentId,
  loadingId,
  onPick,
}: {
  conversations: ConversationSummary[] | null;
  error: string | null;
  currentId: string | null;
  loadingId: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1 p-3">
      {error && (
        <p role="alert" className="px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {conversations === null && !error && (
        <Skeleton className="h-12 w-full" />
      )}
      {conversations?.length === 0 && (
        <p className="px-3 py-2 text-sm text-muted-foreground">
          No past conversations yet.
        </p>
      )}
      {conversations?.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-current={c.id === currentId ? "true" : undefined}
          disabled={loadingId !== null}
          onClick={() => onPick(c.id)}
          className="flex w-full flex-col gap-0.5 rounded-md px-3 py-2 text-left transition-colors hover:bg-accent disabled:opacity-50 aria-[current=true]:bg-accent"
        >
          <span className="w-full truncate text-sm">{c.title}</span>
          <span className="text-xs text-muted-foreground">
            {new Date(c.updatedAt).toLocaleString()} · {c.turns}{" "}
            {c.turns === 1 ? "message" : "messages"}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * Shown when the panel has no turns yet. Vertically centered in the
 * scroll area, with a couple of clickable suggestion chips to start
 * a conversation quickly.
 */
function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  const suggestions = [
    "What have we been working on?",
    "Find notes about the project setup",
  ];
  return (
    <div className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-4 py-10">
      <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <BotIcon className="size-8" />
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-sm font-medium">Start a new chat</span>
        <span className="max-w-[20rem] text-xs text-muted-foreground">
          Ask the assistant anything about your notes. It can search, read,
          create and edit them.
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {suggestions.map((text, i) => {
          const icon =
            i === 0 ? (
              <SparklesIcon className="size-4 text-primary" />
            ) : (
              <MousePointerClickIcon className="size-4 text-primary" />
            );
          return (
            <button
              key={text}
              type="button"
              onClick={() => onPick(text)}
              className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {icon}
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * One conversation turn: the user's message, then the agent's speech
 * and tool traces in the order they happened.
 */
function Turn({ turn, isBusy }: { turn: TurnState; isBusy: boolean }) {
  const blocks = turn.blocks.filter(
    (b) => b.kind === "tools" || b.text.trim() !== "",
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2 justify-end animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">
          <Markdown
            body={turn.goal}
            className="notes-md-sm text-primary-foreground"
          />
        </div>
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <UserIcon className="size-3.5" />
        </span>
      </div>

      {isBusy && blocks.length === 0 && (
        <span className="animate-in fade-in slide-in-from-bottom-2 duration-200 self-start">
          <Skeleton className="h-4 w-32" />
        </span>
      )}

      {blocks.map((block, i) => {
        const isLast = i === blocks.length - 1;
        return block.kind === "tools" ? (
          <ToolTrace
            key={block.key}
            steps={block.steps}
            defaultOpen={isBusy}
            status={
              isLast && turn.status === "failed"
                ? "error"
                : isLast && isBusy
                  ? "running"
                  : undefined
            }
          />
        ) : (
          <AgentText
            key={block.key}
            text={block.text}
            streaming={isLast && isBusy}
          />
        );
      })}

      {turn.status === "failed" && turn.failure && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 self-start max-w-[85%] rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {turn.failure}
        </div>
      )}
    </div>
  );
}

/** Consecutive tool steps, open while the run is live. */
function ToolTrace({
  steps,
  status,
  defaultOpen,
}: {
  steps: StepState[];
  status?: "running" | "error";
  defaultOpen: boolean;
}) {
  const doneCount = steps.filter((s) => !s.isError).length;

  return (
    <Trace className="animate-in fade-in slide-in-from-bottom-2 duration-200 self-start w-full">
      <TraceCollapsible defaultOpen={defaultOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon>
              {status === "running" ? (
                <LoaderIcon className="animate-spin" />
              ) : status === "error" ? (
                <CircleAlertIcon />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle>
              {status === "running"
                ? "Working…"
                : status === "error"
                  ? "Run failed"
                  : `Researched in ${doneCount} step${doneCount === 1 ? "" : "s"}`}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {steps.map((step) => (
              <TraceLine
                key={step.key}
                status={step.isError ? "error" : undefined}
                className="animate-in fade-in slide-in-from-left-2 duration-200"
              >
                <TraceIcon>
                  {step.isError ? <CircleAlertIcon /> : <CircleCheckIcon />}
                </TraceIcon>
                <TraceTitle>{step.title}</TraceTitle>
              </TraceLine>
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

/** Something the agent said, with a cursor while it is still arriving. */
function AgentText({ text, streaming }: { text: string; streaming: boolean }) {
  return (
    <div className="flex items-start gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <BotIcon className="size-3.5" />
      </span>
      <div className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm">
        <Markdown body={text} className="notes-md-sm" />
        {streaming && (
          <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-muted-foreground align-middle" />
        )}
      </div>
    </div>
  );
}
