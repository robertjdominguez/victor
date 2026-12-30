import { {{entity}}Schema, Create{{entity}}Schema, Update{{entity}}Schema } from "@victor/{{name}}";

describe("{{entity}}Schema", () => {
  test("accepts a valid {{entity}}", () => {
    const parsed = {{entity}}Schema.parse({
      id: "00000000-0000-0000-0000-000000000000",
      title: "a",
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z",
    });
    expect(parsed.id).toBe("00000000-0000-0000-0000-000000000000");
  });

  test("rejects a missing title", () => {
    expect(() =>
      {{entity}}Schema.parse({
        id: "00000000-0000-0000-0000-000000000000",
        createdAt: "2025-01-01T00:00:00.000Z",
        updatedAt: "2025-01-01T00:00:00.000Z",
      }),
    ).toThrow();
  });

  test("rejects a blank title — a title is its content", () => {
    expect(() =>
      {{entity}}Schema.parse({
        id: "00000000-0000-0000-0000-000000000000",
        title: "   ",
        createdAt: "2025-01-01T00:00:00.000Z",
        updatedAt: "2025-01-01T00:00:00.000Z",
      }),
    ).toThrow();
  });
});

describe("Create{{entity}}Schema", () => {
  test("accepts a title alone", () => {
    expect(Create{{entity}}Schema.parse({ title: "a" }).title).toBe("a");
  });

  test("rejects a blank title", () => {
    expect(() => Create{{entity}}Schema.parse({ title: "   " })).toThrow();
  });
});

describe("Update{{entity}}Schema", () => {
  test("accepts a partial update", () => {
    const parsed = Update{{entity}}Schema.parse({ title: "b" });
    expect(parsed.title).toBe("b");
  });

  test("accepts an empty object — refusing it is the service's job", () => {
    Update{{entity}}Schema.parse({});
  });
});
