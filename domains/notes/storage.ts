import { Note } from "./schema.ts";

/**
 * The seam: persistence of notes. The domain owns the port; the
 * implementations live in the storage layer and are wired in at the
 * composition root (the server). memory is for tests and embedded
 * use, JSON-on-disk for files; someday SQLite or Postgres —
 * interchangeable without touching any caller, because nothing
 * upstream names a file: it names this interface.
 *
 * Async on purpose: a future database must be a file swap, not a
 * signature rewrite.
 *
 * Storage is dumb and honest: no domain rules live here. The contract
 * (NoteSchema) is enforced on the way in *and* on the way out — an
 * invalid note is never persisted, and the disk is assumed untrusted.
 */
export interface NoteStorage {
  save(note: Note): Promise<void>;
  get(id: string): Promise<Note | null>;
  list(): Promise<Note[]>;
  delete(id: string): Promise<boolean>;
}

/** list semantics: createdAt ascending, then id — deterministic */
export function compareNotes(a: Note, b: Note): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id.localeCompare(b.id);
}
