import type { Note } from "@victor/notes";

import { Item } from "@/stage";
import { NoteCard } from "./notes-cards";

export const Gallery = ({ notes }: { notes: Note[] }) => {
  return (
    <div className="cards">
      {notes.map((note) => (
        <Item key={note.id} style={{ height: "100%" }}>
          <NoteCard note={note} />
        </Item>
      ))}
    </div>
  );
};
