---
name: ui-restraint
description:
  Steve Schoger's Refactoring UI rules as the house styling standard — depth
  from tonal steps and layered shadows, three-tier contrast, whitespace
  grouping, one accent spent once, consistent radii, one icon voice — plus the
  agent tells this repo paid for. Use when restyling a surface, when a reviewer
  says the UI looks flat or agent-built, and when you or the reviewer is making
  an explicit UI decision that should be critiqued against the standard before
  shipping.
---

# Restraint

## The source

The house's styling standard is **Steve Schoger's** — _Refactoring UI_, with
Adam Wathan. Through-line: an interface is a hierarchy of attention, and the
design work is deciding what gets it and demoting everything else, with a small
set of tools — contrast, whitespace, a limited palette, depth — used in
restraint. The audit below is his guidance applied to this app (Catppuccin
Mocha; Mantine for components; `ui/app/globals.css` for the chrome), and this
skill is as much a **critic** as a recipe.

## The audit — his rule, then the app's answer

1. **Depth.** A box with a hairline border reads as a wireframe; depth is a
   tonal step plus layered shadow (small and close, then wide and soft, low
   opacity). The app carries the steps mantle → base → surface0 → surface1; the
   sidenav rail gets the step and the shadow.
2. **Focus.** One focal point per section; everything else demoted. Text in
   three tiers (name / micro-label / body) by weight and tone (text, subtext0,
   subtext1) — never by hue. The active state is the one loud moment per panel.
3. **Whitespace.** Proximity groups, distance separates; an 8px scale; a breath
   before a section beats a divider most of the time.
4. **Color.** A small fixed palette; the accent — lavender `#b4befe` — is a
   pointing instrument, spent **once** (the active row's icon; the focus ring)
   and never on decoration: not the brand, not hovers, not gradients. If
   hierarchy is being carried by color when weight or size could carry it, say
   so.
5. **Radii.** One small scale per app (8 / 12 here); changing a radius is
   changing the language, not adjusting taste.
6. **Icons.** One family, one stroke weight, one optical size — lucide's 2px
   across; an icon that looks heavier than its neighbours is a second design.
7. **Motion.** Short and quiet — under 10px, under 300ms, ease-out — confirming
   cause and effect, never decorating it (the `verify-motion` skill carries the
   laws and the proof).

## The critic

When a UI decision is proposed or made — "make the card bigger", "mark the
active item with an underline", "a subtle gradient hairline would polish it" —
run it through the standard **before it ships**, and say which principle it
answers to:

- Which tool does it move: depth, focus, whitespace, color, radii, icons,
  motion?
- What does it demote? Every emphasis is relative: what goes up makes something
  else down — name it.
- Does it spend the accent a second time, or create a second focal point?
- Does it change geometry under the cursor, or add a fourth text tier? That is a
  tell, not a taste.

A decision that cannot answer these is a taste; one that can is design. Critique
the diff, not the taste of the person who made it.

## The tells this repo has paid for

- a left-edge indicator bar — and the 2px ghost gutter every row reserves for
  the bar only one of them wears;
- precision theatre: `font-weight: 620`, an 11px gap. Choose a value on the
  scale and hold it;
- hand-rolled `::-webkit-scrollbar`, gradient hairlines, gradient text;
- "selected" expressed as a line at the edge of the row instead of a state of
  the row.

## Before auditing

Read the files on disk (see the `trust-the-disk` skill). The last audit in this
house was about to run on a stylesheet that did not exist.

## Trace

PR #13 session (2026-12-27): the restyle pass added depth, the three text tiers,
the accent spent once; the `border-left` bar — and its ghost gutter — went when
the reviewer said the pattern itself read as machine-made, the accent moving
inside the row to its icon. The critic section is what that exchange was, one
turn at a time.
