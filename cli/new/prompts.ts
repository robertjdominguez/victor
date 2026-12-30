// `cli/new/prompts.ts`
//
// The interactive path to a `DomainSpec`. Uses `@clack/prompts`. The
// LLM step is *not* here — when the user accepts a rule, it goes to
// `rulesToRules` (deterministic) or `llmRulesToRules` (optional).
//
// This file is exercised indirectly: `bun test` does not drive the
// prompts; the full path (spec → rules → emit → patch) is covered by
// commit 6 and 8's tests.

import * as clack from "@clack/prompts";
import { parseDomainSpec } from "./spec";

export interface ParsedSpecFile {
  spec: unknown;
}

/**
 * Walk the spec questions in order and produce a parsed `DomainSpec`.
 * Each question maps to one field of the spec. The user can skip the
 * interactive path entirely by passing a `--spec` JSON file (commit 8
 * handles that; `parseSpecFile` is the shared seam).
 */
export async function specFromPrompts(): Promise<
  ReturnType<typeof parseDomainSpec>
> {
  clack.intro("new domain");

  const name = (await clack.text({
    message: "Domain name (kebab-case, e.g. notes)?",
    placeholder: "notes",
  })) as string;
  if (clack.isCancel(name)) clack.cancel("cancelled");
  if (!name) clack.cancel("a name is required");

  const entity = (await clack.text({
    message: "The entity's PascalCase name (e.g. Note)?",
    placeholder: name.charAt(0).toUpperCase() + name.slice(1),
  })) as string;
  if (clack.isCancel(entity)) clack.cancel("cancelled");

  const fieldNames = (await clack.text({
    message:
      "The entity's fields one per line, `name` then `type` " +
      "(types: string, uuid, date, number, boolean, enum)?",
    placeholder:
      "id\nuuid\ntitle\nstring\nbody\nstring\ncreatedAt\ndate\nupdatedAt\ndate",
  })) as string;
  if (clack.isCancel(fieldNames)) clack.cancel("cancelled");

  const fields = parseFields(fieldNames);

  const ops = (await clack.multiselect({
    message: "Which operations?",
    options: [
      { value: "create", label: "create" },
      { value: "get", label: "get" },
      { value: "list", label: "list" },
      { value: "search", label: "search" },
      { value: "update", label: "update" },
      { value: "delete", label: "delete" },
    ],
    required: true,
  })) as string[];
  if (clack.isCancel(ops)) clack.cancel("cancelled");

  const rules = (await clack.text({
    message:
      "The domain's rules, one per line, in plain English (or blank for none)?",
    placeholder:
      "title must be non-empty after trim\nupdatedAt must be on or after createdAt",
  })) as string;
  if (clack.isCancel(rules)) clack.cancel("cancelled");

  const errorCodes = (
    (await clack.text({
      message: "The domain's error codes, comma-separated?",
      placeholder: "NOT_FOUND, VALIDATION_FAILED",
    })) as string
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const store = (await clack.select({
    message: "The default store?",
    options: [
      { value: "memory", label: "memory (RAM)" },
      { value: "json", label: "json (on-disk)" },
      { value: "postgres", label: "postgres" },
    ],
    initialValue: "memory",
  })) as string;
  if (clack.isCancel(store)) clack.cancel("cancelled");

  const raw = {
    name,
    entity,
    fields,
    rules: rules
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => ({ raw: s })),
    operations: ops.map((o) => ({
      name: o,
      args: [],
      returns: "entity" as const,
    })),
    errorCodes,
    store,
  };

  const spec = parseDomainSpec(raw);
  clack.outro("spec drafted");
  return spec;
}

function parseFields(text: string): Array<{ name: string; type: string }> {
  const lines = text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const fields: Array<{ name: string; type: string }> = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    fields.push({ name: lines[i], type: lines[i + 1] });
  }
  return fields;
}
