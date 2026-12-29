"use client";

import * as React from "react";
import { BotIcon, CircleCheckIcon, SendIcon } from "lucide-react";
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

/**
 * Static mock of the agent conversation. Real messages will replace
 * these once the server plumbing lands.
 */
const SAMPLE_MESSAGES = [
  { from: "user", text: "Summarize this note for me." },
  {
    from: "agent",
    text: "I can help with that. What would you like to know?",
  },
] as const;

export function AgentPanel({ open }: { open: boolean }) {
  const [draft, setDraft] = React.useState("");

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
            preview
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex flex-col gap-3 p-3">
            {SAMPLE_MESSAGES.map((message, i) => (
              <React.Fragment key={i}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                    message.from === "user"
                      ? "self-end bg-primary text-primary-foreground"
                      : "self-start bg-muted text-foreground",
                  )}
                >
                  {message.text}
                </div>

                {message.from === "user" && (
                  <Trace className="self-start">
                    <TraceCollapsible defaultOpen>
                      <TraceCollapsibleTrigger>
                        <TraceLine>
                          <TraceIcon>
                            <CircleCheckIcon />
                          </TraceIcon>
                          <TraceTitle>Researched in 2 steps</TraceTitle>
                        </TraceLine>
                      </TraceCollapsibleTrigger>
                      <TraceCollapsibleContent>
                        <Trace>
                          <TraceLine>
                            <TraceIcon>
                              <CircleCheckIcon />
                            </TraceIcon>
                            <TraceTitle>Read the note</TraceTitle>
                          </TraceLine>
                          <TraceLine>
                            <TraceIcon>
                              <CircleCheckIcon />
                            </TraceIcon>
                            <TraceTitle>Summarized the key points</TraceTitle>
                          </TraceLine>
                        </Trace>
                      </TraceCollapsibleContent>
                    </TraceCollapsible>
                  </Trace>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-border bg-background p-3">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask a question…"
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <Button type="button" aria-label="Send" className="h-9 size-9">
            <SendIcon />
          </Button>
        </div>
      </div>
    </aside>
  );
}
