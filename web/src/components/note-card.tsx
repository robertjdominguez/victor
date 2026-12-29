"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import type { Note } from "@/lib/notes-api";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function NoteCard({ note }: { note: Note }) {
  return (
    <Link href={`/notes/${note.id}`} className="group">
      <Card className="gap-2 py-0">
        <CardHeader>
          <CardTitle className="truncate text-base">{note.title}</CardTitle>
          <CardDescription className="text-xs">
            updated {formatTimestamp(note.updatedAt)}
          </CardDescription>
        </CardHeader>
        {note.body && (
          <p className="px-(--card-spacing) pb-1 text-sm leading-relaxed text-muted-foreground line-clamp-2">
            {note.body.replace(/\s+/g, " ").slice(0, 200)}
          </p>
        )}
        <CardAction className="absolute end-4 top-4 hidden text-muted-foreground group-hover:flex">
          <FileText strokeWidth={1.5} className="h-4 w-4" />
        </CardAction>
      </Card>
    </Link>
  );
}
