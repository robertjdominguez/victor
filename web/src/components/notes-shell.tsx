"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NotesList } from "@/components/notes-list";
import { useNotesStore } from "@/hooks/notes-store";

/**
 * The page's client shell: the header (title + the "New" affordance)
 * and the reactive list underneath. The initial list itself came from
 * the server (layout fetched it), so this shell only mutates — it
 * never fetches.
 */
export function NotesShell() {
  const router = useRouter();
  const { notes, loaded } = useNotesStore();

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-6">
      <header className="flex items-start justify-between gap-4 py-4">
        <div>
          <h1 className="relative text-2xl font-semibold tracking-tight">
            Notes
            {loaded &&
              (notes.length === 1 ? (
                <span className="ml-2 align-middle text-sm font-normal text-muted-foreground">
                  1 note
                </span>
              ) : (
                <span className="ml-2 align-middle text-sm font-normal text-muted-foreground">
                  {notes.length} notes
                </span>
              ))}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything, in order of what you touched last.
          </p>
        </div>
        <Button size="sm" onClick={() => router.push("/notes/new")}>
          <Plus strokeWidth={2} />
          New note
        </Button>
      </header>
      <NotesList />
    </main>
  );
}
