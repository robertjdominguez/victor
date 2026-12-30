import { describe, expect, test } from "bun:test";
import { format } from "prettier";
import { emit } from "./emit";
import { renderTemplate, specToVars } from "./render";
import { tasksSpec, timeEntriesSpec } from "./spec.fixture";
import { parseDomainSpec } from "./spec";

const readOnly = parseDomainSpec({
  ...tasksSpec,
  operations: tasksSpec.operations.filter((o) =>
    ["get", "list"].includes(o.name),
  ),
});

describe("render", () => {
  // Prettier parses what it formats, so a syntax error in any template,
  // for any combination of operations, fails here.
  for (const [what, spec] of Object.entries({
    tasksSpec,
    timeEntriesSpec,
    readOnly,
  }))
    test(`every file of ${what} is well-formed`, async () => {
      for (const [path, text] of emit(spec)) {
        expect(text).not.toMatch(/\{\{[#/\w]/);
        await format(text, { filepath: path });
      }
    });

  test("an unknown slot is an error, not a blank", () => {
    const { Entity: _gone, ...vars } = specToVars(tasksSpec);
    expect(() => renderTemplate("schema.ts", vars)).toThrow("Entity");
  });

  test("an operation left out is left out everywhere", () => {
    for (const [path, text] of emit(readOnly))
      if (!path.endsWith("http-routes.ts") && !path.includes("test"))
        expect(text).not.toMatch(/service\.(create|update|delete)\(/);
  });
});
