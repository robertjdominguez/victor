import { type {{entity}} } from "./schema.ts";
import type { {{entity}}Storage } from "./storage.ts";

/**
 * The memory adapter: the default, the one for tests and embedded
 * use. It implements the domain's port — nothing more — so it can be
 * swapped for a JSON-on-disk or database adapter without touching the
 * service.
 *
 * The rows are held in a `Map` in memory, ordered by createdAt then id.
 */
export class Memory{{entity}}Storage implements {{entity}}Storage {
  private rows = new Map<string, {{entity}}>();

  async save({{entity_snake}}: {{entity}}): Promise<void> {
    this.rows.set({{entity_snake}}.id, {{entity_snake}});
  }

  async get(id: string): Promise<{{entity}} | null> {
    return this.rows.get(id) ?? null;
  }

  async list(): Promise<{{entity}}[]> {
    const rows = [...this.rows.values()];
    rows.sort((a, b) =>
      a.createdAt !== b.createdAt
        ? a.createdAt < b.createdAt
          ? -1
          : 1
        : a.id.localeCompare(b.id),
    );
    return rows;
  }

  async delete(id: string): Promise<boolean> {
    return this.rows.delete(id);
  }
}
