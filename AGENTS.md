# Agents

This repository is built to be developed by agents: the work decomposes into
small seams, the test suite is the definition of done, and the prose is written
so it can be followed without a human on the shoulder. The bar for a change is
identical to a human's: a small diff, one seam, proven by tests.

## Read first

In this order, before touching code:

1. `README.md` — why the project is shaped this way.
2. `docs/README.md` — how: domains, contracts, seams, storage, testing.
3. `docs/contributing.md` — the working rules. Everything said here is a summary
   of those three pages; when they disagree, they win.

## Skills

`.agents/skills/` holds the house skills: short runbooks that distil lessons
this repo has already paid for — the in-app link convention, the motion proof,
the styling audit, the recording pipeline, the PR workflow. The location follows
the Agent Skills standard, so the harnesses that implement it (pi among them)
each discover a skill by name and description and read it in full only when its
moment arrives — one runbook, shared instead of forked. When a lesson is paid
for twice, distil it into a skill there and point at it; do not re-explain it in
chat or in docs.

## Commands

Everything runs with [Bun](https://bun.sh) (1.3 or newer) and `just` (run
`just --list` for the full list):

```sh
bun install          # workspace dependencies
just test            # every suite in the workspace
just serve           # run the server on an ephemeral port, printed at boot
just prettier        # format code and prose (run before committing)
just prettier-check  # verify formatting without writing (what CI runs)
just dev             # dev environment: the in-side up (fixed ports, scratch state), then the ui dev loop (HMR)
just dev-down        # stop the stack, keep its state
just dev-clean       # stop the stack and wipe its state
just ui              # the web ui loop alone (Next.js dev mode, HMR), with or without the stack
just e2e             # ui end-to-end journeys against the dev environment, recorded
```

The dev environment's port comes from `.env` (`DEV_PORT`), copied from
`.env.example` on first run of `just dev`; `just dev` prints the URL. Ports are
always local choices — never hardcode them in code or docs.

`requests/notes.http` is a tour of the `/notes` contract in order, with each
expected response in a comment beside its request. It expects a fresh store and
should be run against `just dev`, top to bottom.

## Where things live

One change, one seam. Identify the seam before writing a line:

- `domains/<name>/` — the inner layer: contract (`schema.ts`, zod, the single
  source of truth), entity, service, and the storage port. No transports, no
  other domains, no IO beyond its ports. Business rules live in the service; the
  schema owns shape and boundary validity.
- `storage/` — implementations of the domains' ports. May import a domain's
  contract; a domain never imports its storage.
- `server/` — the composition root and transports: it binds the choices (which
  storage, which transport, which domains) and maps the domain's error contract
  onto the wire. No business rules.
- `docs/`, the READMEs — prose, wrapped at 80 columns by Prettier.

If a change seems to require two seams, it is two changes.

## Testing

- Test first, in the same seam the behavior will live in.
- Two layers, both green: domain tests (the service, a fake storage, no server)
  and transport tests (a real server, ephemeral storage). Storage adapters are
  proven by the domain's contract suite, unchanged.
- Fixtures come from the domain schemas (zod arbitraries), never hand-copied.
- The ui is proven end-to-end: a real browser walks the journeys against the dev
  environment (`just e2e`), and every run records a video under
  `ui/test-results/`.
- Done means `bun test` passes. Show the output, not a summary of it.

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
- A PR that changes the ui carries a Playwright recording demonstrating the
  change, attached to the body: `just e2e` leaves the journey's video under
  `ui/test-results/`, and that is what drops next to the After section. The
  reader sees the change; they are not merely told about it.
- No file lists, no test results — the diff and the suite already carry both;
  the body is for the reader, not the changelog.
- No narrow wrap either: the 80-column hold applies to prose in the repo, not to
  the body of a PR, which is written in full paragraphs.

## Style

- Commits: imperative, short, one seam each; the message names the change, the
  body explains the choice. Say which implementation is easiest to swap later
  when the choice matters.
- Prose: complete sentences, 80 columns, no project-state in permanent docs
  ("coming soon", "for now") — that belongs in the commit or the issue.
- Leave `just prettier-check` green.
