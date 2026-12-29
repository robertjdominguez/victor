"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useNotesStore } from "@/hooks/notes-store";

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

export function NotesList() {
  const { notes, loaded } = useNotesStore();

  if (!loaded)
    return (
      <p className="mx-auto max-w-lg px-4 py-24 text-center text-sm text-muted-foreground">
        Could not reach the notes API. Start it with{" "}
        <code className="font-mono">just dev</code>, then refresh.
      </p>
    );

  if (notes.length === 0) return <NewNoteCta />;

  return (
    <ul className="flex flex-col gap-3 py-2">
      {notes.map((note) => (
        <li key={note.id}>
          <Link href={`/notes/${note.id}`} className="group">
            <Card className="gap-2 py-0">
              <CardHeader>
                <CardTitle className="truncate text-base">
                  {note.title}
                </CardTitle>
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
        </li>
      ))}
    </ul>
  );
}


function NewNoteCta() {
  const router = useRouter();
  return (
    <div className="flex flex-col items-center gap-6 py-24">
      <FileText strokeWidth={1} className="h-10 w-10 text-muted-foreground" />
      <div className="flex flex-col items-center gap-2 text-center">
        <h2 className="text-lg font-semibold">No notes yet</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          A note is a title and a body — that is the whole domain. Start with
          the one you have been meaning to write.
        </p>
      </div>
      <Button onClick={() => router.push("/notes/new")}>
        <Plus strokeWidth={2} />
        New note
      </Button>
    </div>
  );
}

export { NewNoteCta };
