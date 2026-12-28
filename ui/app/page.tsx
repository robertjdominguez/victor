import { Stack, Text, Title } from "@mantine/core";
import type { Note } from "@victor/notes";
import { listNotes, ServerUnreachable, serverUrl } from "@/api";

export const dynamic = "force-dynamic";

export default async function Home() {
  let notes: Note[] = [];
  let serverDown = false;
  try {
    notes = await listNotes();
  } catch (err) {
    if (err instanceof ServerUnreachable) {
      serverDown = true;
    } else {
      throw err;
    }
  }

  return (
    <Stack align="center" pt="xl" maw={720} mx="auto">
      <Title order={1} ta="center">
        Victor
      </Title>
      <Text c="dimmed" ta="center" size="lg">
        The web face of the notes domain.
      </Text>
      {serverDown ? (
        <Stack mt="xl" align="center">
          <Text ta="center">the server is unreachable.</Text>
          <Text c="dimmed" size="sm" ta="center">
            bring it up with{" "}
            <Text inline component="code">
              just dev
            </Text>{" "}
            ({serverUrl})
          </Text>
        </Stack>
      ) : (
        <Stack align="center" mt="xl" gap="xs">
          {notes.map((note) => (
            <Text key={note.id} ta="center">
              {note.title}
            </Text>
          ))}
          {notes.length === 0 && (
            <Text c="dimmed" size="sm" ta="center">
              no notes yet
            </Text>
          )}
        </Stack>
      )}
    </Stack>
  );
}
