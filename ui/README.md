# The ui

The web face of Victor's domains: a Next.js (app router) application on Mantine,
one `app/` folder per domain, so a new domain is a registry line and a folder,
not a rewrite.

## Layout

- `app/` — the pages, one folder per domain. The home reads the store and says
  plainly when there is no server; `/notes` lists the notes, each one a real
  `Note`.
- `src/` — the clients of the wire. Every response is validated against the
  domain's contract (`@victor/notes`), so a page can only ever hold a real
  `Note`.
- `theme.ts` — the one place the surface looks the way it does.
- `e2e/` — the journeys, in a real browser; the proof of the module.

## Run it

```sh
just ui     # dev server against the local server, port from .env
just dev    # the whole dev environment: server + ui, fixed ports
just e2e    # the journeys, with a video under ui/test-results/
```

The port and the api base come from outside — `DEV_UI_PORT` and `VICTOR_API`
(see `.env.example`) — and are never hardcoded here.
