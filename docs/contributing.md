# Contributing

Changes here are best when they are small, local to one seam, and proven by
tests. That is not a house rule — it is the architecture doing its job.

## Read first

1. [The root README](../README.md) — why the project is shaped this way.
2. [`docs/README.md`](README.md) — how: domains, contracts, seams, storage,
   testing.

Every contributing decision below follows from those two pages.

## Environment

- **Bun** — the runtime; `bunx` runs tools without a local install
- **just** — the task runner; `just --list` shows the recipes
- **Prettier** — formatting, prose wrapped at 80 columns (`.prettierrc`)
- **zod 4.x** — the language of contracts; each domain's `schema.ts` is the
  single source of truth for its shape and types (`z.infer`)

```sh
just prettier        # format everything (run before committing)
just prettier-check  # verify formatting without writing
bun test             # run the test suite
```

## Development loop

`just dev` runs the server with Bun and restarts it when the code changes. The
port is 3000 unless `DEV_PORT` in `.env` says otherwise. Notes are stored under
`./notes/`; treat them as scratch, and delete the directory to start fresh.

`just db-test` starts a scratch Postgres in Docker and runs every suite,
including the Postgres adapter's. `docker compose down` stops it, and adding
`-v` wipes it.

`requests/notes.http` is a tour of the `/notes` contract in order — create, get,
list, patch, the failure shapes, delete and its proof. Each request carries the
expected response in a comment next to it, captured against a live server. It
runs in anything that reads the IntelliJ http-client format. When one disagrees
with what you see, the server or the comment is lying; that is the point of the
tour.

## Change by seam

One change, one seam. Know which side of the seam a line of code lives on before
you write it:

- **Domain logic** (entities, contracts, rules, services) → `domains/<name>/` —
  and never a transport, a framework, or another domain. The domain's contract
  is `schema.ts` (zod); types are derived with `z.infer`, never hand-written.
  Schemas own shape and boundary validity; business rules stay in the service —
  don't smuggle rules into the schema.
- **Storage adapters** (implementations of a domain's storage port) →
  `storage/`, where they import the domain's contract — never the reverse — and
  are proven by re-running that domain's contract suite, unchanged.
- **Transports and adapters** (HTTP routes, CLI, anything that speaks a
  protocol) → `server/` — the composition root that binds the choices: which
  storage, which transport, around which domains. Adapters parse, call,
  serialize, and map schema errors to their wire contract; they contain no
  business validation.
- **Prose** (this file, `docs/`, the READMEs) → wrap at 80 columns; Prettier
  will hold the line, keep the ideas yours

If a change seems to require touching two seams at once, that is the
architecture telling you the change should be two changes.

## Test first, test forever

- Write the failing test before the behavior, in the same seam the behavior will
  live in.
- Two layers, both must be green: **domain tests** (the service, with a fake
  storage, no server) and **transport tests** (a real server, ephemeral
  storage).
- Fixtures come from the domain schemas — generated with zod arbitraries, never
  hand-copied. Test data obeys the same contract as production data.
- "Done" means `bun test` passes, not "it looks right."

## Style

- Commits: imperative, short, one seam each; the message names the change, the
  body explains the choice.
- Prose: complete sentences, wrapped at 80 columns, no project-state ("coming
  soon", "for now") in permanent docs — that belongs in the commit or the issue.
- When choosing an implementation, prefer the one easiest to swap later and say
  so in the commit body.

## Pull requests

Title a PR the way you name a change, and write the body the way you tell a
story.

- **Title** — semantic convention, imperative: `type: imperative summary`. The
  `type` is the kind of change (`feat`, `fix`, `docs`, `chore`, …); the summary
  begins with a verb and says what changed — "add a Postgres adapter", not
  "added a Postgres adapter" or "Postgres adapter work". No trailing period.
- **Body** — prose, always these three sections, always in this order:
  - **Overview** — the _why_: the problem or opportunity that makes the change
    worth merging.
  - **Before** — the user journey, step by step: how it went for someone who met
    the problem.
  - **After** — how things changed: how the same journey goes now.
- No file lists, no test results — the diff and the suite already carry both;
  the body is for the reader, not the changelog.
- No narrow wrap either: the 80-column hold applies to prose in the repo, not to
  the body of a PR, which is written in full paragraphs.

## Contributions from agents

Agents follow [`AGENTS.md`](../AGENTS.md); where it disagrees with this page, it
wins.
