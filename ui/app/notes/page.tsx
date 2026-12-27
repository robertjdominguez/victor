import type { Metadata } from "next";
import Link from "next/link";
import { listNotes, ServerUnreachable, serverUrl } from "@/api";
import type { Note } from "@victor/notes";

export const metadata: Metadata = { title: "Notes" };

// The list is the live contents of the store: render it on every
// request, never from a build-time snapshot.
export const dynamic = "force-dynamic";

// The notes domain, at /notes: the list, one link per note.
//
// The data comes from `GET /notes` on @victor/server's wire, validated
// against the domain's contract before the page holds it.
export default async function NotesIndexPage() {
  let notes: Note[];
  try {
    notes = await listNotes();
  } catch (error) {
    if (error instanceof ServerUnreachable) {
      return (
        <section>
          <h1>Notes</h1>
          <p>
            The notes server is not answering at <code>{serverUrl}</code>. Bring
            it up (<code>just dev</code>) and come back.
          </p>
        </section>
      );
    }
    throw error;
  }

  if (notes.length === 0) {
    return (
      <section>
        <h1>Notes</h1>
        <p>
          Nothing here yet — create one and it will have a place on this page.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1>Notes</h1>
      <ul>
        {notes.map((note) => (
          <li key={note.id}>
            <Link href={`/notes/${note.id}`}>{note.title}</Link>{" "}
            <time dateTime={note.createdAt}>
              {new Date(note.createdAt).toLocaleDateString()}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
