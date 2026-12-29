"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NoteRowList } from "@/components/note-row-list";
import { NewNoteCta } from "@/components/notes-list";
import { useNotesStore } from "@/hooks/notes-store";
import type { Note } from "@/lib/notes-api";

/**
 * The search box, and what it does. Type, it searches (debounced —
 * we do not hit the server on every keystroke), and the list under it
 * becomes the matches. Clear the box and it goes back to "everything,
 * in order of what you touched last" — the notes the store already
 * holds, with no extra request.
 *
 * The search is server-side and the list stays the same NoteRowList,
 * so a match is indistinguishable from a note: no second row shape, no
 * "you're in search mode" chrome. The only thing that changes is the
 * set and the small "n results" count in the header.
 */
export function NotesSearch() {
  const { notes, loaded, search } = useNotesStore();

  const [value, setValue] = React.useState("");
  const [results, setResults] = React.useState<Note[] | null>(null);
  const [pending, setPending] = React.useState(false);

  const searching = results !== null;

  // Debounce the query. A trailing timer so the last keystroke is the
  // one that fires; earlier ones are cancelled.
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const runId = React.useRef(0);

  const run = React.useCallback(
    async (q: string) => {
      const id = ++runId.current;
      if (!q.trim()) {
        setResults(null);
        setPending(false);
        return;
      }
      setPending(true);
      const hits = await search(q);
      // A newer keystroke won the race: drop this stale answer.
      if (id !== runId.current) return;
      setResults(hits);
      setPending(false);
    },
    [search],
  );

  const onValue = (v: string) => {
    setValue(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void run(v), 220);
  };

  const clear = () => {
    setValue("");
    clearTimeout(timer.current);
    setResults(null);
    setPending(false);
  };

  const shown = searching ? (results ?? []) : notes;
  const countLabel = searching
    ? `${(results ?? []).length} ${results?.length === 1 ? "match" : "matches"}`
    : notes.length === 1
      ? "1 note"
      : `${notes.length} notes`;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full max-w-lg">
        <Search
          strokeWidth={1.5}
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={value}
          onChange={(e) => onValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") clear();
          }}
          placeholder="Search notes by title or body"
          aria-label="Search notes by title or body"
          className="h-9 pl-8 pr-8"
        />
        {value && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {pending
          ? "Searching…"
          : searching
            ? countLabel
            : "Everything, in order of what you touched last."}
      </p>

      {!loaded ? (
        <p className="mx-auto max-w-lg px-4 py-6 text-center text-sm text-muted-foreground">
          Could not reach the notes API. Start it with{" "}
          <code className="font-mono">just dev</code>, then refresh.
        </p>
      ) : searching ? (
        (results ?? []).length === 0 ? (
          <p className="mx-auto max-w-lg px-4 py-6 text-center text-sm text-muted-foreground">
            {pending
              ? "Searching…"
              : "Nothing matches that. A different word, or a different case of it?"}
          </p>
        ) : (
          <NoteRowList notes={shown} />
        )
      ) : shown.length === 0 ? (
        <NewNoteCta />
      ) : (
        <NoteRowList notes={shown} />
      )}
    </div>
  );
}
