// `cli/new/prompts.ts`
//
// The interactive path to a `DomainSpec`. It asks only what cannot be
// derived; `parseDomainSpec` has the last word, as it does for a file.

import * as clack from "@clack/prompts";
import { rulesFromText } from "./rules";
import {
  isSystemField,
  parseDomainSpec,
  type DomainSpec,
  type FieldSpec,
  type RuleSpec,
} from "./spec";

async function ask<T>(answer: Promise<T | symbol>): Promise<T> {
  const value = await answer;
  if (clack.isCancel(value)) {
    clack.cancel("cancelled; nothing was written");
    process.exit(1);
  }
  return value as T;
}

const text = async (message: string, initialValue = "") =>
  ((await ask(clack.text({ message, initialValue }))) ?? "").trim();

const TYPES = ["string", "boolean", "number", "date", "enum", "uuid"] as const;

export async function specFromPrompts(name: string): Promise<DomainSpec> {
  clack.intro(`new domain: ${name}`);

  const guess = name
    .replace(/ies$/, "y")
    .replace(/s$/, "")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  const entity = await text("One of them is called (PascalCase)?", guess);

  clack.log.info("id, createdAt, and updatedAt are included.");
  const fields: FieldSpec[] = [];
  for (;;) {
    const field = await text("Add a field (camelCase; blank when done)?");
    if (field === "" && fields.length > 0) break;
    if (!/^[a-z][A-Za-z0-9]*$/.test(field) || isSystemField(field)) {
      clack.log.warn("A field needs a camelCase name of its own.");
      continue;
    }
    const type = await ask(
      clack.select({
        message: `${field} is a`,
        options: TYPES.map((value) => ({ value, label: value })),
      }),
    );
    const values =
      type === "enum"
        ? (await text("Its values, comma-separated?"))
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    const required = await ask(
      clack.confirm({ message: `Is ${field} required?` }),
    );
    fields.push({ name: field, type, optional: !required, enum: values });
  }

  const known = [...fields.map((f) => f.name), "createdAt", "updatedAt"];
  const rules: RuleSpec[] = [];
  for (;;) {
    const sentence = await text(
      'Add a rule, like "title must be unique" (blank when done)?',
    );
    if (sentence === "") break;
    const rule = rulesFromText(sentence, known);
    if (rule) {
      rules.push(rule);
      clack.log.info(`${rule.kind}: ${rule.fields.join(", ")}`);
    } else {
      clack.log.warn(
        "Not a rule this can generate. Name the fields it is about.",
      );
    }
  }

  const ops = await ask(
    clack.multiselect({
      message: "Besides get and list, it can",
      options: ["create", "update", "delete"].map((value) => ({
        value,
        label: value,
      })),
      initialValues: ["create", "update", "delete"],
      required: false,
    }),
  );
  const store = await ask(
    clack.select({
      message: "Where is it stored when STORE is not set?",
      options: [
        { value: "json", label: "json (on disk)" },
        { value: "postgres", label: "postgres (needs DB_URL)" },
        { value: "memory", label: "memory (lost on restart)" },
      ],
    }),
  );

  return parseDomainSpec({
    name,
    entity,
    fields: [
      { name: "id", type: "uuid" },
      ...fields,
      { name: "createdAt", type: "date" },
      { name: "updatedAt", type: "date" },
    ],
    rules,
    operations: ["get", "list", ...ops].map((op) => ({
      name: op,
      args: [],
      returns: "entity",
    })),
    errorCodes: [],
    store,
  });
}
