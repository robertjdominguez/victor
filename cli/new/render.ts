// `cli/new/render.ts`
//
// The template renderer. Read the `.tpl`, substitute `{{var}}` with the
// value of `vars[var]`, return the string.
//
// This is a ~30-line hand-rolled replacer, not a templating library.
// The reason is the repo's own "easiest to swap later" rule: we own
// the emitter.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DomainSpec, FieldSpec } from "./spec";

const here = dirname(fileURLToPath(import.meta.url));

export function renderTemplate(
  name: string,
  vars: Record<string, string>,
): string {
  const path = join(here, "templates", `${name}.tpl`);
  const raw = readFileSync(path, "utf8");
  return raw.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => {
    const value = vars[key];
    if (value === undefined) {
      throw new Error(`render: unknown slot {{${key}}} in ${name}.tpl`);
    }
    return String(value);
  });
}

/**
 * The map from template name to its file on disk. A template's file is
 * named `<name>.tpl` or `<name>.ts.tpl` — whichever exists. This lets
 * the renderer keep its simple `{{var}}` contract while the templates
 * live under their final filenames.
 */
const TEMPLATE_FILES: Record<string, string> = {
  "schema.ts": "schema.ts.tpl",
  entity: "entity.ts.tpl",
  "storage-port": "storage-port.ts.tpl",
  service: "service.ts.tpl",
  "storage-memory": "storage-memory.ts.tpl",
  error: "error.ts.tpl",
  index: "index.ts.tpl",
  "schema.test.ts": "schema.test.ts.tpl",
  "service.test.ts": "service.test.ts.tpl",
};

export function renderTemplateName(
  name: string,
  vars: Record<string, string>,
): string {
  const file = TEMPLATE_FILES[name];
  if (!file) throw new Error(`render: no template named \`${name}\``);
  const path = join(here, "templates", file);
  const raw = readFileSync(path, "utf8");
  return raw.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => {
    const value = vars[key];
    if (value === undefined) {
      throw new Error(`render: unknown slot {{${key}}} in ${file}`);
    }
    return String(value);
  });
}

// ────────────────────────────────────────────────────────────────────
// The spec → vars compiler. One function, one tested seam.
// ────────────────────────────────────────────────────────────────────

const ZOD_BY_TYPE = {
  uuid: "z.uuid()",
  string: "z.string().trim().min(1)",
  date: "z.iso.datetime()",
  number: "z.number()",
  boolean: "z.boolean()",
} as const;

function zodFor(field: FieldSpec): string {
  if (field.type === "enum") {
    return `z.enum(${JSON.stringify(field.enum!)})`;
  }
  const base = ZOD_BY_TYPE[field.type];
  if (field.optional) {
    return `${base}.optional()`;
  }
  return base;
}

function fieldDecl(field: FieldSpec, indent = "  "): string {
  return `${indent}${field.name}: ${zodFor(field)},`;
}

export function renderFieldsBlock(fields: FieldSpec[]): string {
  return fields
    .filter((f) => f.name !== "id")
    .map((f) => fieldDecl(f))
    .join("\n");
}

export function renderCreateBlock(spec: DomainSpec): string {
  const op = spec.operations.find((o) => o.name === "create");
  const fields = op
    ? op.args
    : spec.fields.filter(
        (f) => f.name !== "id" && !["createdAt", "updatedAt"].includes(f.name),
      );
  return fields.map((f) => fieldDecl(f)).join("\n");
}

export function renderUpdateBlock(spec: DomainSpec): string {
  const op = spec.operations.find((o) => o.name === "update");
  const fields = op
    ? op.args.filter((f) => f.optional)
    : spec.fields.filter((f) => f.optional);
  return fields.map((f) => fieldDecl(f)).join("\n");
}

export function renderErrorCodesBlock(spec: DomainSpec): string {
  if (spec.errorCodes.length === 0) return `"VALIDATION_FAILED"`;
  return spec.errorCodes.map((c) => `"${c}"`).join(" | ");
}

export function renderRuleServiceBlock(spec: DomainSpec): string {
  const rule = spec.rules.find((r) => r.kind === "required-nonempty");
  if (!rule) return "";
  const [field] = rule.fields;
  const message = rule.message;
  return `if (!(input.${field} ?? "").trim()) throw fail("VALIDATION_FAILED", ${JSON.stringify(message)});`;
}

export function specToVars(spec: DomainSpec): Record<string, string> {
  const camel = spec.entity.charAt(0).toLowerCase() + spec.entity.slice(1);
  const pluralPascal =
    spec.entity.charAt(0).toUpperCase() + camel.slice(1) + "s";
  const snake = camel
    .replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)
    .replace(/^_/, "");
  return {
    name: spec.name,
    entity: spec.entity,
    entity_snake: snake,
    entity_plural: pluralPascal,
    fieldsBlock: renderFieldsBlock(spec.fields),
    createBlock: renderCreateBlock(spec),
    updateBlock: renderUpdateBlock(spec),
    errorCodesBlock: renderErrorCodesBlock(spec),
    requiredNonemptyService: renderRuleServiceBlock(spec),
  };
}
