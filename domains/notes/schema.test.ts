import { describe, expect, test } from "bun:test";
import { CreateNoteSchema, NoteSchema, UpdateNoteSchema } from "./schema.ts";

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

describe("CreateNoteSchema", () => {
  test("accepts a title alone — body is optional", () => {
    expect(CreateNoteSchema.safeParse({ title: "Fresh" }).success).toBe(true);
  });

  test("accepts a title and a body", () => {
    const result = CreateNoteSchema.safeParse({
      title: "Fresh",
      body: "some text",
    });
    expect(result.success).toBe(true);
  });

  test("rejects a missing title", () => {
    expect(CreateNoteSchema.safeParse({ body: "no title" }).success).toBe(
      false,
    );
  });

  test("rejects an empty or whitespace-only title — a title is its content", () => {
    expect(CreateNoteSchema.safeParse({ title: "" }).success).toBe(false);
    expect(CreateNoteSchema.safeParse({ title: "   " }).success).toBe(false);
  });
});

describe("UpdateNoteSchema", () => {
  test("accepts a partial update: either field alone, or both", () => {
    expect(UpdateNoteSchema.safeParse({ title: "Renamed" }).success).toBe(true);
    expect(UpdateNoteSchema.safeParse({ body: "rewritten" }).success).toBe(
      true,
    );
    const both = UpdateNoteSchema.safeParse({
      title: "Renamed",
      body: "rewritten",
    });
    expect(both.success).toBe(true);
  });

  test("rejects a blank title when one is given", () => {
    expect(UpdateNoteSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  // The shape deliberately allows an empty update: "must change at least
  // one field" is a business rule the service speaks with the domain's
  // error contract (see "a no-op update" in service.test.ts), not a shape
  // rule the schema owns.
  test("accepts an empty object at the shape level — refusing it is the service's job", () => {
    expect(UpdateNoteSchema.safeParse({}).success).toBe(true);
  });
});
