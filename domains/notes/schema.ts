import { z } from "zod";

/**
 * The contract of the notes domain's entity. Single source of truth:
 * types are derived (z.infer), adapters/agents/tests import this file,
 * and the service validates every value that crosses the boundary.
 *
 * The schema owns shape and per-field validity only. The notes domain's
 * business rules — including cross-field ordering (updatedAt never before
 * createdAt) — are enforced by the service, not here, so that they can
 * carry the domain's error contract (code, message) instead of a bare
 * parse failure.
 */
export const NoteSchema = z.object({
  id: z.uuid(),
  // A title is its content: trimmed, and present. Whitespace-only is
  // not a title. (The trim makes this enforceable in 4.x without
  // .check(), which is broken in 4.6.7 — and it normalizes on input.)
  title: z.string().trim().min(1),
  body: z.string(), // free-form text; by convention markdown, owned by clients
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Note = z.infer<typeof NoteSchema>;

/**
 * The service's operation inputs, as contracts in their own right — the
 * same rule that makes NoteSchema the single source of truth for the
 * note: an adapter translates these one-for-one into its own language
 * (an HTTP body, an MCP tool's arguments) and may derive its wire
 * schema from them (zod's z.toJSONSchema), so a request's shape can
 * never drift from the domain's.
 *
 * The title rule is borrowed from NoteSchema, not repeated: one rule,
 * one place. body is optional and defaults to the empty string inside
 * the service — the note is whole, even when the request is not.
 * update is partial by shape; "must change at least one field" is a
 * business rule the service speaks with the domain's error contract,
 * so it stays out of the schema (see service.test.ts).
 */
export const CreateNoteSchema = z.object({
  title: NoteSchema.shape.title,
  body: z.string().optional(),
});

export const UpdateNoteSchema = z.object({
  title: NoteSchema.shape.title.optional(),
  body: z.string().optional(),
});

export type CreateInput = z.infer<typeof CreateNoteSchema>;

export type UpdateInput = z.infer<typeof UpdateNoteSchema>;
