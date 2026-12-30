import { z } from "zod";

/**
 * The contract of the {{entity}} domain's entity. Single source of
 * truth: types are derived (z.infer), adapters/agents/tests import this
 * file, and the service validates every value that crosses the
 * boundary.
 *
 * The schema owns shape and per-field validity only. The domain's
 * business rules are enforced by the service, not here, so that they
 * can carry the domain's error contract (code, message) instead of a
 * bare parse failure.
 */
export const {{entity}}Schema = z.object({
  id: z.uuid(),
  {{fieldsBlock}}
});

export type {{entity}} = z.infer<typeof {{entity}}Schema>;

/**
 * The service's operation inputs, as contracts in their own right. The
 * {{entity}} schema is the single source of truth for the {{entity}};
 * the operation schemas borrow their field types, not repeated, so a
 * request's shape can never drift from the domain's.
 */
export const Create{{entity}}Schema = z.object({
  {{createBlock}}
});

export const Update{{entity}}Schema = z.object({
  {{updateBlock}}
});

export type CreateInput = z.infer<typeof Create{{entity}}Schema>;

export type UpdateInput = z.infer<typeof Update{{entity}}Schema>;
