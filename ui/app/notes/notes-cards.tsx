import Link from "next/link";
import { plainText } from "@/markdown";
import type { Note } from "@victor/notes";

// One note, as the house card (app/globals.css): the whole card is the
// link — one anchor, no nesting — so on a phone the whole surface is the
// tap, not just the headline. The body teases as plain text: the card is
// a two-line reading of what the page will render, from the same parse
// (src/markdown.tsx), never the markdown source. The card keeps three
// voices (title, body, meta, the rail's own steps) and spends none of
// the accent; that stays with the rail, one spend. The Stage
// (src/stage.tsx) still carries it in.
export function NoteCard({ note }: { note: Note }) {
  return (
    <Link href={`/notes/${note.id}`} className="card">
      <span className="card-title">{note.title}</span>
      <span className="card-body">{plainText(note.body)}</span>
      <time className="card-meta" dateTime={note.createdAt}>
        {new Date(note.createdAt).toLocaleDateString()}
      </time>
    </Link>
  );
}
