import { Anchor, Card, Stack, Text, Title } from "@mantine/core";
import type { Note } from "@victor/notes";
import { listNotes, ServerUnreachable, serverUrl } from "@/api";

// The list renders the wire: every note the server holds, read on each
// request. Dynamic on purpose — a page that shows a live store must not
// be a snapshot of one; and if the server is down, it says so plainly
// with the address it is expected at, rather than pretending the
// collection is empty.
export const dynamic = "force-dynamic";

export default async function NotesPage() {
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
    <Stack maw={720} mx="auto" pt="xl" gap="md" w="100%">
      <Title order={1}>Notes</Title>
      {serverDown ? (
        <Stack gap={4}>
          <Text>the server is unreachable.</Text>
          <Text c="dimmed" size="sm">
            bring it up with{" "}
            <Text inline component="code">
              just dev
            </Text>{" "}
            ({serverUrl})
          </Text>
        </Stack>
      ) : (
        <>
          <Text c="dimmed">
            {notes.length === 1 ? "1 note" : `${notes.length} notes`} at the
            moment
          </Text>
          <Stack gap="sm">
            {notes.map((note) => (
              <Card key={note.id} padding="md">
                <Stack gap={4}>
                  <Anchor href={`/notes/${note.id}`} fw={500}>
                    {note.title}
                  </Anchor>
                  {note.body.length > 0 ? (
                    <Text
                      c="dimmed"
                      size="sm"
                      style={{ whiteSpace: "pre-wrap" }}
                      lineClamp={2}
                    >
                      {note.body}
                    </Text>
                  ) : (
                    <Text c="dimmed" size="sm">
                      no body
                    </Text>
                  )}
                </Stack>
              </Card>
            ))}
            {notes.length === 0 && <Text c="dimmed">no notes yet</Text>}
          </Stack>
        </>
      )}
    </Stack>
  );
}
