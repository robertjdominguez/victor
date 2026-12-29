import { NewNote } from "@/components/new-note";

/**
 * The compose page. `NewNote` is entirely client-state — the server does not
 * know a draft exists, so there is no data to prefetch here. A note is only
 * ever created from inside the component, on explicit save with a title.
 */
export default function NewNotePage() {
  return <NewNote />;
}
