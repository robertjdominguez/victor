"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  notesApi,
  type CreateInput,
  type Note,
  type UpdateInput,
} from "@/lib/notes-api";
import { describeError } from "@/lib/describe-error";

/**
 * A notes store, client-side. The server renders the initial list and
 * the initial note; from there the browser owns the state and speaks
 * to the API in this hook (no React Query, no extra state lib for
 * commit 3 — plain React state + the API client + toasts).
 *
 * Invalidation is by shape, not by ID: a change revalidates every
 * mounted consumer in this tree by replacing the array or by
 * replacing the note at its own ID. A future React Query commit
 * replaces this hook one-for-one and the components above do not
 * notice.
 */
interface NotesStoreValue {
  notes: Note[];
  loaded: boolean;
  byId: (id: string) => Note | undefined;
  create: (input: CreateInput) => Promise<Note | null>;
  update: (id: string, input: UpdateInput) => Promise<Note | null>;
  remove: (id: string) => Promise<boolean>;
  /**
   * Server-side search. Returns the matched notes in the list view's
   * order. An empty/whitespace query resolves to [] (the service treats
   * it as "no search"), so callers can clear a box without a request.
   */
  search: (query: string) => Promise<Note[]>;
  refresh: () => Promise<void>;
}

const NotesStoreContext = React.createContext<NotesStoreValue | null>(null);

export function NotesStoreProvider({
  initial,
  children,
}: {
  initial: Note[] | null;
  children: React.ReactNode;
}) {
  const [store, setStore] = React.useState<Note[]>(() => initial ?? []);

  const refresh = React.useCallback(async () => {
    try {
      setStore(await notesApi.list());
    } catch (err) {
      toast.error(describeError(err));
    }
  }, []);

  const value = React.useMemo<NotesStoreValue>(
    () => ({
      notes: store,
      loaded: initial !== null,
      byId: (id) => store.find((n) => n.id === id),
      async create(input) {
        try {
          const note = await notesApi.create(input);
          setStore((s) => [note, ...s]);
          toast.success("note created");
          return note;
        } catch (err) {
          toast.error(describeError(err));
          return null;
        }
      },
      async update(id, changes) {
        try {
          const note = await notesApi.update(id, changes);
          setStore((s) => s.map((n) => (n.id === id ? note : n)));
          toast.success("note saved");
          return note;
        } catch (err) {
          toast.error(describeError(err));
          return null;
        }
      },
      async remove(id) {
        try {
          await notesApi.delete(id);
          setStore((s) => s.filter((n) => n.id !== id));
          toast.success("note deleted");
          return true;
        } catch (err) {
          toast.error(describeError(err));
          return false;
        }
      },
      async search(query) {
        const q = query.trim();
        if (q === "") return [];
        try {
          const res = await notesApi.search(q);
          return res.notes;
        } catch (err) {
          toast.error(describeError(err));
          return [];
        }
      },
      refresh,
    }),
    [store, initial, refresh],
  );

  return (
    <NotesStoreContext.Provider value={value}>
      {children}
    </NotesStoreContext.Provider>
  );
}

/**
 * A consumer. Fails loudly on the server (this is a `use client`
 * module) — the provider above lives inside layout.tsx. For commit
 * 3 that is enough: every page under /notes is inside the same
 * provider.
 */
export function useNotesStore(): NotesStoreValue {
  const ctx = React.useContext(NotesStoreContext);
  if (!ctx)
    throw new Error("useNotesStore must be used inside <NotesStoreProvider>");
  return ctx;
}
