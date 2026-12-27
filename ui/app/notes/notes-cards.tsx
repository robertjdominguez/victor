import Link from "next/link";
import { Card, Text } from "@mantine/core";
import type { Note } from "@victor/notes";
import { mocha } from "@/catppuccin";

// One note: a Mantine Card on the Mocha surfaces — the title links to
// /notes/[id], the body teases in two lines, and the dates sit quiet
// below. Plain presentation, so the page keeps its data and this keeps
// its shape; the cascade that carries it in is the Stage (src/stage.tsx)
// that wraps it.
export function NoteCard({ note }: { note: Note }) {
  return (
    <Card
      withBorder
      style={{
        backgroundColor: mocha.base,
        borderColor: mocha.surface0,
        padding: "1rem",
        height: "100%",
      }}
    >
      <Text size="lg" fw={600}>
        <Link href={`/notes/${note.id}`} style={{ color: "inherit" }}>
          {note.title}
        </Link>
      </Text>
      <Text mt="xs" size="sm" color={mocha.subtext0} lineClamp={2}>
        {note.body}
      </Text>
      <Text mt="sm" size="xs" color={mocha.overlay1}>
        {new Date(note.createdAt).toLocaleDateString()}
      </Text>
    </Card>
  );
}
