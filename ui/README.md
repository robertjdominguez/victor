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
`z.infer` of that `schema.ts`. The data, when it arrives, is spoken by
`@victor/server` over the wire.

## Run

```sh
bun install   # at the repository root — the workspace takes the rest
just dev      # the dev environment: the web ui comes up with the rest (the URLs are printed)
just ui       # this app alone, in hot-reload development mode (next dev, its own port)
```

The port is a local choice in `.env` (`DEV_UI_PORT`), the same rule as the
server's `DEV_PORT`; `just dev` prints the URL it picked.
