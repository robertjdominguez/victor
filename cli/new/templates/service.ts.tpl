import { randomUUID } from "node:crypto";
import {
  Create{{entity}}Schema,
  type CreateInput,
  Update{{entity}}Schema,
  type UpdateInput,
  {{entity}}Schema,
  type {{entity}},
} from "./schema.ts";
import { {{entity}}Storage } from "./storage.ts";

export type {{entity_plural}}ErrorCode = {{errorCodesBlock}};

export class {{entity_plural}}Error extends Error {
  readonly code: {{entity_plural}}ErrorCode;
  readonly issues: ReadonlyArray<{
    path: string[];
    code: string;
    message: string;
  }>;

  constructor(code, message, issues = []) {
    super(message);
    this.name = "{{entity_plural}}Error";
    this.code = code;
    this.issues = issues;
  }

  toJSON() {
    return {
      error: {
        name: this.name,
        code: this.code,
        message: this.message,
        issues: this.issues,
      },
    };
  }
}

export interface {{entity_plural}}Service {
  create(input: CreateInput): Promise<{{entity}}>;
  get(id: string): Promise<{{entity}}>;
  list(): Promise<{{entity}}[]>;
  update(input: UpdateInput): Promise<{{entity}}>;
  delete(id: string): Promise<boolean>;
}

export function create{{entity_plural}}Service(
  storage: {{entity}}Storage,
  now: () => string = () => new Date().toISOString(),
): {{entity_plural}}Service {
  const clock = now;

  function fail(
    code: {{entity_plural}}ErrorCode,
    message: string,
    issues: {{entity_plural}}Error["issues"] = [],
  ): {{entity_plural}}Error {
    return new {{entity_plural}}Error(code, message, issues);
  }

  return {
    async create(input) {
      const createdAt = clock();
      const base = { ...input, id: randomUUID(), createdAt, updatedAt: createdAt };
      const parsed = {{entity}}Schema.safeParse(base);
      if (!parsed.success) {
        throw fail(
          "VALIDATION_FAILED",
          parsed.error.issues[0]?.message ?? "invalid {{entity_snake}}",
          parsed.error.issues.map((i) => ({
            path: i.path,
            code: i.code,
            message: i.message,
          })),
        );
      }
      const created = parsed.data;
      await storage.save(created);
      return created;
    },
    async get(id) {
      const found = await storage.get(id);
      if (!found) throw fail("NOT_FOUND", `{{entity_snake}} ${id} not found`);
      return {{entity}}Schema.parse(found);
    },
    async list() {
      const rows = await storage.list();
      return rows.map((r) => {{entity}}Schema.parse(r));
    },
    async update(input) {
      const id = input.id;
      const found = await storage.get(id);
      if (!found) throw fail("NOT_FOUND", `{{entity_snake}} ${id} not found`);
      if (input.title !== undefined)
        {{requiredNonemptyService}}
      const { id: _id, ...patch } = input;
      const merged = { ...found, ...patch, updatedAt: clock() };
      const parsed = {{entity}}Schema.safeParse(merged);
      if (!parsed.success) {
        throw fail(
          "VALIDATION_FAILED",
          parsed.error.issues[0]?.message ?? "invalid {{entity_snake}}",
          parsed.error.issues.map((i) => ({
            path: i.path,
            code: i.code,
            message: i.message,
          })),
        );
      }
      const updated = parsed.data;
      await storage.save(updated);
      return updated;
    },
    async delete(id) {
      const deleted = await storage.delete(id);
      if (!deleted) throw fail("NOT_FOUND", `{{entity_snake}} ${id} not found`);
      return true;
    },
  };
}
