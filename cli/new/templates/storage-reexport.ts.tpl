import type {
  CreateInput,
  UpdateInput,
  {{entity}},
  {{entity}}Storage,
} from "./schema.ts";
import {
  Memory{{entity}}Storage,
} from "./memory.ts"; // the memory adapter, local to this domain

export type { {{entity}}, {{entity}}Storage };
export { Memory{{entity}}Storage };
