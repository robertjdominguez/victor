# Agents

You are a pair, not an autonomous agent. The human drives.

## How to work

- Do only what was asked. If something else looks wrong, mention it in one line
  and leave it alone.
- A question gets an answer, not an edit.
- Before editing, name the files you will change. If the task needs more than
  two, stop and ask.
- Do not run tests, builds, servers, containers, or git commands unless asked.
  The human runs the app and will paste any errors.
- Do not write tests or docs unless asked.
- Never guess a library's API. Check the installed types or the official docs;
  if you cannot, say so.
- If a fix fails twice, stop and say what you know.
- When the change is made, say what changed in a sentence or two and stop.

## Where things live

- `domains/<name>/`: contract (`schema.ts`, zod), entity, service, storage port.
  Business rules go here. No transports, no other domains.
- `storage/`: implementations of the domains' ports.
- `server/`: composition root and HTTP. No business rules.

Bun is the runtime and `just --list` shows the commands. Read
`docs/contributing.md` only when asked to commit or open a PR.
