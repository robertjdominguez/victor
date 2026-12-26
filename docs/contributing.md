# Contributing

Changes here are best when they are small, local to one seam, and proven by
tests. That is not a house rule — it is the architecture doing its job.

## Read first

1. [The root README](../README.md) — why the project is shaped this way.
2. [`docs/README.md`](README.md) — how: domains, seams, storage, testing.

Every contributing decision below follows from those two pages.

## Environment

- **Bun** — the runtime; `bunx` runs tools without a local install
- **just** — the task runner; `just --list` shows the recipes
- **Prettier** — formatting, prose wrapped at 80 columns (`.prettierrc`)

```sh
just prettier        # format everything (run before committing)
just prettier-check  # verify formatting without writing
bun test             # run the test suite
```

## Change by seam

One change, one seam. Know which side of the seam a line of code lives on before
you write it:

- **Domain logic** (entities, rules, services) → `domains/<name>/` — and never a
  transport, a framework, or another domain
- **Transports and adapters** (HTTP routes, CLI, anything that speaks a
  protocol) → `server/` and similar — adapted around domains, never fused with
  them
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
