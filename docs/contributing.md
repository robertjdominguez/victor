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

`just serve` runs the domain as a raw process on an ephemeral port — enough to
watch one request. To drive things the way they ship, bring up the dev
environment and step into its loop: the in-side in containers (fixed ports,
persistent-but-scratch state) and the web ui in dev mode, so an edit under `ui/`
hot-reloads in the browser:

```sh
just dev       # build + start the in-side (healthy), then the ui in dev mode
just dev-down  # stop the stack, keep its state
just dev-clean # stop it and wipe the state
```

The ports come from `.env` (`DEV_PORT`, copied from `.env.example` on first
run); `just dev` prints the URLs. The note store is a volume: it survives
`dev-down` and is destroyed by `dev-clean`. Treat it as scratch —
`requests/notes.http` is written to be run against a fresh one, top to bottom.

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

## Contributions from agents

Agents are first-class contributors to this repository — the repo is designed so
one. The bar is identical to the human bar, which is the point:

- Read the two documents above before touching code.
- Own exactly the files in the seam; do not widen the blast radius.
- Prove the change with the suite and show the output, not a summary of it.
- Leave the formatting check green.

A human reviews the same way they would another's work: the diff, the tests, the
seams. No special trust, no special suspicion.
