import type { Metadata } from "next";
import type { Note } from "@victor/notes";

export const metadata: Metadata = { title: "Notes" };

// The notes domain, at /notes. A stub — but the shape is already the
// contract: the kind on this page is `Note`, `z.infer` of the domain's
// `schema.ts`, never a hand-copied type. When the data arrives it is the
// `GET /notes` of `@victor/server`, a list of exactly this.
const notes: Note[] = [];

export default function NotesIndexPage() {
  return (
    <section>
      <h1>Notes</h1>
      <p>
        Nothing here yet — the list will be `GET /notes`, one link per note.
      </p>
      <ul>
        {notes.map((note) => (
          <li key={note.id}>
            <a href={`/notes/${note.id}`}>{note.title}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
