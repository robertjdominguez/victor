"use client";

import { Card, SimpleGrid, Text } from "@mantine/core";
import type { Note } from "@victor/notes";

import { mocha } from "@/catppuccin";

// The notes list, card-shaped: one card per note, the title does the
// linking. Data belongs to the page (fetched and validated there);
// this component only renders it.
export function NotesCards({ notes }: { notes: Note[] }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
      {notes.map((note) => (
        <Card
          key={note.id}
          withBorder
          padding="md"
          radius="lg"
          style={{
            backgroundColor: mocha.base,
            borderColor: mocha.surface0,
          }}
        >
          <Text
            component="a"
            href={`/notes/${note.id}`}
            fw={700}
            size="lg"
            lineClamp={2}
          >
            {note.title}
          </Text>
          <Text mt={10} mb={10} size="sm" c="dimmed" lineClamp={3}>
            {note.body}
          </Text>
          <Text size="xs" c="dimmed">
            created {new Date(note.createdAt).toLocaleDateString()}
          </Text>
        </Card>
      ))}
    </SimpleGrid>
  );
}
