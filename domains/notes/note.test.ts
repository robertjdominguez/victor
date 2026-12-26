import { describe, expect, test } from "bun:test";
import { createNote } from "./note.ts";
import { NoteSchema } from "./schema.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe("createNote", () => {
  test("returns a note that satisfies the domain contract", () => {
    const note = createNote("First note", "Body.");
    expect(NoteSchema.safeParse(note).success).toBe(true);
  });

  test("assigns a uuid id by default and honors an injected one", () => {
    expect(createNote("T", "B").id).toMatch(UUID);
    const fixed = createNote("T", "B", {
      id: "3f0e8c1e-9a1b-4c5d-8e7f-0a1b2c3d4e5f",
    });
    expect(fixed.id).toBe("3f0e8c1e-9a1b-4c5d-8e7f-0a1b2c3d4e5f");
  });

  test("stamps both timestamps with the injected clock", () => {
    const note = createNote("T", "B", {
      at: new Date("2026-12-26T12:00:00.000Z"),
    });
    expect(note.createdAt).toBe("2026-12-26T12:00:00.000Z");
    expect(note.updatedAt).toBe("2026-12-26T12:00:00.000Z");
  });

  test("uses the system clock when none is injected", () => {
    const window = 5_000;
    const note = createNote("T", "B");
    const t = Date.parse(note.createdAt);
    expect(t).toBeGreaterThanOrEqual(Date.now() - window);
    expect(t).toBeLessThanOrEqual(Date.now() + window);
  });

  test("a newborn note has updatedAt not before createdAt", () => {
    const note = createNote("T", "B", {
      at: new Date("2026-12-26T09:00:00.000Z"),
    });
    expect(note.updatedAt >= note.createdAt).toBe(true);
  });

  test("rejects an empty title — the contract does not bend", () => {
    expect(() => createNote("", "B")).toThrow();
  });
});
