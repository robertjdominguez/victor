"use client";

import { Plus, FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NoteCard } from "@/components/note-card";
import { useNotesStore } from "@/hooks/notes-store";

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
    <ul className="grid grid-cols-1 gap-3 py-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {notes.map((note) => (
        <li key={note.id}>
          <NoteCard note={note} />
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
