import { NoteSchema, type Note } from "@victor/notes";

// The wire of @victor/server, spoken from the pages.
//
// The base url is a local choice: the compose service name inside the
// dev environment (set as VICTOR_API), or localhost when the app runs
// beside the server. Beyond the location, two rules:
//
// - every response is validated against the domain's contract
//   (NoteSchema), so a page can only ever hold a real Note — never a
//   guess at what one looks like;
// - failures keep the domain's vocabulary (NoteNotFound for a 404),
//   so the pages can say what happened without parsing status codes.
const base = (process.env.VICTOR_API ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

export const serverUrl = base;

/** The id is not among the notes: the domain's NOT_FOUND. */
export class NoteNotFound extends Error {
  constructor(id: string) {
    super(`no note with id ${id}`);
    this.name = "NoteNotFound";
  }
}

/** The server is not reachable at all — the dev environment is down. */
export class ServerUnreachable extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "ServerUnreachable";
  }
}

async function get(path: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      headers: { accept: "application/json" },
    });
  } catch (error) {
    throw new ServerUnreachable(
      `${base} is not answering (${
        error instanceof Error ? error.message : "connection failed"
      })`,
    );
  }
  if (res.status === 404) {
    if (path.startsWith("/notes/")) {
      throw new NoteNotFound(path.slice("/notes/".length));
    }
    throw new ServerUnreachable(`${base}${path} answered 404`);
  }
  if (!res.ok) {
    throw new ServerUnreachable(`${base}${path} answered ${res.status}`);
  }
  return res.json();
}

export async function listNotes(): Promise<Note[]> {
  return NoteSchema.array().parse(await get("/notes"));
}

export async function getNote(id: string): Promise<Note> {
  return NoteSchema.parse(await get(`/notes/${encodeURIComponent(id)}`));
}
