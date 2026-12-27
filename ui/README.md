# Web ui

The web face of Victor: a Next.js application (App Router) over the domains. A
domain gets a face the way every other seam is added — one line and one folder,
not a rewrite:

- `src/domains.ts` — the registry of the domains the web speaks, in the order it
  offers them. The index and the navigation both read this list.
- `app/` — one folder per domain, its routes spelled as paths: `app/notes/` is
  the notes domain (`/` index, `/notes` the list, `/notes/[id]` a single note).
  Later, `app/tasks/`, and the index learns of it without being touched.

The shape a page takes is never hand-copied: it is the domain's contract,
`z.infer` of that `schema.ts`. The data is spoken by `@victor/server` over the
wire: the notes pages fetch `GET /notes` and `GET /notes/[id]`, and every
response is validated with `NoteSchema` before a page holds it, so the ui cannot
drift from the domain (see `src/api.ts`).

## Run

```sh
bun install   # at the repository root — the workspace takes the rest
just dev      # the dev environment: the web ui comes up with the rest (the URLs are printed)
just ui       # this app alone, in hot-reload development mode (next dev, its own port)
```

Where the wire is lives in `VICTOR_API`, a local choice: the dev environment
sets it to the server's service, and a standalone `just ui` falls back to
`http://localhost:3000`. The port is a local choice in `.env` (`DEV_UI_PORT`),
the same rule as the server's `DEV_PORT`; `just dev` prints the URL it picked.

## Test

```sh
just e2e   # from the repository root: bring up the dev environment, run the journeys in a real browser, keep the recording
```

The journeys in `e2e/` are the pages' proof in a real browser, against the live
dev environment; the notes journey is the baseline any change to these pages
must keep green. Every run records a video under `test-results/` — the After
section of a PR that changes the ui is one of those videos (see AGENTS.md).
