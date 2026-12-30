import type { {{Entity}} } from "./schema.ts";

/**
 * The seam: persistence of {{noun}} records. The domain owns the port; the
 * adapters live in storage/ and are chosen in server/services/{{name}}.ts.
 */
export interface {{Entity}}Storage {
  /** upsert by id */
  save(entity: {{Entity}}): Promise<void>;
  get(id: string): Promise<{{Entity}} | null>;
  /** oldest first */
  list(): Promise<{{Entity}}[]>;
  /** whether there was one to delete */
  delete(id: string): Promise<boolean>;
}
