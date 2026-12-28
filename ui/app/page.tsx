import { Anchor, Stack, Title } from "@mantine/core";
import type { Note } from "@victor/notes";
import { listNotes, ServerUnreachable, serverUrl } from "@/api";

export const dynamic = "force-dynamic";

export default async function Home() {
  return (
    <Stack align="center" pt="xl" maw={720} mx="auto">
      <Title order={1} ta="center">
        Victor
      </Title>
      <Anchor href="/notes" target="_self">
        Notes
      </Anchor>
    </Stack>
  );
}
