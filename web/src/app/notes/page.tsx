import { NotesShell } from "@/components/notes-shell";

/**
 * The notes list. The layout has already fetched the initial list
 * and seeded the store; this page just renders the client shell
 * (header, "New" affordance, the list, the empty state).
 */
export default function NotesPage() {
  return <NotesShell />;
}
