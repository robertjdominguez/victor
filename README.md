# Victor

Most software is still architected as if one team of humans reads it, on a
2019-vintage stack. In 2026 the audience is threefold — people who use the app,
agents that call it, agents that write it — and the stack underneath changes on
a schedule. What survives those pressures is architecture: specifically, an
architecture in which every significant choice sits behind a seam that can be
swapped without a rewrite.

Victor is built this way. It composes out of small, self-contained domains —
each owning its entities, rules, and storage, and standing behind a stable
service API — and its organizing idea is _deferred choice_: the transport, the
storage backend, and even which domains exist are decisions that can be
postponed and revisited at a seam. People and agents, users and developers, all
act on the same tested surface.

## Getting started

Requires [Bun](https://bun.sh) 1.3 or newer.

```sh
bun install
just test    # every suite in the workspace
just dev     # notes: http://localhost:3000, restarting on changes
```

The server is the domain over the wire:

```sh
curl -s localhost:3000/notes
curl -s -X POST localhost:3000/notes -d '{"title":"hello","body":"world"}'
```

State lives in a domain's home: the JSON store is at `STORE_DIR` (default: the
workspace-relative `notes` and `agent` dirs), or in Postgres when `STORE` is
`postgres` and `DB_URL` points at a database. The storage is a choice, not a
fact — the domain does not know which one.

## Development environment

`just dev` runs the server directly with Bun and restarts it when the code
changes. The port is 3000 unless `DEV_PORT` in `.env` says otherwise. Ctrl-C
stops it. `requests/notes.http` walks the whole `/notes` contract top to bottom,
with each expected response captured next to its request.

Only the Postgres tests need Docker: `just db-test` starts a scratch database
and runs every suite against it. `docker compose down` stops the database, and
adding `-v` wipes it.

## Contributing

How to work in this repository — for humans and for agents:
[docs/contributing.md](docs/contributing.md).
