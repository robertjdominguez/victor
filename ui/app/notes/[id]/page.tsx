import { Anchor, Stack, Text, Title } from "@mantine/core";
import type { Note } from "@victor/notes";
import { getNote, NoteMissing, ServerUnreachable, serverUrl } from "@/api";

// One note, read on each request: the same reasons the list is dynamic —
// a page that shows a live store must not be a snapshot of one — plus the
// id in the url is a promise the server may have already let go, and the
// page says so plainly instead of rendering an empty ghost.
export const dynamic = "force-dynamic";

export default async function NotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let note: Note | undefined;
  let serverDown = false;
  let missing = false;
  try {
    note = await getNote(id);
  } catch (err) {
    if (err instanceof ServerUnreachable) {
      serverDown = true;
    } else if (err instanceof NoteMissing) {
      missing = true;
    } else {
      throw err;
    }
  }

  return (
    <Stack maw={720} mx="auto" pt="xl" gap="md" w="100%">
      <Anchor href="/notes" size="sm">
        all notes
      </Anchor>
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
      ) : missing ? (
        <Stack gap={4}>
          <Text>no note at {id}.</Text>
          <Anchor href="/notes" size="sm">
            back to the list
          </Anchor>
        </Stack>
      ) : (
        <>
          <Title order={1}>{note!.title}</Title>
          {note!.body.length > 0 ? (
            <Text style={{ whiteSpace: "pre-wrap" }}>{note!.body}</Text>
          ) : (
            <Text c="dimmed">no body</Text>
          )}
          <Text c="dimmed" size="sm">
            last changed {new Date(note!.updatedAt).toLocaleString()}
          </Text>
        </>
      )}
    </Stack>
  );
}
