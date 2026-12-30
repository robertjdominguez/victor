import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import type { {{Entity}}, {{Entity}}Storage } from "@victor/{{name}}";
import { create{{Plural}}JsonStorage } from "./json/{{name}}.ts";
import { create{{Plural}}MemoryStorage } from "./memory/{{name}}.ts";
import { create{{Plural}}PostgresStorage } from "./postgres/{{name}}.ts";

const uuid = (n: number) =>
  `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, "0")}`;
const times = (n: number) => ({
  createdAt: `2026-01-01T00:00:0${n}.000Z`,
  updatedAt: `2026-01-01T00:00:0${n}.000Z`,
});
const full = (n: number): {{Entity}} => ({
  id: uuid(n),
  {{fullSample}}
  ...times(n),
});
const sparse = (n: number): {{Entity}} => ({
  id: uuid(n),
  {{requiredSample}}
  ...times(n),
});

/** One contract; every store keeps it. `make` returns an empty store. */
function contract(make: () => {{Entity}}Storage | Promise<{{Entity}}Storage>) {
  test("round-trips, with and without optional fields", async () => {
    const storage = await make();
    expect(await storage.list()).toEqual([]);
    for (const entity of [full(1), sparse(2)]) {
      await storage.save(entity);
      expect(await storage.get(entity.id)).toEqual(entity);
    }
  });

  test("saving an id again replaces it", async () => {
    const storage = await make();
    await storage.save(full(1));
    const next = { ...full(2), id: uuid(1) };
    await storage.save(next);
    expect(await storage.list()).toEqual([next]);
  });

  test("lists oldest first", async () => {
    const storage = await make();
    for (const n of [3, 1, 2]) await storage.save(full(n));
    expect(await storage.list()).toEqual([full(1), full(2), full(3)]);
  });

  test("deletes once; a missing id is null, then false", async () => {
    const storage = await make();
    await storage.save(full(1));
    expect(await storage.delete(uuid(1))).toBe(true);
    expect(await storage.get(uuid(1))).toBeNull();
    expect(await storage.delete(uuid(1))).toBe(false);
  });

  test("refuses what violates the contract", async () => {
    const storage = await make();
    const bad = { ...full(1), createdAt: "yesterday" };
    await expect(storage.save(bad)).rejects.toThrow();
  });
}

describe("{{name}} in memory", () => contract(create{{Plural}}MemoryStorage));

describe("{{name}} in json", () => {
  const root = mkdtempSync(join(tmpdir(), "victor-{{name}}-"));
  let n = 0;
  contract(() => create{{Plural}}JsonStorage(join(root, String(n++))));

  test("outlives the instance", async () => {
    const dir = join(root, "durable");
    await create{{Plural}}JsonStorage(dir).save(full(1));
    expect(await create{{Plural}}JsonStorage(dir).list()).toEqual([full(1)]);
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));
});

// `just db-test` turns this on. It works in a schema of its own, so the
// database's real "{{table}}" table is never touched.
const dsn = process.env.DB_URL;
describe.skipIf(!dsn)("{{name}} in postgres", () => {
  const scratch = `victor_test_{{table}}_${process.pid}`;
  const open: { close(): Promise<void> }[] = [];
  const admin = dsn ? postgres(dsn, { max: 1, onnotice: () => {} }) : undefined;

  contract(async () => {
    await admin!`DROP SCHEMA IF EXISTS ${admin!(scratch)} CASCADE`;
    await admin!`CREATE SCHEMA ${admin!(scratch)}`;
    const url = new URL(dsn!);
    url.searchParams.set("search_path", scratch);
    const storage = create{{Plural}}PostgresStorage(url.href);
    open.push(storage);
    return storage;
  });

  afterAll(async () => {
    if (!admin) return;
    await Promise.all(open.map((storage) => storage.close()));
    await admin`DROP SCHEMA IF EXISTS ${admin(scratch)} CASCADE`;
    await admin.end({ timeout: 5 });
  });
});
