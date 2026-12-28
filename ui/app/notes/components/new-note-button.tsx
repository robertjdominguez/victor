"use client";

// The entry to the authoring route (issue #18): the notes header's New
// note button, worn through the house theme (src/providers.tsx). A quiet
// yet marked control: a hairline of tonal step (mantle → surface0),
// a tonal step on hover, the panel's one bright text moment, and one
// lucide 2px icon — hue stays spent where it is spent (the rail's
// accent, the focus ring). It travels with next/link once the route it
// announces lands — then it is
// `Component={Link} to="/notes/new"`, per the in-app travel rule.
import { Button } from "@mantine/core";
import { Plus } from "lucide-react";

export function NewNoteButton() {
  return (
    <Button
      variant="outline"
      leftSection={<Plus size={16} strokeWidth={2} aria-hidden />}
    >
      New note
    </Button>
  );
}
