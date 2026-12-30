/**
 * The wire contract of the notes API. Mirrors domains/notes/schema.ts
 * (zod) and server/routes.ts (the error contract). If the API's shape
 * changes, this file is the first place to look.
 *
 * We do not import @victor/notes here: the boundary is HTTP, and the
 * types are the browser's view of that boundary. Keeping the web
 * workspace's dep tree free of the domain's package is deliberate —
 * it is the architecture telling us these two sides should not see
 * each other's modules.
 */

import { request } from "@/lib/api";

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInput {
  title: string;
  body?: string;
}

export interface UpdateInput {
  title?: string;
  body?: string;
}

/** The search envelope, mirroring the GET /notes/search response. */
export interface SearchResult {
  notes: Note[];
  query: string;
  count: number;
}

export const notesApi = {
  list: () => request<Note[]>("/notes"),
  get: (id: string) => request<Note>(`/notes/${encodeURIComponent(id)}`),
  /**
   * Search notes by title/body fragment, server-side. Returns the notes
   * the server matched, oldest-first (the list view's own order), so the
   * results drop into the same note-row list without a second sort or a
   * different row shape.
   */
  search: (query: string) =>
    request<SearchResult>(`/notes/search?q=${encodeURIComponent(query)}`),
  create: (input: CreateInput) =>
    request<Note>("/notes", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: string, input: UpdateInput) =>
    request<Note>(`/notes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  delete: (id: string) =>
    request<void>(`/notes/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
