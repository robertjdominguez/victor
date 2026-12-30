import { z } from "zod";

/**
 * The contract: the single source of truth for a {{noun}}'s shape.
 * Rules that span fields or rows live in the service.
 */
export const {{Entity}}Schema = z.object({
  id: z.uuid(),
  {{entityShape}}
});

export type {{Entity}} = z.infer<typeof {{Entity}}Schema>;
{{#if create}}

/** Strict: a field a caller may not set is an error, not a shrug. */
export const Create{{Entity}}Schema = z.strictObject({
  {{createShape}}
});

export type CreateInput = z.infer<typeof Create{{Entity}}Schema>;
{{/if}}
{{#if update}}

export const Update{{Entity}}Schema = z.strictObject({
  {{updateShape}}
});

export type UpdateInput = z.infer<typeof Update{{Entity}}Schema>;
{{/if}}
