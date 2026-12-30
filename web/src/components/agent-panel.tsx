"use client";

import * as React from "react";
import {
  BotIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  LoaderIcon,
  SendIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";

import {
  type AgentStep,
  runAgent,
} from "@/lib/agent-api";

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
  running: boolean;
  isError: boolean;
};

type PanelStatus = "idle" | "streaming" | "completed" | "failed";

export function AgentPanel({ open }: { open: boolean }) {
  const [messages, setMessages] = React.useState<{ text: string }[]>([]);
  const [steps, setSteps] = React.useState<StepState[]>([]);
  const [answer, setAnswer] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<PanelStatus>("idle");
  const [failure, setFailure] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");

  // Keep one running line visible while we're between steps.
  const runningLine = React.useRef<StepState | null>(null);
  const stepKey = React.useRef(0);

  const busy = status === "streaming";
  const anyFailed = steps.some((s) => s.isError);
  const doneCount = steps.filter((s) => !s.running && !s.isError).length;
  const summaryFailed = (status === "failed" || anyFailed) && !busy;

  function pushRunning() {
    const line: StepState = {
      key: `r${stepKey.current++}`,
      title: "Working…",
      running: true,
      isError: false,
    };
    runningLine.current = line;
    setSteps((prev) => [...prev, line]);
  }

  function markRunningDone() {
    if (!runningLine.current) return;
    const line = runningLine.current;
    runningLine.current = null;
    setSteps((prev) =>
      prev.map((s) =>
        s.key === line.key ? { ...s, running: false } : s,
      ),
    );
  }

  async function send() {
    const text = draft.trim();
    if (text === "" || busy) return;
    runningLine.current = null;
    setMessages((m) => [...m, { text }]);
    setSteps([]);
    setAnswer(null);
    setFailure(null);
    setStatus("streaming");
    pushRunning();
    try {
      await runAgent(
        text,
        (step) => {
          if (step.kind === "tool") {
            // Append the finished step and keep one "Working…" line while
            // the model decides the next action.
            const line: StepState = {
              key: `s${stepKey.current++}`,
              title: stepTitle(step),
              running: false,
              isError: step.isError,
            };
            runningLine.current = null;
            setSteps((prev) => {
              const next = [...prev];
              for (let i = next.length - 1; i >= 0; i--) {
                if (next[i].running) {
                  next.splice(i, 1);
                  break;
                }
              }
              next.push(line, {
                key: `r${stepKey.current++}`,
                title: "Working…",
                running: true,
                isError: false,
              });
              runningLine.current = next[next.length - 1];
              return next;
            });
          } else if (step.kind === "answer") {
            markRunningDone();
            setAnswer(step.summary);
          }
        },
        (done) => {
          markRunningDone();
          if (done.status === "completed") setStatus("completed");
          else {
            setFailure(done.failure?.message ?? `run ended: ${done.status}`);
            setStatus("failed");
          }
        },
      );
    } catch (cause) {
      markRunningDone();
      setFailure(
        cause instanceof Error ? cause.message : "could not reach the agent API",
      );
      setStatus("failed");
    }
  }

  const showTrace = steps.length > 0;
  const summaryStatus = summaryFailed ? "error" : busy ? "running" : undefined;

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
          <span className="ml-auto text-xs text-muted-foreground">
            {busy ? "working" : "ready"}
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex flex-col gap-3 p-3">
            {messages.map((message, i) => (
              <div
                key={i}
                className="self-end max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
              >
                {message.text}
              </div>
            ))}

            {showTrace && (
              <Trace className="self-start">
                <TraceCollapsible defaultOpen={showTrace}>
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
                      {steps.map((step) => (
                        <TraceLine
                          key={step.key}
                          status={step.isError ? "error" : undefined}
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

            {status === "failed" && failure && (
              <div className="self-start max-w-[85%] rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {failure}
              </div>
            )}

            {answer && (
              <div className="self-start max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm">
                {answer}
              </div>
            )}

            {messages.length === 0 && !showTrace && (
              <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                Ask a question to run the agent.
              </div>
            )}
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
