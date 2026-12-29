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
  /**
   * Find notes whose title or body contains the query, case-
   * insensitively. The query is not an id and needs no other
   * interpretation: it is a fragment of the note's text.
   * Ordered exactly as list() (createdAt then id), so the two
   * views agree. Empty or whitespace-only queries match nothing.
   */
  search(query: string): Promise<Note[]>;
  delete(id: string): Promise<boolean>;
}

/** list and search agree on order: createdAt ascending, then id */
export function compareNotes(a: Note, b: Note): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id.localeCompare(b.id);
}
