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
  title: z.string().min(1),
  body: z.string(), // free-form text; by convention markdown, owned by clients
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Note = z.infer<typeof NoteSchema>;
