import { describe, expect, test } from "bun:test";
import { tasksSpec, tasksSpecJson } from "./spec.fixture";
import { parseDomainSpec, RuleKindSchema } from "./spec";

describe("DomainSpec parse", () => {
  test("parses the tasks-domain fixture into a DomainSpec", () => {
    const spec = parseDomainSpec(tasksSpecJson);
    expect(spec.name).toBe("tasks");
    expect(spec.entity).toBe("Task");
    expect(spec.fields).toHaveLength(5);
    expect(spec.rules.map((r) => r.kind)).toEqual([
      "required-nonempty",
      "cross-field-order",
    ]);
    expect(spec.operations.map((o) => o.name)).toEqual([
      "create",
      "get",
      "list",
      "update",
      "delete",
    ]);
    expect(spec.errorCodes).toEqual(["NOT_FOUND", "VALIDATION_FAILED"]);
    expect(spec.store).toBe("memory");
  });

  test("rejects an unknown rule kind", () => {
    const bad = {
      ...tasksSpecJson,
      rules: [{ kind: "does-not-exist", fields: ["title"], message: "x" }],
    };
    expect(() => parseDomainSpec(bad)).toThrow();
  });

  test("rejects a spec with no fields", () => {
    const bad = { ...tasksSpecJson, fields: [] };
    expect(() => parseDomainSpec(bad)).toThrow();
  });

  test("rejects a spec with a missing name", () => {
    const { name: _name, ...rest } = tasksSpecJson;
    expect(() => parseDomainSpec(rest)).toThrow();
  });

  test("rejects an enum field without an enum list", () => {
    const bad = {
      ...tasksSpecJson,
      fields: [...tasksSpecJson.fields, { name: "status", type: "enum" }],
    };
    expect(() => parseDomainSpec(bad)).toThrow();
  });

  test("accepts an enum field with a non-empty enum list", () => {
    const good = {
      ...tasksSpecJson,
      fields: [
        ...tasksSpecJson.fields,
        { name: "status", type: "enum", enum: ["open", "closed"] },
      ],
    };
    const spec = parseDomainSpec(good);
    const status = spec.fields.find((f) => f.name === "status");
    expect(status?.type).toBe("enum");
    expect(status?.enum).toEqual(["open", "closed"]);
  });
});

describe("RuleKindSchema", () => {
  test("accepts every documented kind", () => {
    for (const kind of [
      "cross-field-order",
      "required-nonempty",
      "enum-membership",
      "partial-nonempty",
      "unique",
      "immutable",
    ]) {
      expect(RuleKindSchema.safeParse(kind).success).toBe(true);
    }
  });

  test("rejects a kind outside the closed set", () => {
    expect(RuleKindSchema.safeParse("anything").success).toBe(false);
  });
});
