import { DetailClient } from "@/components/detail-client";

/**
 * The server unwraps the promise the App Router hands us (params is a
 * Promise since Next 15), and hands the id to the client gate. The
 * store itself is client-only — you cannot `useContext` in a server
 * component.
 */
export default async function NotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // `notFound()` is the canonical "we do not have this note" — but the
  // store has the note from the layout's initial list, so we render
  // it in the gate. The gate also knows the distinction between "API
  // down" (store not loaded) and "note deleted" (loaded, not present).
  return <DetailClient id={id} />;
}
