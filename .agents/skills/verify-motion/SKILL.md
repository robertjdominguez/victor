---
name: verify-motion
description:
  Proves a route change is a transition rather than a document swap using a
  frame burst plus per-frame mean luminance, and states the house motion laws
  (ease-out, under 10px, under 300ms, no overshoot). Use after any change to UI
  motion, before claiming a transition works, or when a page flash is reported.
---

# Proving a transition

## Why suites are not enough

A suite asserts that the destination appears. A document swap and a
choreographed crossfade both arrive. Green runs prove arrival, not the journey
between — this session passed e2e on a web that was still flashing white and
skipping its transitions.

## Burst and luminance

```sh
rm -rf /tmp/burst && mkdir /tmp/burst
ffmpeg -hide_banner -loglevel error -ss 2.2 -to 4.8 \
  -i ui/test-results/<slug>/video.webm -vf fps=12 /tmp/burst/f_%02d.png -y

for f in /tmp/burst/*.png; do
  ffmpeg -hide_banner -loglevel quiet -i "$f" -vf scale=1:1 \
    -f rawvideo -pix_fmt rgb24 - 2>/dev/null | od -An -tu1
done
```

White reads ~250 on every channel; this app's darks read 20–45. Read across the
window:

- a hard step to brightness and back — a document swap (the bug);
- a gentle drift across several frames — a crossfade (choreography running);
- no frame landing bright — no FOUC.

Choose the `-ss`/`-to` window to straddle the journey's route changes; the
recording dwells, so the window can be loose.

## House motion laws

- ease-out `[0.22, 1, 0.36, 1]`, travel under 10px, duration under 300ms, never
  overshoot. Motion is seasoning, not the dish.
- The route transition is React's `<ViewTransition>`, bound in
  `ui/src/route-view.tsx`. Do not layer AnimatePresence on it — two transition
  systems on one node fight.
- e2e keeps motion **on**: the recording is the proof, and the PR's reader
  watches the video.

## Trace

PR #12 introduced the choreography; the PR #13 session used the burst to prove
bare anchors skipped it (a brightness step) and `next/link` restored it (a 31→39
drift, zero white frames).
