"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotesList, NewNoteDialog } from "@/components/notes-list";

/**
 * The page's client shell: the header (title + the "New" affordance)
 * and the reactive list underneath. The initial list itself came from
 * the server (layout fetched it), so this shell only mutates — it
 * never fetches.
 */
export function NotesShell() {
  const [newOpen, setNewOpen] = React.useState(false);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-6">
      <header className="flex items-start justify-between gap-4 py-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything, in order of what you touched last.
          </p>
        </div>
        <Button size="sm" onClick={() => setNewOpen(true)}>
          <Plus strokeWidth={2} />
          New
        </Button>
      </header>
      <NotesList />
      <NewNoteDialog open={newOpen} onOpenChange={setNewOpen} />
    </main>
  );
}
