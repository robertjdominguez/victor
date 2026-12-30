import { parseDomainSpec } from "./spec";

/**
 * The `DomainSpec` for a small, fully-specified domain the CLI can
 * render: `tasks`. It is deliberately not the notes domain — it is the
 * golden *kind* (a domain with a required-nonempty text field, a
 * boolean, and two date fields), not a copy of an existing one. The CLI
 * is proven by rendering this into a green, compilable, testable tree.
 *
 * If a domain this small cannot come out green, the CLI is wrong.
 */
export const tasksSpecJson = {
  name: "tasks",
  entity: "Task",
  fields: [
    { name: "id", type: "uuid" },
    { name: "title", type: "string" },
    { name: "done", type: "boolean" },
    { name: "createdAt", type: "date" },
    { name: "updatedAt", type: "date" },
  ],
  rules: [
    {
      kind: "required-nonempty",
      fields: ["title"],
      message: "title must be non-empty after trim",
    },
    {
      kind: "cross-field-order",
      fields: ["createdAt", "updatedAt"],
      message: "updatedAt must be on or after createdAt",
    },
  ],
  operations: [
    {
      name: "create",
      args: [{ name: "title", type: "string" }],
      returns: "entity",
    },
    { name: "get", args: [{ name: "id", type: "uuid" }], returns: "entity" },
    { name: "list", args: [], returns: "list" },
    {
      name: "update",
      args: [
        { name: "id", type: "uuid" },
        { name: "title", type: "string", optional: true },
        { name: "done", type: "boolean", optional: true },
      ],
      returns: "entity",
    },
    {
      name: "delete",
      args: [{ name: "id", type: "uuid" }],
      returns: "boolean",
    },
  ],
  errorCodes: ["NOT_FOUND", "VALIDATION_FAILED"],
  store: "json",
} as const;

/** A parsed `DomainSpec` for the tasks domain. The golden test fixture. */
export const tasksSpec = parseDomainSpec(tasksSpecJson);

/**
 * The other golden spec: everything `tasks` is not. No title, a
 * two-word name, every field type, optional fields, every rule kind.
 */
export const timeEntriesSpec = parseDomainSpec({
  name: "time-entries",
  entity: "TimeEntry",
  fields: [
    { name: "id", type: "uuid" },
    { name: "project", type: "string" },
    { name: "order", type: "number" },
    { name: "status", type: "enum", enum: ["open", "billed"] },
    { name: "billable", type: "boolean" },
    { name: "startsAt", type: "date" },
    { name: "endsAt", type: "date", optional: true },
    { name: "ownerId", type: "uuid", optional: true },
    { name: "memo", type: "string", optional: true },
    { name: "createdAt", type: "date" },
    { name: "updatedAt", type: "date" },
  ],
  rules: [
    { kind: "required-nonempty", fields: ["project"], message: "name it" },
    {
      kind: "cross-field-order",
      fields: ["startsAt", "endsAt"],
      message: "endsAt must be on or after startsAt",
    },
    { kind: "enum-membership", fields: ["status"], message: "open or billed" },
    { kind: "partial-nonempty", fields: ["memo"], message: "change something" },
    {
      kind: "unique",
      fields: ["project", "order"],
      message: "order is unique within a project",
    },
    { kind: "immutable", fields: ["ownerId"], message: "ownerId is fixed" },
  ],
  operations: ["create", "get", "list", "update", "delete"].map((name) => ({
    name,
    args: [],
    returns: "entity",
  })),
  errorCodes: [],
  store: "json",
});
