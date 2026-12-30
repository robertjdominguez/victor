// `cli/new/render.ts`
//
// The spec → text half of the generator: names, field lists, and rule
// checks computed once (`specToVars`), then dropped into templates.
// A template knows two things: `{{slot}}`, and `{{#if op}}` … `{{/if}}`
// on lines of their own. Layout is prettier's job, not ours.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hasDefault,
  isSystemField,
  type DomainSpec,
  type FieldSpec,
} from "./spec";

export type Vars = Record<string, string | boolean>;

const js = (value: unknown) => JSON.stringify(value);
const lines = (all: string[]) => all.join("\n");
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const snake = (s: string) =>
  s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`).replace(/^_/, "");
/** "dueAt" → "Due at" */
const label = (s: string) => upper(snake(s).replaceAll("_", " "));

export function renderTemplate(file: string, vars: Vars): string {
  const lookup = (key: string) => {
    const value = vars[key];
    if (value === undefined)
      throw new Error(`render: unknown slot {{${key}}} in ${file}.tpl`);
    return value;
  };
  return readFileSync(join(import.meta.dir, "templates", `${file}.tpl`), "utf8")
    .replace(
      /^[ \t]*\{\{#if (\w+)\}\}\n([\s\S]*?)^[ \t]*\{\{\/if\}\}\n/gm,
      (_m, key: string, body: string) => (lookup(key) ? body : ""),
    )
    .replace(/\{\{(\w+)\}\}/g, (_m, key: string) => String(lookup(key)));
}

/** The names a domain goes by, derived in one place. */
export function namesOf(spec: DomainSpec) {
  const plural = spec.name.split("-").map(upper).join("");
  return {
    name: spec.name,
    Entity: spec.entity,
    Plural: plural,
    plural: plural.charAt(0).toLowerCase() + plural.slice(1),
    table: spec.name.replaceAll("-", "_"),
    noun: snake(spec.entity).replaceAll("_", " "),
    title: upper(spec.name.replaceAll("-", " ")),
  };
}

function zodFor(f: FieldSpec, spec: DomainSpec): string {
  const nonempty = spec.rules.find(
    (r) => r.kind === "required-nonempty" && r.fields.includes(f.name),
  );
  switch (f.type) {
    case "uuid":
      return "z.uuid()";
    case "date":
      return "z.iso.datetime()";
    case "number":
      return "z.number()";
    case "boolean":
      return "z.boolean()";
    case "enum":
      return `z.enum(${js(f.enum)})`;
    case "string":
      return nonempty
        ? `z.string().trim().min(1, ${js(nonempty.message)})`
        : "z.string()";
  }
}

const shape = (fields: FieldSpec[], spec: DomainSpec) =>
  lines(
    fields.map(
      (f) => `${f.name}: ${zodFor(f, spec)}${f.optional ? ".optional()" : ""},`,
    ),
  );

const TS = { number: "number", boolean: "boolean" } as Record<string, string>;
const tsShape = (fields: FieldSpec[]) =>
  lines(
    fields.map(
      (f) =>
        `${f.name}${f.optional ? "?" : ""}: ${
          f.type === "enum"
            ? f.enum!.map(js).join(" | ")
            : (TS[f.type] ?? "string")
        };`,
    ),
  );

/**
 * What a caller may send to an operation. An operation with no args
 * named takes every field; one that names them takes those. The type is
 * always the entity's own, so an operation cannot drift from it.
 */
function inputFields(spec: DomainSpec, op: "create" | "update"): FieldSpec[] {
  const own = spec.fields.filter((f) => !isSystemField(f.name));
  const args =
    spec.operations
      .find((o) => o.name === op)
      ?.args.filter((a) => a.name !== "id") ?? [];
  const fixed = spec.rules
    .filter((r) => r.kind === "immutable")
    .flatMap((r) => r.fields);
  return own
    .filter((f) => args.length === 0 || args.some((a) => a.name === f.name))
    .filter((f) => op === "create" || !fixed.includes(f.name))
    .map((f) => ({
      ...f,
      optional:
        op === "update" ||
        f.optional ||
        args.find((a) => a.name === f.name)?.optional ||
        (args.length === 0 && f.type === "boolean"),
    }));
}

const defaultFor = (f: FieldSpec) =>
  f.type === "enum" ? f.enum![0] : f.type === "number" ? 0 : false;

/** A valid value for a field, different for each `n`: the tests' data. */
function sample(f: FieldSpec, spec: DomainSpec): string {
  switch (f.type) {
    case "uuid":
      return '`00000000-0000-4000-8000-${String(n).padStart(12, "0")}`';
    case "number":
      return "n";
    case "boolean":
      return "n % 2 === 0";
    case "enum":
      return `(${js(f.enum)} as const)[n % ${f.enum!.length}]`;
    case "string":
      return `\`${f.name} \${n}\``;
    case "date": {
      // A date ordered before createdAt/updatedAt must be in the past.
      const past = spec.rules.some(
        (r) =>
          r.kind === "cross-field-order" &&
          r.fields[0] === f.name &&
          isSystemField(r.fields[1]),
      );
      return `\`${past ? 2001 : 2099}-01-01T00:00:0\${n}.000Z\``;
    }
  }
}

const samples = (fields: FieldSpec[], spec: DomainSpec) =>
  lines(fields.map((f) => `${f.name}: ${sample(f, spec)},`));

/** Rules about a whole entity, checked on create and on update. */
function entityRules(spec: DomainSpec): string {
  return lines(
    spec.rules
      .filter((r) => r.kind === "cross-field-order")
      .map(({ fields: [first, second], message }) => {
        const present = [first, second]
          .filter((n) => spec.fields.find((f) => f.name === n)!.optional)
          .map((n) => `entity.${n} !== undefined && `)
          .join("");
        return `if (${present}new Date(entity.${second}) < new Date(entity.${first}))
          throw invalid(${js(message)}, [${js(second)}]);`;
      }),
  );
}

function uniqueRules(spec: DomainSpec): string {
  const unique = spec.rules.filter((r) => r.kind === "unique");
  if (unique.length === 0) return "";
  return lines([
    "// Read-then-write: two simultaneous writers can both pass. A database",
    "// constraint is the place to close that, if it ever matters here.",
    "const others = (await storage.list()).filter((o) => o.id !== entity.id);",
    ...unique.map(({ fields, message }) => {
      const same = fields.map((n) => `o.${n} === entity.${n}`);
      const set = fields
        .filter((n) => spec.fields.find((f) => f.name === n)!.optional)
        .map((n) => `entity.${n} !== undefined && `)
        .join("");
      return `if (${set}others.some((o) => ${same.join(" && ")}))
        throw invalid(${js(message)}, ${js(fields.slice(0, 1))});`;
    }),
  ]);
}

/** A test per rule a create can break. */
function ruleTests(spec: DomainSpec, create: FieldSpec[]): string {
  const settable = (n: string) => create.some((f) => f.name === n);
  const refused = (name: string, setup: string, input: string) => `
  test(${js(name)}, async () => {
    const { service } = setup();
    ${setup}
    await expect(service.create(${input})).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });`;
  return lines(
    spec.rules.flatMap(({ kind, fields, message }) => {
      if (!fields.every(settable)) return [];
      if (kind === "required-nonempty")
        return [refused(message, "", `{ ...input(1), ${fields[0]}: "  " }`)];
      if (kind === "cross-field-order")
        return [
          refused(
            message,
            "",
            `{ ...input(1), ${fields[1]}: "1999-01-01T00:00:00.000Z" }`,
          ),
        ];
      if (kind === "unique")
        return [
          refused(message, "await service.create(input(1));", "input(1)"),
        ];
      return [];
    }),
  );
}

const SQL_TYPE = {
  uuid: "uuid",
  string: "text",
  date: "timestamptz",
  number: "double precision",
  boolean: "boolean",
  enum: "text",
};

/** The UI's view of a field, as a literal. */
const uiField = (f: FieldSpec) =>
  `{ name: ${js(f.name)}, label: ${js(label(f.name))}, type: ${js(f.type)}${
    f.optional ? "" : ", required: true"
  }${f.enum ? `, options: ${js(f.enum)}` : ""} },`;

export function specToVars(spec: DomainSpec): Vars {
  const has = (op: string) => spec.operations.some((o) => o.name === op);
  const own = spec.fields.filter((f) => !isSystemField(f.name));
  const create = inputFields(spec, "create");
  const update = inputFields(spec, "update");
  const lead = own.find((f) => f.type === "string")?.name ?? "id";
  const sent = (f: FieldSpec) => create.find((c) => c.name === f.name);
  const immutable = spec.rules.filter((r) => r.kind === "immutable");
  const partial = spec.rules.find((r) => r.kind === "partial-nonempty");
  const col = (f: FieldSpec) => `"${snake(f.name)}"`;
  const codes = new Set(["NOT_FOUND", "VALIDATION_FAILED", ...spec.errorCodes]);

  return {
    ...namesOf(spec),
    create: has("create"),
    update: has("update"),
    delete: has("delete"),
    hasButton: has("create") || has("delete"),
    testUpdate: has("create") && has("update"),
    testDelete: has("create") && has("delete"),
    ruleTests: has("create") ? ruleTests(spec, create) : "",
    store: spec.store,
    errorCodes: [...codes].map(js).join(" | "),

    entityShape: shape(
      spec.fields.filter((f) => f.name !== "id"),
      spec,
    ),
    createShape: shape(create, spec),
    updateShape: shape(update, spec),
    defaults: lines(
      own
        .filter((f) => !f.optional && hasDefault(f))
        .filter((f) => !sent(f) || sent(f)!.optional)
        .map((f) => `${f.name}: ${js(defaultFor(f))},`),
    ),
    entityRules: entityRules(spec),
    uniqueRules: uniqueRules(spec),
    immutableRules: lines(
      immutable.flatMap((r) =>
        r.fields.map(
          (n) => `if ((changes as Record<string, unknown>)?.${n} !== undefined)
            throw invalid(${js(r.message)}, [${js(n)}]);`,
        ),
      ),
    ),
    partialMessage: js(
      partial?.message ?? "an update must change at least one field",
    ),

    createSample: samples(create, spec),
    updateSample: samples(update, spec),
    fullSample: samples(own, spec),
    requiredSample: samples(
      own.filter((f) => !f.optional),
      spec,
    ),

    columnDefs: spec.fields
      .map(
        (f) =>
          `${col(f)} ${SQL_TYPE[f.type]}${
            f.name === "id" ? " PRIMARY KEY" : f.optional ? "" : " NOT NULL"
          }`,
      )
      .join(",\n"),
    columns: spec.fields.map(col).join(", "),
    columnValues: spec.fields
      .map((f) => {
        const value = `valid.${f.name}`;
        if (f.type === "date")
          return f.optional
            ? `\${${value} === undefined ? null : new Date(${value})}`
            : `\${new Date(${value})}`;
        return `\${${value}${f.optional ? " ?? null" : ""}}`;
      })
      .join(",\n"),
    columnUpdates: spec.fields
      .filter((f) => f.name !== "id")
      .map((f) => `${col(f)} = EXCLUDED.${col(f)}`)
      .join(",\n"),
    fromRow: lines(
      spec.fields.map((f) => {
        const value = `row.${snake(f.name)}`;
        const read =
          f.type === "date"
            ? `new Date(${value} as string).toISOString()`
            : value;
        return `${f.name}: ${
          f.optional ? `${value} === null ? undefined : ${read}` : read
        },`;
      }),
    ),

    tsEntity: tsShape(spec.fields.filter((f) => f.name !== "id")),
    tsCreate: tsShape(create),
    tsUpdate: tsShape(update),
    lead,
    formFields: lines(create.map(uiField)),
    toggleFields: lines(
      has("update")
        ? update.filter((f) => f.type === "boolean").map(uiField)
        : [],
    ),
    detailFields: lines(
      own
        .filter((f) => f.name !== lead)
        .filter(
          (f) =>
            f.type !== "boolean" ||
            !has("update") ||
            !update.some((u) => u.name === f.name),
        )
        .map(uiField),
    ),
    wording: lines(own.map((f) => `${f.name}: ${js(`${label(f.name)}.`)},`)),
  };
}
