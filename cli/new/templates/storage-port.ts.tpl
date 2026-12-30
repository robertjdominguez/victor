import { type {{entity}} } from "./schema.ts";

/**
 * The seam: persistence of {{entity_plural}}. The domain owns the port;
 * the implementations live in the `storage/` layer and are wired in at
 * the composition root (the server). memory is for tests and embedded
 * use; JSON-on-disk for files. Interchangeable without touching any
 * caller, because nothing upstream names a file: it names this
 * interface.
 *
 * Async on purpose: a future database must be a file swap, not a
 * signature rewrite.
 *
 * Storage is dumb and honest: no domain rules live here. The contract
 * ({{entity}}Schema) is enforced on the way in _and_ on the way out.
 */
export interface {{entity}}Storage {
  save({{entity_snake}}: {{entity}}): Promise<void>;
  get(id: string): Promise<{{entity}} | null>;
  list(): Promise<{{entity}}[]>;
  delete(id: string): Promise<boolean>;
}
