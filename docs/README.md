# Victor — Docs

Victor is built around a domain-driven architecture that prioritizes modularity
and choice: the application is decomposed into independent, self-contained
domains — each owning its own entities, business rules, and persistence — behind
small, stable interfaces, so nothing outside a domain ever depends on its
internals. Wherever possible, implementation is a deferred choice rather than a
fixed decision: storage backends, adapters, and domain strategies sit behind
those interfaces and can be swapped or upgraded (from simple to sophisticated)
without touching consumers. We begin with the **notes** domain served over a Bun
HTTP server, ships without authentication, and is developed test-first — every
domain is added and evolved the same way.

## Architecture

Victor is composed of independent, self-contained domains; the **notes** domain
is the exemplar from which later domains are patterned. Arrows show dependency:
it always flows inward, from transport to domain to storage.

```mermaid
flowchart TB
    C["Client (browser, curl, ...)"]
    S["Bun server — thin transport layer"]
    NA["/notes HTTP adapter"]
    NS["notes service — domain API"]
    SI["Storage interface"]
    JE["JSON on disk (default)"]
    PG["Postgres"]
    LX["SQLite / ... (next choice)"]

    C -->|HTTP| S
    S --> NA
    NA --> NS
    NS --> SI
    SI --> JE
    SI --> PG
    SI -.-> LX
```

### Domains

A domain owns its entities, invariants, and business rules, and exposes a small
service interface as its entire public API. In **notes**: the `Note` entity
(`id`, `title`, `body`, `createdAt`, `updatedAt`) and the operations `create`,
`list`, `get`, `update`, and `delete`. Domains never import each other, and know
nothing about HTTP, CLI, or any other transport.

### Boundaries — hexagonal from the first note

Smallness is scale, not a shortcut: the layering is complete from the first
commit, and the architecture is never sacrificed for speed.

- **Domain (inner layer)**: contract, entity, service, and the _ports_ it needs
  — `NoteStorage`, a domain notion ("where my notes live") — defined in the
  domain, with zero implementation and zero IO.
- **Storage (outer layer)**: implementations of the domains' ports — memory,
  JSON on disk, Postgres — one per shape of the data a deployment wants. The
  same contract suite must pass unmodified for every implementation. Adapters
  import domains; domains never import adapters.
- **Server (composition root)**: the thin Bun entry that binds the choices —
  which storage, which transport — and the HTTP interface. Swapping
  implementations happens here, and nothing upstream moves.
- **Domain tests stay in the domain**: they fake the ports with a few lines,
  because that is what a well-sized port looks like.
- **Cross-domain**: none, at first. When the second domain appears, the
  composition root wires its services together. Domains never import each other,
  and a database or transport concern never appears inside a domain.

### Contracts and validation

Choice is only safe when the seams are enforced, so every domain's contract is
written as a zod schema (`schema.ts`, zod 4.x) that serves as the single source
of truth for its entities' shape and boundary validity. Types are derived with
`z.infer`, never hand-written, and the same file is what adapters, agents, and
tests import — the documentation is importable.

Validation happens where it is owed: the service validates all of its inputs, so
any caller — HTTP route, CLI, agent, bare script — gets identical guarantees;
storage validates on read, because the disk is untrusted; and the transport
adapter stays dumb — parse, call, serialize, map errors. The schema owns shape
and boundary validity; the domain's rules stay the service's business.

Failure speaks one grammar instead of many: a stable shape of
`{ error: { code, message, issues } }` with stable codes (`VALIDATION_FAILED`,
`NOTE_NOT_FOUND`, ...). This is what makes agent consumption reliable — a
machine reads a failure it can reason about, not prose it must interpret.

### Server

A thin Bun server at the app root whose only job is adaptation: it mounts the
notes domain under `/notes/*` and will do the same for each future domain. Its
other face speaks MCP over stdio for agent clients (`server/mcp.ts`): one tool
per domain operation, namespaced (`notes_*`), with argument schemas generated
from the domain's own contracts — the same grammar the HTTP routes use. No
authentication for now — auth is a cross-cutting concern to be added as a
middleware layer when a domain needs it.

### Layout

```
victor/
  package.json            # workspace root (domains/*, storage, server)
  domains/
    notes/                    # inner layer — zero IO, zero adapters
      package.json            # @victor/notes — deps travel with their owner
      index.ts                # published surface: contract + entity + port
      note.ts                 # entity — invariants guaranteed by construction
      note.test.ts
      schema.ts               # zod contract — single source of truth
      schema.test.ts
      storage.ts              # the port: NoteStorage, no implementation
      service.ts              # domain API + error contract
      service.test.ts
  storage/                    # outer layer — implements the domains' ports
    package.json              # @victor/storage
    contract.ts               # the contract suite — all implementations pass it
    contract.test.ts          # the suite, run against memory and JSON
    memory/notes.ts           # in-memory implementation
    json/notes.ts             # JSON on disk — one file per note
    postgres/notes.ts         # Postgres implementation
    postgres/contract.test.ts # the suite, run against Postgres
  server/                     # composition root — binds the choices
    index.ts                  # the HTTP entry point
    services/
      index.ts                # the published service composition surface
      options.ts              # shared compose options (stores, env)
      notes.ts                # notes service composition
      agent.ts                # agent service composition
    utils/
      cors.ts                 # shared transport helpers (CORS origins)
    http/routes.ts            # the /notes HTTP adapter
    http/agent-routes.ts      # the /agent HTTP adapter
    mcp.ts                    # the MCP entry point: the tool registry (stdio)
    mcp/notes.ts              # the notes registrar — one module per domain
    tests/mcp.test.ts         # the MCP layer, tested through the wire
    tests/server.test.ts      # the notes HTTP layer, tested through the wire
    tests/e2e.search.test.ts  # the search HTTP layer, tested through the wire
    tests/agent.test.ts       # the agent HTTP layer, tested through the wire
    Dockerfile                # the dev environment's server
  justfile
  .prettierrc
  docs/
```

### Testing

Everything is developed test-first with `bun:test`, in two layers: domain tests
(service + a fake storage, no server involved) and wire tests (a real server,
ephemeral storage) — both faces: the HTTP suite in `tests/server.test.ts` and
the MCP suite in `tests/mcp.test.ts`. A domain is not done until all of them
Storage implementations join the same discipline by being proven, unchanged, by
the shared contract suite in `storage/contract.ts`: memory and JSON always, and
Postgres whenever a scratch database is supplied through `NOTES_DATABASE_URL`.
Fixtures are generated from the domain schemas (zod arbitraries), never
hand-copied — test data obeys the same contract as production data.

## Why build this way?

Because this design stays cheap to change, and the flexibility is easy to point
at rather than just claim:

- **Any frontend.** The notes domain does not know it is being served over HTTP.
  Today a Bun server exposes it; tomorrow a CLI, TUI, WebSocket, or desktop app
  can expose the same service, or a script can import it directly — it is plain
  TypeScript. A new transport is an adapter written around it, not a rewrite of
  it.
- **Any audience.** The client is a person using a client of their choice — a
  web page, a CLI, a desktop app — or an agent calling the domain directly.
  Either way, what it touches is the same thing: small, structured,
  JSON-speaking operations (`create`, `list`, `get`, `update`, `delete`) that
  behave identically no matter who calls them. Agent access is not an add-on; it
  is the same tested contract a human's client relies on, first-class from day
  one.
- **Any developer.** A human or an agent developing against this codebase gets
  the same DX, because every piece of work is small enough to hold entirely in
  head, every change belongs to exactly one seam (a storage, a route, a domain),
  and the tests are a mechanical definition of done. An agent — the most
  context-hungry developer of all — can pick up a task, tell precisely whose
  files it is, run the suite, and hand back evidence instead of assertions; the
  person reviewing then reads a small, verifiable diff rather than trusting
  vibes.
- **Any storage.** The storage interface is where backends stay a choice:
  memory, JSON on disk, and Postgres are one and the same `NoteStorage` port,
  each proven by the same contract suite. Swap in SQLite, or object storage for
  archives, and the only things that change are `storage/*` and its tests.
  Service, routes, and clients are untouched.
- **Any shape of app.** Add a `journal` domain and `notes` never changes; retire
  it and nothing else notices. Domains arrive and depart on their own timeline
  because none of them depend on one another.
- **Any stage of growth.** One person can read a whole domain in an afternoon:
  one entity, one service, one storage folder. The architecture costs almost
  nothing while the app is small, and earns its keep exactly when the app grows
  up.

The seams are where the choices are deferred — transport, storage, set of
domains — and because tests (not prose) pin the behavior on each side of a seam,
revisiting any choice later stays a local change, not a migration. The same
discipline serves both audiences: the promise a person's client makes and the
one an agent scripts against are the same tested API, so the app grows for
humans and for agents along exactly the same seams. And when an agent is the
_developer_, those seams are simply its DX: a bounded context, a mechanical
specification, and a verifiable finish line.
