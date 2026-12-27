---
name: e2e-recordings
description:
  The recording pipeline — project-level Playwright video, stable test slugs
  under ui/test-results, attaching to a PR body with gh --attach, and
  re-attaching on every visual change. Documents the per-test object form that
  breaks video retention. Use when a PR touches the UI, when a PR body lacks its
  video, or when a recording vanishes from test-results.
---

# Recordings

## The rules that hold

- Video is **project-level**: `use: { video: "on" }` in
  `ui/playwright.config.ts`. Never the per-test object form
  `test.use({ video: {...} })` — it moves videos off the standard retention
  path, and the PR body's local reference stops resolving with them (happened
  once; the PR body is the canary).
- Keep journey names stable. The PR body references
  `./ui/test-results/<test slug>/video.webm`; a renamed slug orphans the
  reference. Rename only when the journey itself changed.
- Layout work is recorded at **two viewports** (wide rail, narrow drawer); one
  viewport cannot proof the other.
- e2e keeps motion on (see `verify-motion`): a static video is not a
  demonstration of this app.

## Attaching

On disk, the body holds local paths. `gh pr edit` uploads and rewrites them:

```sh
gh pr edit <n> --body-file body.md \
  --attach ui/test-results/<wide slug>/video.webm \
  --attach ui/test-results/<narrow slug>/video.webm
```

Each `./ui/...` reference in the body becomes a `user-attachments` URL in the
live PR; the body on disk keeps the local path. The body ends with the media — a
body that mentions recordings but ends without them is a promise, not a PR.

## Re-attaching

Every commit that touches pixels gets fresh recordings and a fresh attach. The
reader's copy of the PR must always be playing the current code; a stale
recording next to new style is a lie with a progress bar.

## Trace

PR #10 plumbed the pipeline; PR #11 lost its recordings to the per-test object
form; the PR #13 session attached, then re-attached three times as the rail's
pixels changed under it — gauntlet, attach, and a live-body check after each.
