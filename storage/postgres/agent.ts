import postgres from "postgres";
import { AgentRunSchema, type AgentStorage } from "@victor/agent";

/**
 * Postgres: one `agent_runs` table in a database of the caller's
 * choosing, reached by connection URL — no hidden default. The run
 * is one row: `run_id` as the primary key, the whole run as `jsonb`.
 * That mirrors the JSON adapter's one-file-per-run, but the home is a
 * table instead of a directory, and the row is the run itself (parsed
 * back to the contract on the way out) rather than a loose file.
 *
 * Like the notes adapter beside it, it makes its own home: the table
 * is created if it is missing, once, before the first use. A failure
 * is reported through the awaiting operation and retriable: a
 * database still starting is a normal moment.
 */
export interface PostgresAgentStorage extends AgentStorage {
  /** the port has no lifecycle — this choice collects it */
  close(): Promise<void>;
}

export function createAgentPostgresStorage(dsn: string): PostgresAgentStorage {
  const sql = postgres(dsn, { onnotice: false });
  let closed = false;

  let home: Promise<void> | undefined;
  const makeHome = (): Promise<void> => {
    if (home === undefined) {
      const attempt = (async () => {
        await sql`
          CREATE TABLE IF NOT EXISTS agent_runs (
            run_id text PRIMARY KEY,
            run    jsonb NOT NULL
          )
        `;
        await sql`
          CREATE INDEX IF NOT EXISTS agent_runs_started
          ON agent_runs ((run->>'startedAt'))
        `;
      })();
      home = attempt;
      attempt.catch(() => {
        if (home === attempt) home = undefined;
      });
    }
    return home;
  };

  const validRun = (r: unknown) => AgentRunSchema.parse(r);

  return {
    async append(runId, run) {
      const valid = validRun(run);
      await makeHome();
      await sql`
        INSERT INTO agent_runs (run_id, run)
        VALUES (${runId}, ${valid}::jsonb)
        ON CONFLICT (run_id) DO UPDATE SET run = EXCLUDED.run
      `;
    },
    async get(runId) {
      await makeHome();
      const rows = await sql`
        SELECT run FROM agent_runs WHERE run_id = ${runId}
      `;
      return rows[0] ? validRun(rows[0].run as unknown) : null;
    },
    async list() {
      await makeHome();
      const rows = await sql`
        SELECT run_id, run FROM agent_runs
        ORDER BY (run->>'startedAt') ASC, run_id ASC
      `;
      return rows.map((row) => ({
        runId: row.run_id as string,
        run: validRun(row.run as unknown),
      }));
    },
    async prune(keep) {
      await makeHome();
      // Keep the newest `keep` runs (by startedAt), delete the rest.
      // `startedAt` is a required, ISO-string field on every run the
      // contract admits, so ordering on it is total within the table.
      await sql`
        DELETE FROM agent_runs
        WHERE
          run_id NOT IN (
            SELECT run_id FROM agent_runs
            ORDER BY (run->>'startedAt') DESC
            LIMIT ${Math.max(0, Math.trunc(keep))}
          )
      `;
    },
    close: async () => {
      if (closed) return;
      closed = true;
      await sql.end({ timeout: 5 });
    },
  };
}
