import { describe, expect, test } from "bun:test";
import { wireInPatch } from "./patch";
import { tasksSpec } from "./spec.fixture";

describe("wireInPatch", () => {
  test("names the files the composition root must touch", () => {
    const out = wireInPatch(tasksSpec);
    expect(out).toContain("domains/tasks");
    expect(out).toContain("storage/index.ts");
    expect(out).toContain("server/services/index.ts");
    expect(out).toContain("server/mcp/task.ts");
    expect(out).toContain("server/index.ts");
    expect(out).toContain("createTasksService");
    expect(out).toContain("MemoryTaskStorage");
  });

  test("is a prose list, not a `git apply`-able diff", () => {
    const out = wireInPatch(tasksSpec);
    expect(out).not.toContain("diff --git");
    expect(out).not.toContain("+++");
    expect(out).toContain("Apply it in the order shown");
  });
});
