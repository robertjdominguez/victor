import { afterAll, describe, expect, test } from "bun:test";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { plan, write } from "./apply";
import { tasksSpec, timeEntriesSpec } from "./spec.fixture";

const repo = join(import.meta.dir, "../..");
const roots: string[] = [];

/** The real files a domain is wired into, copied: if one drifts away from
 *  what `apply` looks for, this suite says so before a user does. */
function tree(): string {
  const root = mkdtempSync(join(tmpdir(), "victor-new-"));
  roots.push(root);
  for (const path of [
    "storage/package.json",
    "server/package.json",
    "storage/domains.ts",
    "server/domains.ts",
    "web/src/domains.ts",
  ])
    cpSync(join(repo, path), join(root, path), { recursive: true });
  return root;
}

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

const text = (root: string, path: string) =>
  readFileSync(join(root, path), "utf8");

describe("apply", () => {
  test("wires two domains, and a second run changes nothing", async () => {
    const root = tree();
    for (const spec of [tasksSpec, timeEntriesSpec])
      await write(await plan(spec, root), root);

    const server = text(root, "server/domains.ts");
    // The registry copied here may already hold an installation's domains.
    for (const name of ["tasks", "timeEntries"])
      expect(server.match(new RegExp(`[[\\s]${name}[,\\]]`, "g"))).toHaveLength(
        1,
      );
    expect(text(root, "web/src/domains.ts")).toContain(
      '{ title: "Time entries", href: "/time-entries" }',
    );

    const again = await plan(tasksSpec, root);
    expect(again.created.size + again.edited.size).toBe(0);
  });

  test("a lost anchor refuses the whole plan", async () => {
    const root = tree();
    writeFileSync(join(root, "server/domains.ts"), "// rewritten\n");
    await expect(plan(tasksSpec, root)).rejects.toThrow("server/domains.ts");
    expect(existsSync(join(root, "domains/tasks"))).toBe(false);
  });

  test("an existing file is never overwritten", async () => {
    const root = tree();
    const path = "storage/json/tasks.ts";
    await write(
      { created: new Map([[path, "mine\n"]]), edited: new Map() },
      root,
    );
    await expect(plan(tasksSpec, root)).rejects.toThrow(path);
    expect(text(root, path)).toBe("mine\n");
  });
});
