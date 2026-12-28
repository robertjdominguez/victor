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
just serve   # notes: http://localhost:35271   (the port is chosen for you)
```

The server is the domain over the wire:

```sh
curl -s localhost:35271/notes
curl -s -X POST localhost:35271/notes -d '{"title":"hello","body":"world"}'
```

Notes persist under `./notes/` by default (`NOTES_DIR` moves them); the storage
is a choice, not a fact — the domain does not know which one.

## Development environment

`just serve` runs the domain as a raw process; the development environment runs
it the way it ships — in a container, on a fixed port — and then steps into the
ui's loop:

```sh
just dev       # build + start the in-side (healthy), then the ui in dev mode — edit `ui/` and it hot-reloads
just dev-down  # stop the stack (its state is kept)
just dev-clean # stop it and wipe its state
```

The ports come from `.env` (`DEV_PORT`, `DEV_UI_PORT`, copied from
`.env.example` on first run); `just dev` prints the URLs —
`http://localhost:3000` for the wire, `http://localhost:3001` for the ui, by
default. The ui runs in dev mode: edit under `ui/` and the browser refreshes
without a rebuild — that is the loop. Stop it with Ctrl-C and the stack stays
up, to be driven by hand: `requests/notes.http` walks the whole `/notes`
contract top to bottom, with each expected response captured next to its
request.

## Contributing

How to work in this repository — for humans and for agents:
[docs/contributing.md](docs/contributing.md).
