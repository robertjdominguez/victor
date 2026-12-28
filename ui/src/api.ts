import { NoteSchema, type Note } from "@victor/notes";

// The wire of @victor/server, spoken from the pages.
//
// The base url is a local choice: the compose service name inside the
// dev environment (set as VICTOR_API), or loopback when the app runs
// beside the server. Beyond the location, two rules:
//
// - every response is validated against the domain's contract
//   (NoteSchema), so a page can only ever hold a real Note — never a
//   guess at what one looks like;
// - failures stay fetch-level: the page decides what "no server" means,
//   the client only says it happened.
const base = (process.env.VICTOR_API ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

export const serverUrl = base;

/** The server is not reachable at all — the dev environment is down. */
export class ServerUnreachable extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "ServerUnreachable";
  }
}

/** The server is reachable, but the id is not a note it holds. */
export class NoteMissing extends Error {
  constructor(path: string) {
    super(path);
    this.name = "NoteMissing";
  }
}

async function get(path: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${base}${path}`);
  } catch (err) {
    throw new ServerUnreachable(
      `unreachable at ${base} (${(err as Error).cause ?? err})`,
    );
  }
  if (!res.ok) {
    if (res.status === 404) throw new NoteMissing(path);
    throw new Error(`the wire answered ${res.status} for ${path}`);
  }
  return res.json();
}

/** The notes, whole: every note the server holds. */
export async function listNotes(): Promise<Note[]> {
  return NoteSchema.array().parse(await get("/notes"));
}

/** The one note under its id. */
export async function getNote(id: string): Promise<Note> {
  return NoteSchema.parse(await get(`/notes/${id}`));
}
