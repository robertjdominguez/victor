"use client";

import * as React from "react";
import { Calendar, ArrowRight } from "lucide-react";
import type { Note } from "@/lib/notes-api";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function NoteCard({ note }: { note: Note }) {
  const open = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    window.location.assign(`/notes/${note.id}`);
  };

  return (
    <article
      aria-label={note.title}
      className="flex flex-col gap-4 rounded-xl border border-border/50 bg-card p-5"
    >
      <div>
        <h3 className="truncate text-base font-medium">{note.title}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar strokeWidth={1.5} className="h-3.5 w-3.5 shrink-0" />
          <span className="tabular-nums">
            {formatTimestamp(note.updatedAt)}
          </span>
        </p>
      </div>
      {note.body && (
        <div className="notes-md-preview text-sm leading-relaxed text-muted-foreground line-clamp-2 overflow-hidden">
          <Markdown body={note.body} className="notes-md" />
        </div>
      )}
      <div className="mt-auto flex items-center justify-end">
        <Button
          size="sm"
          variant="ghost"
          onClick={open}
          aria-label={`Open note: ${note.title}`}
          className="group/cursor cursor-pointer"
        >
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 ease-out group-hover/cursor:translate-x-0.5" />
        </Button>
      </div>
    </article>
  );
}
