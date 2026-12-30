import { z } from "zod";
import * as entities from "./entity.ts";
import { {{Plural}}Error } from "./error.ts";
import * as schema from "./schema.ts";
import type { {{Entity}} } from "./schema.ts";
import type { {{Entity}}Storage } from "./storage.ts";

export interface {{Plural}}ServiceOptions {
  storage: {{Entity}}Storage;
  /** the clock; default: the wall clock */
  clock?: () => Date;
  /** the id generator; default: crypto.randomUUID() */
  id?: () => string;
}

export interface {{Plural}}Service {
  get(id: string): Promise<{{Entity}}>;
  list(): Promise<{{Entity}}[]>;
{{#if create}}
  create(input: schema.CreateInput): Promise<{{Entity}}>;
{{/if}}
{{#if update}}
  update(id: string, changes: schema.UpdateInput): Promise<{{Entity}}>;
{{/if}}
{{#if delete}}
  delete(id: string): Promise<void>;
{{/if}}
}

function invalid(message: string, path: string[] = []): {{Plural}}Error {
  return new {{Plural}}Error("VALIDATION_FAILED", message, [
    { path, code: "custom", message },
  ]);
}

/** Parse, with a failure spoken in the domain's error contract. */
function check<T>(contract: z.ZodType<T>, value: unknown): T {
  const parsed = contract.safeParse(value);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.map((issue) => ({
    path: issue.path.map(String),
    code: issue.code ?? "custom",
    message: issue.message,
  }));
  throw new {{Plural}}Error(
    "VALIDATION_FAILED",
    `invalid {{noun}}: ${issues[0]?.message}`,
    issues,
  );
}

export function create{{Plural}}Service(
  options: {{Plural}}ServiceOptions,
): {{Plural}}Service {
  const { storage } = options;
  const clock = options.clock ?? (() => new Date());
  const makeId = options.id ?? (() => crypto.randomUUID());

  const notFound = (id: string) =>
    new {{Plural}}Error("NOT_FOUND", `{{noun}} ${id} not found`);

  // An id that is not a uuid names nothing, and never reaches a store.
  const isId = (id: unknown) => z.uuid().safeParse(id).success;

  const load = async (id: string): Promise<{{Entity}}> => {
    const found = isId(id) ? await storage.get(id) : null;
    if (!found) throw notFound(id);
    return found;
  };

  /** The rules no single field can express, then the write. */
  const save = async (entity: {{Entity}}): Promise<{{Entity}}> => {
    {{entityRules}}
    {{uniqueRules}}
    await storage.save(entity);
    return entity;
  };

  return {
    get: load,

    list: () => storage.list(),
{{#if create}}

    async create(input) {
      const valid = check(schema.Create{{Entity}}Schema, input);
      return save(entities.create{{Entity}}(valid, { id: makeId(), at: clock() }));
    },
{{/if}}
{{#if update}}

    async update(id, changes) {
      const current = await load(id);
      {{immutableRules}}
      const applied = Object.fromEntries(
        Object.entries(check(schema.Update{{Entity}}Schema, changes)).filter(
          ([, value]) => value !== undefined,
        ),
      );
      if (Object.keys(applied).length === 0) throw invalid({{partialMessage}});
      return save(
        check(schema.{{Entity}}Schema, {
          ...current,
          ...applied,
          updatedAt: clock().toISOString(),
        }),
      );
    },
{{/if}}
{{#if delete}}

    async delete(id) {
      if (!isId(id) || !(await storage.delete(id))) throw notFound(id);
    },
{{/if}}
  };
}
