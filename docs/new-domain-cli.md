# The `new` domain CLI

`victor new <name>` creates a working domain from a small spec: its rules, three
stores, HTTP routes, MCP tools, and a web page. There is nothing to edit by hand
afterwards.

```
just new-domain tasks              # asks questions
just new-domain tasks tasks.json   # reads a spec
```

## The flow

1. **Spec.** From the prompts or a file. Anything that cannot be generated is
   refused here, by name.
2. **Plan.** Every new file and every edit is computed in memory. If a file is
   in the way, or a file to edit no longer looks as expected, nothing is
   written.
3. **Write.** The domain, its adapters in `storage/`, its faces in `server/`,
   its page in `web/`, and one entry in each registry (`server/domains.ts`,
   `storage/domains.ts`, `web/src/domains.ts`). Core changes leave the
   registries alone, so a private copy of Victor with its own domains can merge
   core updates without conflicts there.
4. **Verify.** `bun install`, the whole test suite, and the web typecheck.
   `just db-test` also runs the new Postgres adapter against a real database.

Running it again with the same spec changes nothing.

## The spec

`cli/new/spec.ts` defines it. `id`, `createdAt`, and `updatedAt` are required
fields, and `get` and `list` are required operations. `search` and `custom` are
not generated yet. An operation with empty `args` takes every field.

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
  "store": "json"
}
```

`store` is where the domain is kept when `STORE` is not set. All three adapters
are always generated, and `STORE` switches every domain at once. The Postgres
table is created on first use; later schema changes need a migration.

### The six rule kinds

A rule is an object, or a sentence that names its fields ("endsAt must be after
startsAt"). A sentence that fits none of these is refused.

| Kind                | What is generated                                       |
| ------------------- | ------------------------------------------------------- |
| `required-nonempty` | a string field must be non-empty after trim (schema)    |
| `cross-field-order` | one date must be on or after another (service)          |
| `enum-membership`   | a field's value must be in a fixed set (schema)         |
| `partial-nonempty`  | an update must change at least one field (service)      |
| `unique`            | a field's value must be unique among all rows (service) |
| `immutable`         | a field cannot be changed after create (service)        |

## The LLM

The optional LLM step (`rulesFromLlm`, not wired to a command yet) is a
translator, not a code writer. It is given a sentence and the six documented
kinds, and it returns JSON: `{"kind", "fields", "message"}`. It never types
TypeScript. The deterministic path (the default) never touches the network.

## Tests

`bun test cli` checks the spec, the rules, every template, and that the files a
domain is wired into still look the way the CLI expects.
