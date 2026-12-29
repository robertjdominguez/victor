import { Note, NoteSchema, NoteStorage, compareNotes } from "@victor/notes";

/**
 * In-memory implementation of the notes port: first-class for
 * embedded use and quick hands-on testing. A fresh instance is a
 * fresh store — nothing to clean, nothing to leak.
 *
 * (Domain unit tests, once they come, will write their own few-line
 * fake against the port rather than importing this — that a fake is
 * that small is the proof the port is the right size.)
 */
export function createNotesMemoryStorage(): NoteStorage {
  const notes = new Map<string, Note>();

  return {
    async save(note) {
      notes.set(note.id, NoteSchema.parse(note));
    },
    async get(id) {
      return notes.get(id) ?? null;
    },
    async list() {
      return [...notes.values()].sort(compareNotes);
    },
    async search(query) {
      const q = query.trim().toLowerCase();
      if (q === "") return [];
      return [...notes.values()]
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.body.toLowerCase().includes(q),
        )
        .sort(compareNotes);
    },
    async delete(id) {
      return notes.delete(id);
    },
  };
}
