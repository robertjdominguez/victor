import postgres from "postgres";
import { Note, NoteSchema, NoteStorage } from "@victor/notes";

/**
 * Postgres: one `notes` table in a database of the caller's choosing,
 * reached by connection URL — no hidden default. The first database
 * choice, not a commitment: the interface is the commitment; this
 * file is one value of it.
 *
 * The table is the contract with a spine added: id as the primary
 * key, the two pieces of text, the two instants as timestamptz. The
 * contract admits only UTC ISO datetimes — the schema rejects every
 * other shape — so a returned instant formatted as ISO is the string
 * that went in, and the round-trip is exact by construction.
 *
 * Like the JSON adapter, it makes its own home: the table is created
 * if it is missing, once, before the first use.
 */
export interface PostgresNoteStorage extends NoteStorage {
  /**
   * The port has no lifecycle — that is this choice's to offer and
   * its to collect. Callers whose process outlives the store (tests
   * above all) close what they open.
   */
  close(): Promise<void>;
}

export function createNotesPostgresStorage(dsn: string): PostgresNoteStorage {
  // The DDL below is the adapter's own making, so its NOTICE chatter is
  // the adapter's business to keep out of the caller's console. Errors
  // still throw; only the chatter is swallowed.
  const sql = postgres(dsn, { onnotice: false });
  let closed = false;

  // Making the home: the table first, then the index — the index names
  // the table the other statement just declared, so the order is part
  // of the DDL's meaning.
  //
  // A failure is reported through the awaiting operation (a 500 for
  // that request, never a dead process), and it is retriable: a
  // database still starting is a normal moment, so the next operation
  // gets a fresh attempt.
  let home: Promise<void> | undefined;
  const makeHome = (): Promise<void> => {
    if (home === undefined) {
      const attempt = (async () => {
        await sql`
          CREATE TABLE IF NOT EXISTS notes (
            id uuid PRIMARY KEY,
            title text NOT NULL,
            body text NOT NULL,
            created_at timestamptz NOT NULL,
            updated_at timestamptz NOT NULL
          )
        `;
        await sql`
          CREATE INDEX IF NOT EXISTS notes_created_id
          ON notes (created_at, id)
        `;
      })();
      home = attempt;
      attempt.catch(() => {
        if (home === attempt) home = undefined; // failed: the next operation retries
      });
    }
    return home;
  };

  const fromRow = (row: Record<string, unknown>): Note =>
    NoteSchema.parse({
      id: row.id,
      title: row.title,
      body: row.body,
      createdAt: new Date(row.created_at as string).toISOString(),
      updatedAt: new Date(row.updated_at as string).toISOString(),
    });

  // A LIKE clause is a pattern, not a string: %, _, and the escape
  // character itself are its verbs. A search for the literal text
  // "50% off" would otherwise match "50x off". We escape the query's
  // pattern characters and declare the escape (default \), so the
  // fragment is matched as text, not as logic.
  const likePattern = (q: string) =>
    q.replace(/[\\%_]/g, (c) => "\\" + c);

  return {
    async save(note) {
      const valid = NoteSchema.parse(note);
      await makeHome();
      await sql`
        INSERT INTO notes (id, title, body, created_at, updated_at)
        VALUES (
          ${valid.id},
          ${valid.title},
          ${valid.body},
          ${new Date(valid.createdAt)},
          ${new Date(valid.updatedAt)}
        )
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          body = EXCLUDED.body,
          created_at = EXCLUDED.created_at,
          updated_at = EXCLUDED.updated_at
      `;
    },
    async get(id) {
      await makeHome();
      const rows = await sql`
        SELECT * FROM notes WHERE id = ${id}
      `;
      return rows[0] ? fromRow(rows[0]) : null;
    },
    async list() {
      await makeHome();
      const rows = await sql`
        SELECT * FROM notes ORDER BY created_at ASC, id ASC
      `;
      return rows.map(fromRow);
    },
    async search(query) {
      const q = query.trim();
      if (q === "") return [];
      await makeHome();
      const pattern = `%${likePattern(q)}%`;
      const rows = await sql`
        SELECT * FROM notes
        WHERE title ILIKE ${pattern} ESCAPE '\\'
           OR body  ILIKE ${pattern} ESCAPE '\\'
        ORDER BY created_at ASC, id ASC
      `;
      return rows.map(fromRow);
    },
    async delete(id) {
      await makeHome();
      const rows = await sql`
        DELETE FROM notes WHERE id = ${id} RETURNING id
      `;
      return rows.length > 0;
    },
    close: async () => {
      if (closed) return;
      closed = true;
      await sql.end({ timeout: 5 });
    },
  };
}
