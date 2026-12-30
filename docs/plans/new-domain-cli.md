# Plan: `victor new` — the new-domain CLI

> Status: **approved, in progress.** Owner: the human + one agent in the loop.
> Repo rules that drive this plan: `AGENTS.md`, `docs/contributing.md`.

This file is the single source of truth for the build. If compaction erases the
chat, this file does not. Each commit below is self-contained: it lands green,
and the next commit can start from a clean tree.

## The one-sentence design

A Bun/TS CLI (`victor new`) that takes an interactive (clack) or a `--spec` JSON
input, emits a new domain (`domains/<name>/` + `storage/*` adapters + a
`server/mcp/<name>.ts` registrar + a `server/http/` routes module) by rendering
string templates against a small, fixed **spec** shape, and emits a **patch
file** (not an applied edit) for the two wire-in lines the composition root
needs. The LLM is optional, default off, and owns exactly one judgment:
translating the user's rules-in- English into the rule-kind vocabulary that the
deterministic rule table consumes. Everything else is string substitution.
Nothing else can drift.

## Hard constraints (from the repo's own docs)

- One change, one seam. A commit that touches two seams is two commits.
- Test first, in the seam where the code lands. `bun test` green.
- No LLM dependency on the tool itself. `AGENT_MODEL` unset ⇒ fully offline,
  deterministic output.
- The CLI only _emits_ files and patches. It never edits existing files
  directly. Wire-ins are a patch file the human applies.
- The LLM, when used, speaks exactly one contract: `[{kind, field, message}]`
  with `kind` in a fixed enum. It writes no TypeScript. The repo's own "prefer
  the one easiest to swap later" rule: the deterministic path is the foundation,
  the LLM is a swap-in.

## Decided (from the open questions)

- **C.1 — Location.** The CLI lives in its own top-level `cli/` workspace, _not_
  under `server/`. Reason: this is a _generator_, not a transport. It is not a
  face (HTTP, MCP, web) talking to the running system; it produces files for the
  human to review. Putting it in `server/` would mix it with the runtime's
  adapters and make it look like the server has a CLI, which it does not. The
  `cli/` workspace is its own seam, its own test file, its own `package.json`.
  This matches the repo's own convention: `domains/` holds domain code,
  `storage/` holds adapters, `server/` holds the runtime, `web/` holds the UI. A
  tool that builds the repo belongs alongside all of them, not inside any one.
- **C.2 — Field input.** Plain `text` per field, `select` for the type. No
  autocomplete.
- **C.3 — Patch format.** A **unified diff** that `git apply` can consume. It's
  what a PR body could quote. The CLI writes it to `victor-new.patch` in the
  CWD; it never applies it.
- **C.4 — No `bun install`, no `bun test` from the CLI.** The workspace already
  has Bun. Tests are the human's `just test`, per the repo's convention. The CLI
  emits; it does not run.
- **C.5 — One binary, `victor`, with a subcommand `new`.** The repo already has
  `bun server/index.ts`, `bun server/mcp.ts`, `bun scripts/seed.ts` as the other
  entry points; `victor new` fits that namespace. `cli/package.json`'s `bin` is
  `{"victor": "./bin/victor.ts"}`.

## The spec shape (stable from commit 2 onward)

```ts
// cli/new/spec.ts
export type RuleKind =
  | "cross-field-order" // updatedAt >= createdAt
  | "required-nonempty" // title.trim().length >= 1
  | "enum-membership" // status in {active, archived}
  | "partial-nonempty" // an update must change >= 1 field
  | "unique" // two rows cannot share title + scope
  | "immutable"; // a field cannot be changed after create

export interface FieldSpec {
  name: string; // camelCase field name
  type: "string" | "uuid" | "date" | "number" | "boolean" | "enum";
  optional?: boolean;
  enum?: string[]; // when type === "enum"
}

export interface RuleSpec {
  kind: RuleKind;
  fields: string[]; // which fields the rule touches
  message: string; // the domain's error message, verbatim
}

export interface OperationSpec {
  name: "create" | "get" | "list" | "search" | "update" | "delete" | "custom";
  custom?: string; // the method name when name === "custom"
  args: FieldSpec[];
  returns: "entity" | "list" | "void" | "boolean";
}

export interface DomainSpec {
  name: string; // kebab-case, e.g. "notes"
  entity: string; // singular PascalCase, e.g. "Note"
  fields: FieldSpec[];
  rules: RuleSpec[];
  operations: OperationSpec[];
  errorCodes: string[]; // e.g. ["NOT_FOUND", "VALIDATION_FAILED"]
  store: "memory" | "json" | "postgres";
}
```

The spec is the contract the templates speak. Templates do not know any
business; they know the spec's shape. The notes domain spec (the canonical
fixture) is written out in full at commit 2 and used end-to-end by every test
from there on.

## The rule-kind table (the only "LLM-facing" vocabulary)

`cli/ruleTable.ts` maps each `RuleKind` to:

- a `service.ts` fragment (the rule's enforcement, as a method body);
- a `service.test.ts` fragment (the test that must pass);
- an error-message convention in the domain's `toJSON()`.

The LLM, if asked, returns exactly `RuleSpec[]`. It picks the `kind` from the
table; it writes the prose `message`. It never sees the template strings. This
is the seam where "judgment lives"; it is the _only_ one.

## The commit sequence

Each commit must be green in isolation. "Green" means `bun test` passes on that
tree. A commit that depends on a later commit's test is wrong: move the test
forward.

### 1 — scaffold + dependencies (chore)

- `package.json` (root): add `cli` to the `workspaces` array; add `commander` +
  `@clack/prompts` to the `cli` package (not root, not server).
- `cli/package.json`: a proper workspace package —
  `{"name":"@victor/cli","version":"0.1.0","private":true,"type":"module", "bin":{"victor":"./bin/victor.ts"},"dependencies":{"commander":"^15", "@clack/prompts":"^1"}}`.
- `cli/bin/victor.ts`: a stub that runs `victor new <name>` and prints "not yet
  implemented". It does _not_ import anything from the workspace's TS sources
  yet — it is a stand-alone `bun` script.
- `justfile`: add `new-domain` recipe (a one-liner wrapper over
  `bun cli/bin/victor.ts`).
- Proof: `bun test` green; `just new-domain --help` shows the subcommand and
  exits 0.

### 2 — the spec + its tests (feat)

- `cli/new/spec.ts`: the `DomainSpec` zod contract (the shape above, as a
  `z.object`, with `RuleSpec` and `FieldSpec` in it). The zod contract is the
  _single source of truth_ for the spec shape — the same rule the repo gives to
  `NoteSchema`.
- `cli/new/spec.test.ts`: parse a well-formed notes-domain spec; reject one with
  an unknown `RuleKind`; reject one with a missing `name`. This is the fixture
  that every later commit renders against.
- `cli/new/spec.fixture.ts`: the fully written-out notes-domain spec (fields,
  the two known rules, all six operations, `NOT_FOUND` + `VALIDATION_FAILED`,
  `store: "json"`).
- Proof: `bun test` green.

### 3 — the templates + render (feat)

- `cli/new/templates/`: one `.tpl` per file the CLI emits. Templates are
  **string substitution only** — they take `spec` and return a string. No
  imports, no logic, no `fs`. The list:
  - `schema.ts.tpl`
  - `entity.ts.tpl`
  - `service.ts.tpl`
  - `storage-port.ts.tpl` (the `storage.ts` the domain owns)
  - `storage-json.ts.tpl` (the `storage/json/<name>.ts` adapter)
  - `storage-memory.ts.tpl` (the `storage/memory/<name>.ts` adapter)
  - `error.ts.tpl` (the `<Name>Error` class + `toJSON`)
  - `index.ts.tpl` (the domain's `index.ts` barrel)
  - `tests/schema.test.ts.tpl`
  - `tests/service.test.ts.tpl`
  - `tests/entity.test.ts.tpl`
  - `mcp.ts.tpl` (the `server/mcp/<name>.ts` registrar)
  - `http-routes.ts.tpl` (the `server/http/<name>-routes.ts`)
- `cli/new/render.ts`: `renderTemplate(name, spec) => string`. One function. It
  reads the `.tpl`, does `{{var}}` substitution (a hand-rolled 30-line replacer,
  _not_ a dependency like handlebars — the repo's "easiest to swap later" rule
  applies one level down: we own the emitter).
- `cli/new/render.test.ts`: assert `renderTemplate("schema", notesSpec)` equals
  a hard-coded expected string. The expected string is the _same_ `schema.ts`
  you'd write by hand for notes. This is the test that proves the template is
  right in its very first form.
- Proof: `bun test` green. The notes `schema.ts` fixture must be
  character-for-character what the CLI would emit.

### 4 — emit (feat)

- `cli/new/emit.ts`: `emit(spec, outDir) => Promise<string[]>`. Pure. It writes
  the files the templates declare, under `outDir`. It also emits the
  `domains/<name>/package.json` (a one-line
  `{"name":"@victor/<name>","version":"0.1.0","private":true, "type":"module","exports":{".":"./index.ts"}, "dependencies":{"zod":"^4.0.0"}}`
  — the same as notes').
- `cli/new/emit.test.ts`: run `emit(notesSpec, tmpdir)`; assert the file list
  matches the expected list; assert
  `readFile(tmpdir/"domains" / "notes" / "schema.ts")` equals the expected
  string (the same expected string as commit 3).
- Proof: `bun test` green. The tree `domains/notes/` that the CLI emits is
  _identical_ to the one already in the repo.

### 5 — prompts (feat)

- `cli/new/prompts.ts`: a `specFromQuestions() => Promise<DomainSpec>` using
  `@clack/prompts`. The questions: domain name, entity (auto- capitalized from
  name), fields (a `text`+`select` pair per field — the user names each field,
  then picks its type; C.2 locked), operations (`multiselect` of the six
  standard ones, with `search` optional), rules (`multiline`, one rule per line,
  plain English). The LLM step is _not_ here. When `AGENT_MODEL` is set and the
  user accepts the prompt, the rules go to `rulesToRules` (commit 6); when not,
  they go to the deterministic `ruleTable`.
- No direct test in this commit: the prompt UI is exercised through commit 6's
  full-path tests (spec → rules → emit). The repo's "test in the same seam" rule
  is satisfied by the fact that the spec object the prompts produce is the
  _same_ object the template tests render.
- Proof: (indirect) `bun test` green.

### 6 — rules + LLM adapter (feat)

- `cli/ruleTable.ts`: the
  `RuleKind → {serviceFragment, testFragment, messageConvention}` map.
  Deterministic. This is the _table the LLM chooses from_. It is written as a
  plain TS object, not a template, so it can be unit-tested independently.
- `cli/new/rules.ts`:
  `rulesToRules(rules: string[], spec: DomainSpec) => RuleSpec[]` — the
  deterministic path. Each raw rule string is matched against the table (a
  keyword table, hand-written; no fuzzy matching).
- `cli/new/llm.ts`:
  `llmRulesToRules(rules: string[], spec: DomainSpec, client: ModelClient) => Promise<RuleSpec[]>`.
  When called, it asks the model for `RuleSpec[]` (zod-validated against the
  spec's contract). On any failure, it throws `LlmUnavailable` and the caller
  falls back to `rulesToRules`. The model is **not** a dependency of the CLI:
  the `client` is injected, and `createOllamaModelClient` (already in
  `@victor/storage`) is the default source.
- `cli/new/rules.test.ts`: feed the notes-spec's known rules through
  `rulesToRules`; assert the output equals two `RuleSpec`s (one
  `required-nonempty` on `title`, one `cross-field-order` on
  `[createdAt, updatedAt]`).
- `cli/new/llm.test.ts`: use a _fake_ `ModelClient` (the repo already has this
  pattern in `server/services/agent.ts` — reuse the exact shape). The fake
  returns a fixed `RuleSpec[]`; assert `llmRulesToRules` returns it. Then have
  the fake throw; assert `LlmUnavailable`.
- Proof: `bun test` green.

### 7 — the wire-in patch (feat)

- `cli/new/patch.ts`: `wirePatch(spec: DomainSpec) => string`. Returns a
  **unified diff** that adds:
  - one `export * from` line to `storage/index.ts`;
  - one `const <name>Service = compose<Name>Service(...)` line and a
    `routes.push(create<Name>Routes(...))` line to `server/index.ts`;
  - one `register<Name>Tools(toolset, <name>Service)` line to `server/mcp.ts`;
  - one `compose<Name>Service` export to `server/services/index.ts`. The patch
    is a _string_, not an applied edit. The CLI's responsibility ends here.
- `cli/new/patch.test.ts`:
  `expect(wirePatch(notesSpec)) .toContain("+  registerNotesTools(toolset, notesService)")`
  etc.
- Proof: `bun test` green.

### 8 — the command (feat)

- `cli/bin/victor.ts`: replace the stub. `commander` subcommand:
  `victor new <name> [--spec <json>] [--no-llm] [--dry-run]`. Flow: spec from
  `--spec` or from `prompts`; rules through the LLM if `AGENT_MODEL` set and not
  `--no-llm`; emit to a `tmpdir` (or `--dry-run` to skip the write); write the
  wire-in patch to `victor-new.patch` in the CWD; `clack.log` a summary;
  `outro`.
- `scripts/new-smoke.ts`: end-to-end. It calls the CLI's core (not the binary,
  to keep it fast) against the notes fixture, `--dry-run`, and asserts the
  emitted file list and patch contents match the expected. This mirrors the
  repo's own precedent (`scripts/agent-smoke.ts`).
- Proof: `bun test` green including the smoke.

### 9 — docs (docs)

- `docs/new-domain.md`: a short page. _Creating a new domain_. The spec shape,
  the rule-kind table, the `--spec` / `--dry-run` flags, the patch the human
  applies, and the `just new-domain` usage. Prose rules apply (wrap 80, no
  project-state).
- `README.md`: one line under "Getting started" pointing at the new page. No
  other changes.
- Proof: Prettier check.

### 10 — just recipe polish (chore)

- `justfile`: `new-domain` now runs the real command; a `new-domain-dry` wrapper
  that adds `--dry-run` for review; a `new-domain-spec` that passes a JSON file.
- Proof: `just --list` shows the three recipes; `just new-domain --help`
  exits 0.

## The non-negotiable invariants (checklist for every review)

1. `bun test` green on every commit.
2. The CLI never edits an existing file. It writes new files and emits a patch.
   End of story.
3. The LLM speaks exactly one contract: `RuleSpec[]`. It writes no TS. It is a
   swap-in behind one function.
4. The spec shape is stable from commit 2 to the end. If it must change, it is a
   new commit that rewrites the spec _and_ the templates together (one commit,
   two files, one intent — allowed because they are the same seam: the emitter's
   contract).
5. The notes-domain fixture is the golden test. If the CLI cannot reproduce the
   notes domain, it is wrong.

## Open questions (all decided — see "Decided" above)

- **C.3** Unified diff.
- **C.4** No install/test from the CLI.
- **C.5** One binary named `victor`, subcommand `new`.

## What is _not_ in this plan

- The Postgres adapter for the new domain. It is emitted as a stub that throws
  `NotImplemented` on save, and the human fills it in when they want real
  storage. (The notes Postgres adapter already exists; the CLI's job is to copy
  it, not to write it from scratch — but commit 4's `emit` does **not** emit a
  Postgres file. The `storage/index.ts` patch line for postgres is emitted as a
  comment, ready to uncomment.)
- The web UI. The repo's `web/` is out of scope.
- MCP tool-verb naming beyond the notes convention.
- Any auto-apply of the wire-in patch.
