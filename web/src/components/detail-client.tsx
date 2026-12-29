"use client";

import { notFound } from "next/navigation";
import { NoteDetail } from "@/components/note-detail";
import { useNotesStore } from "@/hooks/notes-store";

/**
 * A client component that reads the (server-seeded) store and decides
 * what to render: API down, note not present, or the editor. This is
 * the thin layer that lets the server render this route (via the
 * layout's initial list) and the browser own the edit.
 */
export function DetailClient({ id }: { id: string }) {
  const { byId, loaded } = useNotesStore();
  const note = byId(id);

  if (!loaded)
    return (
      <p className="mx-auto max-w-lg px-4 py-24 text-center text-sm text-muted-foreground">
        Could not reach the notes API. Start it with{" "}
        <code className="font-mono">just dev</code>, then refresh.
      </p>
    );

  if (!note) notFound();

  return <NoteDetail id={id} />;
}
