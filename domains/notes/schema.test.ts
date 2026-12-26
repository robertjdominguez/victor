import { describe, expect, test } from "bun:test";
import { NoteSchema } from "./schema.ts";

// A fully well-formed note: every field, real shapes. The body is
// free-form markdown — a convention illustrated here, not enforced by
// the schema (see "accepts a markdown body" below).
const validNote = {
  id: "3f0e8c1e-9a1b-4c5d-8e7f-0a1b2c3d4e5f",
  title: "First note",
  body: "Body of the first note.\n\n- a **list** with *emphasis*",
  createdAt: "2026-12-26T12:00:00.000Z",
  updatedAt: "2026-12-26T12:30:00.000Z",
};

describe("NoteSchema", () => {
  test("accepts a well-formed note", () => {
    const result = NoteSchema.safeParse(validNote);
    expect(result.success).toBe(true);
  });

  test("accepts a markdown body — content is opaque to the domain", () => {
    const markdown = [
      "## Plan",
      "",
      "- ship the notes domain",
      "- *later:* journal",
      "",
      "> The contract is the point.",
    ].join("\n");
    const result = NoteSchema.safeParse({ ...validNote, body: markdown });
    expect(result.success).toBe(true);
  });

  test("rejects a note without a title", () => {
    const missing = { ...validNote };
    delete missing.title;
    expect(NoteSchema.safeParse(missing).success).toBe(false);
  });

  test("rejects an empty title", () => {
    expect(NoteSchema.safeParse({ ...validNote, title: "" }).success).toBe(
      false,
    );
  });

  test("rejects a malformed id", () => {
    expect(
      NoteSchema.safeParse({ ...validNote, id: "not-a-uuid" }).success,
    ).toBe(false);
  });

  test("rejects a createdAt that is not a real timestamp", () => {
    const prose = NoteSchema.safeParse({
      ...validNote,
      createdAt: "yesterday",
    });
    const number = NoteSchema.safeParse({
      ...validNote,
      createdAt: 1735123200000,
    });
    expect(prose.success).toBe(false);
    expect(number.success).toBe(false);
  });

  // Note: the cross-field rule "updatedAt never before createdAt" is a
  // domain rule, so it is asserted against the service (service.test.ts),
  // not the schema — that is where it carries the domain's error contract.
});
