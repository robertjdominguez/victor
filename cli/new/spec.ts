// `cli/new/spec.ts`
//
// The `DomainSpec` is the small, fixed JSON shape every other piece of
// the CLI speaks. Templates render from it; the prompts produce it;
// the LLM (optional) is constrained to it. It is the single source of
// truth for what a "domain" is, in the same sense that each domain's
// `schema.ts` is the source of truth for its own shape.
//
// Keep this file small. If you need to add a field, the templates must
// change in the same commit (see the plan: invariant 4).

import * as z from "zod/v4";

/**
 * The closed set of business-rule shapes the CLI knows how to express.
 * The LLM, when used, returns `kind` from this set and nothing else.
 * The deterministic path maps the user's prose onto the same set.
 */
export const RuleKindSchema = z.enum([
  "cross-field-order", // a field must be >= another (updatedAt >= createdAt)
  "required-nonempty", // a string field must be non-empty after trim
  "enum-membership", // a field's value must be in a closed set
  "partial-nonempty", // an update must change at least one field
  "unique", // two rows cannot share the same value(s)
  "immutable", // a field cannot be changed after create
]);

export const FieldSpecSchema = z
  .object({
    name: z
      .string()
      .regex(/^[a-z][A-Za-z0-9]*$/, "field names must be camelCase"),
    type: z.enum(["string", "uuid", "date", "number", "boolean", "enum"]),
    optional: z.boolean().optional(),
    enum: z.array(z.string()).min(1).optional(),
  })
  .refine((f) => f.type !== "enum" || (f.enum?.length ?? 0) >= 1, {
    message: "enum fields need a non-empty `enum` list",
  });

export const RuleSpecSchema = z.object({
  kind: RuleKindSchema,
  fields: z.array(z.string().min(1)).min(1),
  message: z.string().min(1),
});

export const OperationSpecSchema = z
  .object({
    name: z.enum([
      "create",
      "get",
      "list",
      "search",
      "update",
      "delete",
      "custom",
    ]),
    custom: z.string().min(1).optional(),
    args: z.array(FieldSpecSchema),
    returns: z.enum(["entity", "list", "void", "boolean"]),
  })
  .refine((o) => o.name !== "custom" || (o.custom?.length ?? 0) >= 1, {
    message: "custom operations need a `custom` method name",
  });

const DomainSpecShape = z.object({
  name: z
    .string()
    .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, "name must be kebab-case"),
  entity: z.string().regex(/^[A-Z][A-Za-z0-9]*$/, "entity must be PascalCase"),
  fields: z.array(FieldSpecSchema).min(1),
  rules: z.array(RuleSpecSchema),
  operations: z.array(OperationSpecSchema),
  errorCodes: z.array(
    z.string().regex(/^[A-Z][A-Z0-9_]*$/, "error codes are UPPER_SNAKE_CASE"),
  ),
  store: z.enum(["memory", "json", "postgres"]),
});

/** The fields every entity has and the service, not the caller, sets. */
export const SYSTEM_FIELDS = {
  id: "uuid",
  createdAt: "date",
  updatedAt: "date",
};

export const isSystemField = (name: string) => name in SYSTEM_FIELDS;

// Names the generated files already use for something else.
const TAKEN_DOMAINS = ["notes", "agent", "domains"];
const TAKEN_ENTITIES =
  "Array Boolean Button Date Error Headers Input Label Map Number Object Promise React Request Response Set String".split(
    " ",
  );

/** Whether create can fill a required field the caller did not send. */
export const hasDefault = (f: { type: string }) =>
  ["boolean", "number", "enum"].includes(f.type);

/**
 * Everything the generator cannot honor is refused here, by name, before
 * a file is written. A spec that parses is a spec that generates.
 */
export const DomainSpecSchema = DomainSpecShape.superRefine((spec, ctx) => {
  const refuse = (message: string) => ctx.addIssue({ code: "custom", message });
  const field = (name: string) => spec.fields.find((f) => f.name === name);

  if (TAKEN_DOMAINS.includes(spec.name))
    refuse(`the domain name "${spec.name}" is taken`);
  if (TAKEN_ENTITIES.includes(spec.entity))
    refuse(`the entity name "${spec.entity}" collides with a built-in`);

  for (const [name, type] of Object.entries(SYSTEM_FIELDS)) {
    const f = field(name);
    if (f?.type !== type || f.optional)
      refuse(`fields must include a required "${name}" of type ${type}`);
  }
  const names = spec.fields.map((f) => f.name);
  if (new Set(names).size !== names.length)
    refuse("field names must be unique");

  const ops = spec.operations.map((o) => o.name);
  if (new Set(ops).size !== ops.length) refuse("operations must be unique");
  for (const op of ["get", "list"] as const)
    if (!ops.includes(op)) refuse(`the "${op}" operation is required`);
  for (const op of spec.operations) {
    if (op.name === "search" || op.name === "custom")
      refuse(`the "${op.name}" operation cannot be generated yet`);
    if (op.name !== "create" && op.name !== "update") continue;
    for (const arg of op.args) {
      if (op.name === "update" && arg.name === "id") continue;
      if (!field(arg.name) || isSystemField(arg.name))
        refuse(`${op.name}: "${arg.name}" is not a field a caller can set`);
    }
  }

  const create = spec.operations.find((o) => o.name === "create");
  if (create && create.args.length > 0)
    for (const f of spec.fields) {
      if (isSystemField(f.name) || f.optional || hasDefault(f)) continue;
      const arg = create.args.find((a) => a.name === f.name);
      if (!arg || arg.optional)
        refuse(
          `create must require "${f.name}": it is a required ${f.type} with no default`,
        );
    }

  for (const rule of spec.rules) {
    const about = rule.fields.map(field);
    if (about.some((f) => !f)) {
      refuse(`rule "${rule.message}" names a field that does not exist`);
      continue;
    }
    const every = (ok: (f: FieldSpec) => boolean) => about.every((f) => ok(f!));
    if (
      rule.kind === "required-nonempty" &&
      !every((f) => f.type === "string" && !f.optional)
    )
      refuse(`rule "${rule.message}" needs required string fields`);
    if (
      rule.kind === "cross-field-order" &&
      (about.length !== 2 || !every((f) => f.type === "date"))
    )
      refuse(`rule "${rule.message}" needs exactly two date fields`);
    if (rule.kind === "enum-membership" && !every((f) => f.type === "enum"))
      refuse(`rule "${rule.message}" needs enum fields with their values`);
  }

  const immutable = spec.rules
    .filter((r) => r.kind === "immutable")
    .flatMap((r) => r.fields);
  const update = spec.operations.find((o) => o.name === "update");
  if (update) {
    const asked = update.args.filter((a) => a.name !== "id");
    const settable = (asked.length > 0 ? asked : spec.fields).filter(
      (f) => !isSystemField(f.name) && !immutable.includes(f.name),
    );
    if (settable.length === 0) refuse("update has no field it may change");
  }
});

export type RuleKind = z.infer<typeof RuleKindSchema>;
export type FieldSpec = z.infer<typeof FieldSpecSchema>;
export type RuleSpec = z.infer<typeof RuleSpecSchema>;
export type OperationSpec = z.infer<typeof OperationSpecSchema>;
export type DomainSpec = z.infer<typeof DomainSpecSchema>;

/** Parse a raw JSON value into a `DomainSpec`, or throw a `z.ZodError`. */
export function parseDomainSpec(raw: unknown): DomainSpec {
  return DomainSpecSchema.parse(raw);
}
