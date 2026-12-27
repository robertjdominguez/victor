---
name: next-app-router-links
description:
  All in-app navigation in the ui module is next/link; a bare <a> is a full
  document swap that flashes white and silently skips ViewTransition. Use when
  adding or touching a link in ui/, when a route change flashes white, or when
  page motion stops running.
---

# In-app links are `next/link`

## The rule

Every navigation to another page of this app uses `next/link` in `ui/`. A bare
`<a>` is reserved for genuinely external destinations (`target="_blank"`,
`rel="noreferrer"`); there are currently none.

## Why

The App Router keeps the client runtime alive across navigation. A bare `<a>`
performs a full document swap instead, and two things break at once:

- the browser paints its canvas between documents, and a dark app flashes white
  (a FOUC);
- a `ViewTransition` never fires for a full reload, so the route choreography
  silently stops running. The arrival page still renders, so the suites keep
  passing.

This is a convention, not a preference: follow the framework's primitives for
transport, same as the domains follow their contracts.

## The second line

`ui/app/globals.css` carries `:root { background: #1e1e2e }` — the document
canvas paints mantle (Catppuccin) so even a hard reload, the one navigation the
convention cannot cover, is dark. Keep it in step with the palette if the
palette moves.

## Proving the fix

After changing a link, prove the transition instead of trusting it: sample a
frame burst across the route change and read the mean pixel of each frame. A
document swap steps to brightness; a crossfade drifts gently. See the
`verify-motion` skill for the exact procedure.

## Trace

PR #13 session (2026-12-27): the index invitation and the rail (brand and rows)
were bare anchors, and "some route changes" white-flashed — the report was right
until all five in-app links became `next/link` and the frame burst showed a
dark, gradual handoff.
