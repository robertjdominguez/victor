"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NotesSearch } from "@/components/notes-search";

/**
 * The page's client shell: the header (title + the "New" affordance)
 * and the reactive list underneath. The initial list itself came from
 * the server (layout fetched it), so this shell only mutates — it
 * never fetches.
 */
export function NotesShell() {
  const router = useRouter();

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-6">
      <header className="flex items-start justify-between gap-4 py-4">
        <div>
          <h1 className="relative text-2xl font-semibold tracking-tight">
            Notes
          </h1>
        </div>
        <Button size="sm" onClick={() => router.push("/notes/new")}>
          <Plus strokeWidth={2} />
          New note
        </Button>
      </header>
      <NotesSearch />
    </main>
  );
}
