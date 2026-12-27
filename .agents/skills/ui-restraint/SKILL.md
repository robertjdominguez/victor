---
name: ui-restraint
description:
  The styling audit the house runs on its own chrome — depth from tonal steps
  and layered shadows, three-voice hierarchy, one accent spent once, no geometry
  on hover, a small radius scale — plus the tells that read as machine-made. Use
  when restyling a surface, or when a reviewer says the UI looks flat,
  agent-built, or like a generated sidebar.
---

# Restraint

## The canvas

Catppuccin Mocha; constants live in `ui/src/catppuccin.ts`. Mantine dresses
components; `ui/app/globals.css` dresses the app chrome. On this palette,
hierarchy is carried by tonal steps (mantle → base → surface0 → surface1), not
by hue.

## The audit, top to bottom

1. **Depth.** A panel sitting beside another gets one tonal step above its
   neighbour plus a soft layered shadow at the seam (small and close, then wide
   and soft). A hairline border alone is flat.
2. **Hierarchy.** Three voices: the name, a micro-label, the content. The one
   loud moment per panel is the active state — said by tonal step, weight, and
   full-contrast text.
3. **Accent, spent once.** Lavender `#b4befe` lives on the active state (tinting
   the row's icon) and on focus rings; nowhere else on the same panel; never the
   brand, never hovers, never gradients.
4. **States do not change geometry.** Hover changes colour and step only.
   Padding, margin, or transform on a row is a layout shift and reads as a
   machine's guess.
5. **Rhythm.** 8px spacing scale; radii from one small scale (8 / 12); one gap
   per list that reads.

## Tells that mark an agent, however clean the code

- a left-edge indicator bar — and the 2px ghost gutter every row reserves for
  the bar only one of them wears;
- precision theatre: `font-weight: 620`, an 11px gap. Choose a value on the
  scale and hold it;
- hand-rolled `::-webkit-scrollbar`, gradient hairlines, gradient text;
- "selected" expressed as a line on the edge instead of a state of the thing.

## Before auditing

Read the files on disk (see the `trust-the-disk` skill). The last audit in this
house was about to run on a stylesheet that did not exist.

## Trace

PR #13 session (2026-12-27): the restyle pass added depth, three voices, and the
accent spent once; then the `border-left` bar — and its ghost gutter — was
removed at the reviewer's word, the accent moving inside the row and onto its
icon.
