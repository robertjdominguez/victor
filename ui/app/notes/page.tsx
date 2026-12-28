import { listNotes, ServerUnreachable, serverUrl } from "@/api";
import type { Note } from "@victor/notes";
import { Item, Screen } from "@/stage";
import { NewNoteButton } from "./components/new-note-button";
import { Gallery } from "./components/gallery";

export const dynamic = "force-dynamic";

// The notes, from GET /notes on @victor/server's wire — every row checked
// against the domain's contract before it is rendered. If the server is
// down, say so plainly with the address it is expected at, rather than
// pretending the collection is empty.
//
// The heading lands first, then the cards cascade in on the Stage
// (src/stage.tsx); the same seam plays the exit side of a route change
// in CSS (app/globals.css).
function Unreachable() {
  return (
    <Screen>
      <Item>
        <h1>Notes are not answering</h1>
      </Item>
      <Item>
        <p>
          The notes server is not reachable at <code>{serverUrl}</code>. Bring
          it up (<code>just dev</code>) and come back.
        </p>
      </Item>
    </Screen>
  );
}

export default async function NotesPage() {
  let notes: Note[];
  try {
    notes = await listNotes();
  } catch (error) {
    if (error instanceof ServerUnreachable) {
      return <Unreachable />;
    }
    throw error;
  }

  return (
    <Screen>
      <Item>
        <div className="notes-head">
          <div>
            <h1>Notes</h1>
            <p className="meta">
              {notes.length}
              {notes.length === 1 ? " note" : " notes"} at the moment
            </p>
          </div>
          <NewNoteButton />
        </div>
      </Item>
      <Gallery notes={notes} />
    </Screen>
  );
}
