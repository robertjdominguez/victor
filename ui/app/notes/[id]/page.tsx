import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Note" };

// A single note, at /notes/[id]. A stub — when the data arrives it is
// the `Note` (z.infer of the domain's contract) that `@victor/server`
// answers with for that id: a title, a body, born at one moment and
// edited at the last.
export default async function NotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <article>
      <p>
        <Link href="/notes">&larr; All notes</Link>
      </p>
      <h1>
        This note lives at <code>/notes/{id}</code>
      </h1>
      <p>
        When it exists, it will be the note itself — a title and a body, exactly
        as the notes domain contracts them.
      </p>
    </article>
  );
}
