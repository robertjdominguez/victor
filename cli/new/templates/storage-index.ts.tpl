import type { Create{{entity}}Service } from "./service.ts";

/**
 * The `storage/` layer's public surface for this domain: the memory
 * adapter. This is the file the composition root's wire-in patch
 * reaches for — `storage/index.ts` gets a single
 * `export * from "@victor/{{name}}/storage-memory"` line.
 *
 * The domain's own port lives in `@victor/{{name}}` (see
 * `storage-port.ts.tpl`); this file only publishes the adapter that
 * implements it.
 */
export { Memory{{entity}}Storage } from "./memory.ts";
