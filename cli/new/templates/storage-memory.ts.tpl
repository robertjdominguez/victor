import {
  compare{{Plural}},
  {{Entity}}Schema,
  type {{Entity}},
  type {{Entity}}Storage,
} from "@victor/{{name}}";

/** In memory: for tests and embedding. Gone when the process is. */
export function create{{Plural}}MemoryStorage(): {{Entity}}Storage {
  const rows = new Map<string, {{Entity}}>();
  return {
    async save(entity) {
      const valid = {{Entity}}Schema.parse(entity);
      rows.set(valid.id, valid);
    },
    get: async (id) => structuredClone(rows.get(id) ?? null),
    list: async () => structuredClone([...rows.values()].sort(compare{{Plural}})),
    delete: async (id) => rows.delete(id),
  };
}
