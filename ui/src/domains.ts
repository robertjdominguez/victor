// The domains Victor speaks, in the order the web offers them.
//
// Adding a domain is a seam, not a refactor: one entry here, one folder
// under `app/` (its routes spelled as paths), nothing else. The index, the
// navigation in the layout, and the sidenav (src/sidenav.tsx) read this
// list, so they learn of the new domain without being edited.
import { StickyNote } from "lucide-react";

export const domains = [
  {
    name: "notes",
    label: "Notes",
    href: "/notes",
    blurb: "Free-form notes: a title and a body, and nothing else owns them.",
    icon: StickyNote,
  },
] as const;

export type Domain = (typeof domains)[number];
