import { describe, expect, test } from "bun:test";
import { {{Entity}}Schema, type {{Entity}} } from "./schema.ts";
import { create{{Plural}}Service } from "./service.ts";

const NOWHERE = "00000000-0000-4000-8000-ffffffffffff";

/** A fake port: the domain's tests need nothing from storage/. */
function setup() {
  const rows = new Map<string, {{Entity}}>();
  let now = Date.parse("2026-01-01T00:00:00.000Z");
  const service = create{{Plural}}Service({
    clock: () => new Date((now += 1000)),
    storage: {
      save: async (entity) => void rows.set(entity.id, entity),
      get: async (id) => rows.get(id) ?? null,
      list: async () => [...rows.values()],
      delete: async (id) => rows.delete(id),
    },
  });
  return { rows, service };
}
{{#if create}}

const input = (n: number) => ({
  {{createSample}}
});
{{/if}}
{{#if update}}

const changes = (n: number) => ({
  {{updateSample}}
});
{{/if}}

describe("{{name}} service", () => {
  test("starts empty, and an unknown id is NOT_FOUND", async () => {
    const { service } = setup();
    expect(await service.list()).toEqual([]);
    for (const id of [NOWHERE, "../not-an-id"])
      await expect(service.get(id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
{{#if create}}

  test("create returns a valid, stored {{noun}}", async () => {
    const { service } = setup();
    const made = await service.create(input(1));
    expect({{Entity}}Schema.parse(made)).toEqual(made);
    expect(made).toMatchObject(input(1));
    expect(await service.get(made.id)).toEqual(made);
    await service.create(input(2));
    expect(await service.list()).toHaveLength(2);
  });

  test("create refuses a field a caller may not set", async () => {
    const { rows, service } = setup();
    const sneaky = { ...input(1), id: NOWHERE };
    await expect(service.create(sneaky)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    expect(rows.size).toBe(0);
  });
{{/if}}
{{#if testUpdate}}

  test("update changes the {{noun}} and moves updatedAt", async () => {
    const { service } = setup();
    const made = await service.create(input(1));
    const updated = await service.update(made.id, changes(2));
    expect(updated).toMatchObject({ ...changes(2), id: made.id });
    expect(updated.createdAt).toBe(made.createdAt);
    expect(updated.updatedAt > made.updatedAt).toBe(true);
    expect(await service.get(made.id)).toEqual(updated);
  });

  test("an update that changes nothing is refused", async () => {
    const { service } = setup();
    const made = await service.create(input(1));
    await expect(service.update(made.id, {})).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });
{{/if}}
{{#if testDelete}}

  test("delete removes it; deleting again is NOT_FOUND", async () => {
    const { service } = setup();
    const made = await service.create(input(1));
    await service.delete(made.id);
    await expect(service.delete(made.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
{{/if}}
{{ruleTests}}
});
