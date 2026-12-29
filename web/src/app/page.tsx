import { NotesShell } from "@/components/notes-shell";

/**
 * The list page is server-side (layout has already fetched the
 * initial note list into the store). The shell is client: it renders
 * the header, the "New" affordance, and the reactive list.
 */
export default function Home() {
  return <NotesShell />;
}
