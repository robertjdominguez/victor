import { describe, expect, test } from "bun:test";
import { renderTemplateName, specToVars } from "./render";
import { tasksSpec } from "./spec.fixture";

describe("renderTemplate", () => {
  test("renders schema.ts against the tasks spec", () => {
    const out = renderTemplateName("schema.ts", specToVars(tasksSpec));
    expect(out).toContain("export const TaskSchema = z.object({");
    expect(out).toContain("id: z.uuid(),");
    expect(out).toContain("title: z.string().trim().min(1),");
    expect(out).toContain("done: z.boolean(),");
    expect(out).toContain(
      "createdAt: z.iso.datetime(),\n  updatedAt: z.iso.datetime(),",
    );
    expect(out).toContain("export type Task = z.infer<typeof TaskSchema>;");
    expect(out).toContain("CreateTaskSchema");
    expect(out).toContain("UpdateTaskSchema");
  });

  test("renders storage-port.ts against the tasks spec", () => {
    const out = renderTemplateName("storage-port", specToVars(tasksSpec));
    expect(out).toContain("export interface TaskStorage {");
    expect(out).toContain("save(task: Task): Promise<void>;");
    expect(out).toContain("list(): Promise<Task[]>;");
  });

  test("renders service.ts against the tasks spec", () => {
    const out = renderTemplateName("service", specToVars(tasksSpec));
    expect(out).toContain("export interface TasksService {");
    expect(out).toContain("createTasksService");
    expect(out).toContain(
      'if (!(input.title ?? "").trim()) throw fail("VALIDATION_FAILED", "title must be non-empty after trim");',
    );
  });

  test("renders index.ts against the tasks spec", () => {
    const out = renderTemplateName("index", specToVars(tasksSpec));
    expect(out).toContain('export * from "./schema.ts";');
    expect(out).toContain('export * from "./service.ts";');
    expect(out).toContain('export * from "./error.ts";');
  });

  test("renders error.ts against the tasks spec", () => {
    const out = renderTemplateName("error", specToVars(tasksSpec));
    expect(out).toContain(
      'export type TasksErrorCode = "NOT_FOUND" | "VALIDATION_FAILED";',
    );
    expect(out).toContain("class TasksError extends Error {");
    expect(out).toContain('this.name = "TasksError";');
  });

  test("renders storage-memory.ts against the tasks spec", () => {
    const out = renderTemplateName("storage-memory", specToVars(tasksSpec));
    expect(out).toContain(
      "export class MemoryTaskStorage implements TaskStorage {",
    );
    expect(out).toContain("async save(task: Task): Promise<void> {");
  });

  test("renders entity.ts against the tasks spec", () => {
    const out = renderTemplateName("entity", specToVars(tasksSpec));
    expect(out).toContain("export { createTask };");
    expect(out).toContain("export type { Task };");
  });
});
