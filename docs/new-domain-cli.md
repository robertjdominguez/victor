# The `new` domain CLI

`victor new <name>` scaffolds a new domain — the contract, the entity, the
storage port, the service, the error class, the memory adapter, and the tests —
from a small spec, the same shape every other domain in the monorepo speaks.

The CLI is a generator: it writes files, it does not wire them in. The wire-in
is a prose patch you read and apply. (C.3, C.4.)

## The flow

```
victor new tasks
  → prompts (name, entity, fields, operations, rules, error codes, store)
  → a `DomainSpec` (JSON)
  → the rules, translated from plain English to the six known kinds
  → 10 files under `domains/tasks/`
  → a prose wire-in patch (`tasks-wire-in.txt`)
  → you apply it, `bun install`, `bun test`
```

`--spec <file>` skips the prompts and reads a pre-written `DomainSpec` JSON
instead — the same file you can paste into the prompts.

## The spec

The `DomainSpec` is the small fixed JSON shape the CLI speaks. Six files define
it (`cli/new/spec.ts`); the LLM is never allowed to see anything outside it.

```json
{
  "name": "tasks",
  "entity": "Task",
  "fields": [
    { "name": "id", "type": "uuid" },
    { "name": "title", "type": "string" },
    { "name": "done", "type": "boolean" },
    { "name": "createdAt", "type": "date" },
    { "name": "updatedAt", "type": "date" }
  ],
  "rules": [
    {
      "kind": "required-nonempty",
      "fields": ["title"],
      "message": "title must be non-empty after trim"
    },
    {
      "kind": "cross-field-order",
      "fields": ["createdAt", "updatedAt"],
      "message": "updatedAt must be on or after createdAt"
    }
  ],
  "operations": [
    {
      "name": "create",
      "args": [{ "name": "title", "type": "string" }],
      "returns": "entity"
    },
    {
      "name": "get",
      "args": [{ "name": "id", "type": "uuid" }],
      "returns": "entity"
    },
    { "name": "list", "args": [], "returns": "list" },
    {
      "name": "update",
      "args": [
        { "name": "id", "type": "uuid" },
        { "name": "title", "type": "string", "optional": true },
        { "name": "done", "type": "boolean", "optional": true }
      ],
      "returns": "entity"
    },
    {
      "name": "delete",
      "args": [{ "name": "id", "type": "uuid" }],
      "returns": "boolean"
    }
  ],
  "errorCodes": ["NOT_FOUND", "VALIDATION_FAILED"],
  "store": "memory"
}
```

### The six rule kinds

The LLM, when used, returns one of these — and only one of these. The
deterministic path maps the user's sentence onto the same set.

| Kind                | What the template renders                                      |
| ------------------- | -------------------------------------------------------------- |
| `required-nonempty` | a string field must be non-empty after trim (schema + service) |
| `cross-field-order` | one date must be on or after another (service)                 |
| `enum-membership`   | a field's value must be in a fixed set (schema)                |
| `partial-nonempty`  | an update must change at least one field (service)             |
| `unique`            | a field's value must be unique among all rows (service)        |
| `immutable`         | a field cannot be changed after create (service)               |

## The wire-in patch

The patch is a prose list of the exact lines to add, in the files the
composition root names (`package.json` workspaces, `storage/index.ts`,
`server/services/index.ts`, the new `server/services/<name>.ts`, the new
`server/mcp/<name>.ts`, and the `server/index.ts` router registration). Apply it
in the order shown; `bun test` after step 6 is the seam that says the domain is
wired in.

## The LLM

The optional LLM step (`rulesFromLlm`) is a translator, not a code writer. It is
given a sentence and the six documented kinds, and it returns JSON:
`{"kind", "fields", "message"}`. It never types TypeScript. The deterministic
path (the default) never touches the network.

## Tests

`bun test cli/new/` runs the spec, render, emit, rules, and patch seams. Each is
green in isolation. The CLI does not run the tests it emits — that is the user's
step 3.
