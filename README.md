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

Coming soon.

## Contributing

How to work in this repository — for humans and for agents:
[docs/contributing.md](docs/contributing.md).
