---
name: pr-conventions
description:
  The house workflow around a pull request — the gauntlet order before commit,
  the three-part prose body, attaching recordings last, verifying the live body,
  and re-attaching on every visual commit. Use when opening or updating a PR,
  and when asked how the house does pull requests.
---

# Pull requests, as a workflow

The **shape** lives in `AGENTS.md`, "Pull requests" — read it, do not re-derive
it: a semantic-convention title, a body of three prose sections (Overview,
Before, After), no file lists, no test results, no narrow wrap, and a recording
next to After for anything touching the UI.

This skill is the **order of operations** the sessions paid for.

## The gauntlet, in order

1. `just prettier` — what CI checks is `just prettier-check`.
2. `bun test`, green. Show the output, not a summary.
3. UI touched? `just e2e`, green — then read frames out of the recording (see
   `verify-motion`): a suite can pass while proving the opposite of the claim.
4. Commit per seam: imperative, short, body explains the choice; say which
   implementation is easiest to swap later when it matters.
5. Push, then write the body with local media paths, then attach (see
   `e2e-recordings`).

## Attach last, verify live

Order matters because `--attach` rewrites the body's local paths into upload
URLs. So: body on disk keeps the `./ui/...` paths → attach → check the **live**
body actually ends with the media:

```sh
gh pr view <n> --json body -q .body | tail -4
```

## Draft when not ready

Work that is not review-ready opens as a draft; the sessions' drafts were merged
by the reviewer, not by the author. Ask before closing a loop a human opened it
on.

## Trace

PR #8 wrote the convention; PRs #9–#13 ran its workflow. #13 in particular ran
it four times — gauntlet, attach, and two re-attaches as the rail's pixels
changed — and each re-attach was preceded by the live-body check.
