import postgres from "postgres";
import {
  {{Entity}}Schema,
  type {{Entity}},
  type {{Entity}}Storage,
} from "@victor/{{name}}";

export interface Postgres{{Entity}}Storage extends {{Entity}}Storage {
  /** for callers that outlive the store, tests above all */
  close(): Promise<void>;
}

/**
 * Postgres: one `{{table}}` table, created on first use. It is created
 * once: after changing the schema, migrate the table yourself.
 */
export function create{{Plural}}PostgresStorage(
  dsn: string,
): Postgres{{Entity}}Storage {
  const sql = postgres(dsn, { onnotice: () => {} });

  // A failed attempt is forgotten, so the next operation retries: a
  // database still starting is a normal moment.
  let home: Promise<unknown> | undefined;
  const ready = () =>
    (home ??= sql`
      CREATE TABLE IF NOT EXISTS "{{table}}" (
        {{columnDefs}}
      )
    `.catch((err) => {
      home = undefined;
      throw err;
    }));

  const fromRow = (row: Record<string, unknown>): {{Entity}} =>
    {{Entity}}Schema.parse({
      {{fromRow}}
    });

  return {
    async save(entity) {
      const valid = {{Entity}}Schema.parse(entity);
      await ready();
      await sql`
        INSERT INTO "{{table}}" ({{columns}})
        VALUES (
          {{columnValues}}
        )
        ON CONFLICT ("id") DO UPDATE SET
          {{columnUpdates}}
      `;
    },
    async get(id) {
      await ready();
      const rows = await sql`SELECT * FROM "{{table}}" WHERE "id" = ${id}`;
      return rows[0] ? fromRow(rows[0]) : null;
    },
    async list() {
      await ready();
      const rows = await sql`
        SELECT * FROM "{{table}}" ORDER BY "created_at", "id"
      `;
      return rows.map(fromRow);
    },
    async delete(id) {
      await ready();
      const rows = await sql`
        DELETE FROM "{{table}}" WHERE "id" = ${id} RETURNING "id"
      `;
      return rows.length > 0;
    },
    close: () => sql.end({ timeout: 5 }),
  };
}
