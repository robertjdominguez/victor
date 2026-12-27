import type { Metadata } from "next";
import Link from "next/link";
import { getNote, NoteNotFound, ServerUnreachable, serverUrl } from "@/api";
import type { Note } from "@victor/notes";

export const metadata: Metadata = { title: "Note" };

// A single note, at /notes/[id]: the note itself, from `GET /notes/[id]`
// on @victor/server's wire, validated against the domain's contract.
// The body is free-form text — convention markdown, owned by whoever
// wrote it; rendering it as pre-wrapped text for now, and a renderer at
// this seam later when the need says so.
export default async function NotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let note: Note;
  try {
    note = await getNote(id);
  } catch (error) {
    if (error instanceof NoteNotFound) {
      return (
        <article>
          <p>
            <Link href="/notes">&larr; All notes</Link>
          </p>
          <h1>No such note</h1>
          <p>
            <code>/notes/{id}</code> is not among the notes at the moment —
            deleted, or the id mistyped.
          </p>
        </article>
      );
    }
    if (error instanceof ServerUnreachable) {
      return (
        <article>
          <p>
            <Link href="/notes">&larr; All notes</Link>
          </p>
          <h1>Notes are not answering</h1>
          <p>
            The notes server is not reachable at <code>{serverUrl}</code>. Bring
            it up (<code>just dev</code>) and come back.
          </p>
        </article>
      );
    }
    throw error;
  }

  return (
    <article>
      <p>
        <Link href="/notes">&larr; All notes</Link>
      </p>
      <h1>{note.title}</h1>
      <p className="note-body">{note.body}</p>
      <p className="meta">
        <time dateTime={note.createdAt}>
          created {new Date(note.createdAt).toLocaleDateString()}
        </time>
        {note.updatedAt !== note.createdAt && (
          <>
            {" · "}
            <time dateTime={note.updatedAt}>
              edited {new Date(note.updatedAt).toLocaleDateString()}
            </time>
          </>
        )}
      </p>
    </article>
  );
}
