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

export interface ApiIssue {
  path: string[];
  code: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code:
      | "NOT_FOUND"
      | "VALIDATION_FAILED"
      | "MALFORMED_BODY"
      | "UNKNOWN_PATH"
      | "METHOD_NOT_ALLOWED"
      | "INTERNAL"
      | (string & {});
    message: string;
    issues: ApiIssue[];
  };
}

/** A well-formed failure the API chose to return. */
export class NotesApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(body.error.message);
    this.name = "NotesApiError";
    this.status = status;
    this.body = body;
  }
}

/** A network-shaped failure (DNS, refused, CORS, timeout). */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super("could not reach the notes API", { cause });
    this.name = "NetworkError";
  }
}

// The server render may need a different address than the browser: in
// compose, API_URL is the api on the internal network. Unset, both use
// the public one.
const API_URL = (
  (typeof window === "undefined" ? process.env.API_URL : undefined) ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

/**
 * A single call. Throws NotesApiError on a well-formed 4xx/5xx and
 * NetworkError on a transport failure, so callers can say "couldn't
 * reach the API" or "the API said no" — in that order.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...init.headers,
      },
      // A read or write is a "now" question; the browser refetches.
      cache: "no-store",
    });
  } catch (cause) {
    throw new NetworkError(cause);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let body: unknown;
  if (text !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!res.ok) {
    const errBody =
      body &&
      typeof body === "object" &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "object"
        ? (body as ApiErrorBody)
        : {
            error: {
              code: "UNKNOWN",
              message: String(body),
              issues: [],
            },
          };
    throw new NotesApiError(res.status, errBody);
  }

  return body as T;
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
