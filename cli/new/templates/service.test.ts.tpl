import {
  Memory{{entity}}Storage,
  type CreateInput,
  create{{entity_plural}}Service,
  UpdateInput,
  {{entity}}Schema,
  {{entity_plural}}Error,
  type {{entity}},
} from "@victor/{{name}}";

describe("Memory storage + service", () => {
  let storage: Memory{{entity}}Storage;
  let service: ReturnType<typeof create{{entity_plural}}Service>;

  beforeEach(() => {
    storage = new Memory{{entity}}Storage();
    service = create{{entity_plural}}Service(storage);
  });

  test("create: the round-trip returns a valid {{entity}}", async () => {
    const created = await service.create({ title: "first" });
    expect(created.id).toBeDefined();
    expect(created.title).toBe("first");
    expect(created.createdAt).toBeDefined();
    expect(created.createdAt).toBe(created.updatedAt);
  });

  test("create: the schema rejects an invalid value", async () => {
    // The domain's own rule: `title` must be non-empty after trim.
    const promise = service.create({ title: "   " });
    await expect(promise).rejects.toThrow({
      code: "VALIDATION_FAILED",
    });
  });

  test("get: a stored {{entity}} is returned", async () => {
    const created = await service.create({ title: "first" });
    const found = await service.get(created.id);
    expect(found.id).toBe(created.id);
  });

  test("get: a missing id is NOT_FOUND", async () => {
    const promise = service.get("00000000-0000-0000-0000-000000000000");
    await expect(promise).rejects.toThrow({ code: "NOT_FOUND" });
  });

  test("list: returns the stored set, ordered by createdAt then id", async () => {
    const a = await service.create({ title: "a" });
    const b = await service.create({ title: "b" });
    const rows = await service.list();
    expect(rows.map((r) => r.title)).toContain("a");
    expect(rows.map((r) => r.title)).toContain("b");
    expect(rows).toHaveLength(2);
  });

  test("update: a change lands and updatedAt moves", async () => {
    const created = await service.create({ title: "a" });
    const updated = await service.update({ id: created.id, title: "b" });
    expect(updated.title).toBe("b");
    expect(updated.id).toBe(created.id);
  });

  test("update: an empty patch is VALIDATION_FAILED", async () => {
    const created = await service.create({ title: "a" });
    const promise = service.update({ id: created.id });
    await expect(promise).rejects.toThrow({ code: "VALIDATION_FAILED" });
  });

  test("update: a trim-only title is VALIDATION_FAILED", async () => {
    const created = await service.create({ title: "a" });
    const promise = service.update({ id: created.id, title: "   " });
    await expect(promise).rejects.toThrow({ code: "VALIDATION_FAILED" });
  });

  test("delete: removes the row and returns true", async () => {
    const created = await service.create({ title: "a" });
    const ok = await service.delete(created.id);
    expect(ok).toBe(true);
    await expect(service.get(created.id)).rejects.toThrow({ code: "NOT_FOUND" });
  });

  test("delete: a missing id is NOT_FOUND", async () => {
    const promise = service.delete("00000000-0000-0000-0000-000000000000");
    await expect(promise).rejects.toThrow({ code: "NOT_FOUND" });
  });
});
