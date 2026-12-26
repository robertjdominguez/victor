import { Note, NoteSchema } from "./schema.ts";

/**
 * The entity, made — not found. Construction guarantees the notes
 * invariants by structure (timestamps never inverted for a newborn);
 * the contract (NoteSchema) is still run at the end, so no value can
 * leave this function without having been checked by the domain.
 *
 * id and clock are implementation choices: injectable for tests and
 * deterministic setups, sane by default.
 */
export interface CreateNoteOptions {
  /** id generator's product; default crypto.randomUUID() */
  id?: string;
  /** the clock; default now */
  at?: Date;
}

export function createNote(
  title: string,
  body: string,
  options: CreateNoteOptions = {},
): Note {
  const at = options.at ?? new Date();
  const note = {
    id: options.id ?? crypto.randomUUID(),
    title,
    body,
    createdAt: at.toISOString(),
    updatedAt: at.toISOString(),
  };
  return NoteSchema.parse(note);
}
