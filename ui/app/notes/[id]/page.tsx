import type { Metadata } from "next";
import Link from "next/link";
import { getNote, NoteNotFound, ServerUnreachable, serverUrl } from "@/api";
import type { Note } from "@victor/notes";
import { Item, Screen } from "@/stage";

export const metadata: Metadata = { title: "Note" };

// A single note, at /notes/[id]: the note itself, from `GET /notes/[id]`
// on @victor/server's wire, validated against the domain's contract.
// The body is free-form text — convention markdown, owned by whoever
// wrote it; rendering it as pre-wrapped text for now, and a renderer at
// this seam later when the need says so.
//
// All three shapes of this page — the note, the missing note, the silent
// server — cascade in on the same Stage (src/stage.tsx), so a mistake
// reads as part of the house, not an error bolted onto it.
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
        <Screen>
          <Item>
            <p>
              <Link href="/notes">&larr; All notes</Link>
            </p>
          </Item>
          <Item>
            <h1>No such note</h1>
          </Item>
          <Item>
            <p>
              <code>/notes/{id}</code> is not among the notes at the moment —
              deleted, or the id mistyped.
            </p>
          </Item>
        </Screen>
      );
    }
    if (error instanceof ServerUnreachable) {
      return (
        <Screen>
          <Item>
            <p>
              <Link href="/notes">&larr; All notes</Link>
            </p>
          </Item>
          <Item>
            <h1>Notes are not answering</h1>
          </Item>
          <Item>
            <p>
              The notes server is not reachable at <code>{serverUrl}</code>.
              Bring it up (<code>just dev</code>) and come back.
            </p>
          </Item>
        </Screen>
      );
    }
    throw error;
  }

  return (
    <Screen>
      <Item>
        <p>
          <Link href="/notes">&larr; All notes</Link>
        </p>
      </Item>
      <Item>
        <h1>{note.title}</h1>
      </Item>
      <Item>
        <p className="note-body">{note.body}</p>
      </Item>
      <Item>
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
      </Item>
    </Screen>
  );
}
