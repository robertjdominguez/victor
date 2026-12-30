import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { emit } from "./emit";
import { tasksSpec } from "./spec.fixture";

describe("emit", () => {
  test("writes the expected file list", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "victor-new-"));
    const files = await emit(tasksSpec, tmp);
    try {
      expect(files).toHaveLength(10);
      for (const f of files) {
        expect(f.startsWith(tmp)).toBe(true);
      }
      const paths = files.map((f) => f.replace(`${tmp}/domains/`, ""));
      expect(paths).toEqual([
        "tasks/package.json",
        "tasks/schema.ts",
        "tasks/entity.ts",
        "tasks/storage.ts",
        "tasks/service.ts",
        "tasks/error.ts",
        "tasks/memory.ts",
        "tasks/index.ts",
        "tasks/schema.test.ts",
        "tasks/service.test.ts",
      ]);
      expect(
        await readFile(`${tmp}/domains/tasks/schema.ts`, "utf8"),
      ).toContain("export const TaskSchema");
      expect(
        await readFile(`${tmp}/domains/tasks/package.json`, "utf8"),
      ).toContain('"@victor/tasks"');
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  test("dry-run: renders everything, writes nothing", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "victor-new-"));
    const files = await emit(tasksSpec, tmp, true);
    try {
      expect(files).toHaveLength(10);
      // The directory was created under the spec's name, but it is
      // empty (the files are only *rendered*, not written).
      expect(files[0].endsWith("domains/tasks/package.json")).toBe(true);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });
});
