"use client";

import * as React from "react";
import {
  BotIcon,
  CircleAlertIcon,
  CircleCheckIcon,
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
  type AgentStep,
  type PriorTurn,
  runAgent,
} from "@/lib/agent-api";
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

type TurnStatus = "pending" | "running" | "completed" | "failed";

/**
 * One turn of the conversation. The panel keeps them all, oldest
 * first; each turn is self-contained (goal, steps, answer, status) so
 * the rendering is uniform and the prior turns double as the
 * `context` sent on the next request.
 */
type TurnState = {
  key: string;
  goal: string;
  steps: StepState[];
  rawSteps: RawStep[];
  answer: string | null;
  answerDraft: string;
  status: TurnStatus;
  failure: string | null;
};

export function AgentPanel({ open }: { open: boolean }) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const [stickToBottom, setStickToBottom] = React.useState(true);
  const [turns, setTurns] = React.useState<TurnState[]>([]);
  const [draft, setDraft] = React.useState("");
  const { refresh } = useNotesStore();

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
    if (text === "" || busy) return;
    setDraft("");
    setStickToBottom(true);

    const key = `t${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newTurn: TurnState = {
      key,
      goal: text,
      steps: [],
      rawSteps: [],
      answer: null,
      answerDraft: "",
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

    let stepIdx = 0;
    try {
      await runAgent(
        text,
        (step) => {
          const keep: RawStep | null =
            step.kind === "tool" || step.kind === "answer" ? step : null;
          patch(key, (t) => ({
            ...t,
            status: "running",
            steps:
              step.kind === "tool"
                ? [
                    ...t.steps,
                    {
                      key: `s${stepIdx++}`,
                      title: stepTitle(step),
                      isError: step.isError,
                    },
                  ]
                : t.steps,
            rawSteps: keep ? [...t.rawSteps, keep] : t.rawSteps,
            answerDraft:
              step.kind === "answer_delta"
                ? t.answerDraft + step.text
                : t.answerDraft,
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
                failure:
                  "The model returned an empty answer. Please try again.",
              }));
            } else {
              patch(key, (t) => ({
                ...t,
                status: "completed",
                answerDraft: "",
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
    if (busy) return;
    setTurns([]);
    setStickToBottom(true);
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
          {hasAny && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="New conversation"
              disabled={busy}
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
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-border bg-background p-3">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void send();
            }}
            placeholder="Ask a question…"
            disabled={busy}
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
          />
          <Button
            type="button"
            aria-label="Send"
            className="h-9 size-9"
            disabled={busy}
            onClick={() => void send()}
          >
            <SendIcon />
          </Button>
        </div>
      </div>
    </aside>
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
 * One conversation turn, rendered in order. Older turns are collapsed
 * by default (their steps are not interesting once the answer is in);
 * the newest turn renders its trace open when it has steps.
 */
function Turn({ turn, isBusy }: { turn: TurnState; isBusy: boolean }) {
  const summaryStatus =
    turn.status === "failed"
      ? "error"
      : isBusy && turn.status === "running"
        ? "running"
        : undefined;
  const doneCount = turn.steps.filter((s) => !s.isError).length;
  const hasTrace = turn.steps.length > 0;
  const showAnswer = turn.answer !== null || turn.answerDraft !== "";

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

      {isBusy && !hasTrace && (
        <span className="animate-in fade-in slide-in-from-bottom-2 duration-200 self-start">
          <Skeleton className="h-4 w-32" />
        </span>
      )}

      {hasTrace && (
        <Trace className="animate-in fade-in slide-in-from-bottom-2 duration-200 self-start w-full">
          <TraceCollapsible defaultOpen={isBusy}>
            <TraceCollapsibleTrigger>
              <TraceLine status={summaryStatus}>
                <TraceIcon>
                  {summaryStatus === "running" ? (
                    <LoaderIcon className="animate-spin" />
                  ) : summaryStatus === "error" ? (
                    <CircleAlertIcon />
                  ) : (
                    <CircleCheckIcon />
                  )}
                </TraceIcon>
                <TraceTitle>
                  {summaryStatus === "running"
                    ? "Working…"
                    : summaryStatus === "error"
                      ? "Run failed"
                      : `Researched in ${doneCount} step${doneCount === 1 ? "" : "s"}`}
                </TraceTitle>
              </TraceLine>
            </TraceCollapsibleTrigger>
            <TraceCollapsibleContent>
              <Trace>
                {turn.steps.map((step) => (
                  <TraceLine
                    key={step.key}
                    status={step.isError ? "error" : undefined}
                    className="animate-in fade-in slide-in-from-left-2 duration-200"
                  >
                    <TraceIcon>
                      {step.isError ? (
                        <CircleAlertIcon />
                      ) : (
                        <CircleCheckIcon />
                      )}
                    </TraceIcon>
                    <TraceTitle>{step.title}</TraceTitle>
                  </TraceLine>
                ))}
              </Trace>
            </TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>
      )}

      {turn.status === "failed" && turn.failure && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 self-start max-w-[85%] rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {turn.failure}
        </div>
      )}

      {showAnswer && (
        <div className="flex items-start gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <BotIcon className="size-3.5" />
          </span>
          <div className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm">
            <Markdown
              body={turn.answer ?? turn.answerDraft}
              className="notes-md-sm"
            />
            {turn.answer === null && turn.answerDraft !== "" && (
              <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-muted-foreground align-middle" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
