import { {{Entity}}Schema, type {{Entity}} } from "./schema.ts";

/** List order: oldest first, id as the tie-break. */
export function compare{{Plural}}(a: {{Entity}}, b: {{Entity}}): number {
  const byAge = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  return byAge !== 0 ? byAge : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
{{#if create}}

/** The entity, made: defaults, then the input, then what the domain sets. */
export function create{{Entity}}(
  input: import("./schema.ts").CreateInput,
  options: { id?: string; at?: Date } = {},
): {{Entity}} {
  const at = (options.at ?? new Date()).toISOString();
  return {{Entity}}Schema.parse({
    {{defaults}}
    ...Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined),
    ),
    id: options.id ?? crypto.randomUUID(),
    createdAt: at,
    updatedAt: at,
  });
}
{{/if}}
