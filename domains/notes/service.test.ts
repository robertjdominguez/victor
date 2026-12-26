import { describe, expect, test } from "bun:test";
import { Note, NoteSchema } from "./schema.ts";
import { createNotesService, NotesError } from "./service.ts";

/**
 * A handful-of-lines in-memory fake implementing the notes port. It
 * lives in the domain's test file and imports nothing from
 * @victor/storage — that independence is the point of the seam, and
 * that the fake is this small is the proof the port is the right size.
 * Arrow methods capture the store by closure: no `this` to lose.
 */
function fakeStorage() {
  const notes = new Map<string, Note>();
  const saved: Note[] = [];
  return {
    saved,
    save: async (n: Note) => {
      notes.set(n.id, n);
      saved.push(n);
    },
    get: async (id: string) => notes.get(id) ?? null,
    list: async () => [...notes.values()],
    delete: async (id: string) => notes.delete(id),
  };
}

const T0 = Date.parse("2026-01-01T00:00:00.000Z");
const MIN = 60_000;
const at = (t: number) => () => new Date(t);

describe("create", () => {
  test("persists a valid note through the port", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    const note = await svc.create({ title: "Ship it", body: "now" });
    expect(note).toMatchObject({ title: "Ship it", body: "now" });
    expect(storage.saved.length).toBe(1);
    expect(NoteSchema.safeParse(note).success).toBe(true);
  });

  test("defaults body to the empty string", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    const note = await svc.create({ title: "Just a title" });
    expect(note.body).toBe("");
  });

  test("stamps createdAt === updatedAt from the injected clock", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    const note = await svc.create({ title: "clocked" });
    expect(note.createdAt).toBe(new Date(T0).toISOString());
    expect(note.updatedAt).toBe(note.createdAt);
  });

  test("a blank title is a domain error, not a parse crash", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    let thrown: unknown;
    try {
      await svc.create({ title: "   " });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(NotesError);
    expect((thrown as NotesError).code).toBe("VALIDATION_FAILED");
    expect(storage.saved.length).toBe(0);
  });
});

describe("get", () => {
  test("returns a stored note", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    const made = await svc.create({ title: "here" });
    await expect(svc.get(made.id)).resolves.toEqual(made);
  });

  test("a missing note is a NOT_FOUND domain error", async () => {
    const svc = createNotesService({ storage: fakeStorage(), clock: at(T0) });
    await expect(svc.get("nope")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("list", () => {
  test("returns the stored notes", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    await svc.create({ title: "a" });
    await svc.create({ title: "b" });
    await expect(svc.list()).resolves.toHaveLength(2);
  });
});

describe("update", () => {
  test("changes the field, keeps the rest, re-stamps updatedAt", async () => {
    const storage = fakeStorage();
    const born = createNotesService({ storage, clock: at(T0) });
    const editing = createNotesService({ storage, clock: at(T0 + MIN) });
    const made = await born.create({ title: "old", body: "keep me" });
    const updated = await editing.update(made.id, { title: "new" });
    expect(updated.title).toBe("new");
    expect(updated.body).toBe("keep me");
    expect(updated.id).toBe(made.id);
    expect(updated.createdAt).toBe(made.createdAt);
    expect(updated.updatedAt).toBe(new Date(T0 + MIN).toISOString());
  });

  test("a no-op update (no fields given) is a domain error", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    const made = await svc.create({ title: "x" });
    await expect(svc.update(made.id, {})).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  test("updating a missing note is NOT_FOUND", async () => {
    const svc = createNotesService({ storage: fakeStorage(), clock: at(T0) });
    await expect(svc.update("nope", { title: "y" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  test("a clock behind the birth time breaches the invariant — rejected", async () => {
    const storage = fakeStorage(); // one truth, two composed services
    const born = createNotesService({ storage, clock: at(T0 + 5 * MIN) });
    const rewound = createNotesService({ storage, clock: at(T0 - MIN) });
    const made = await born.create({ title: "born" });
    await expect(
      rewound.update(made.id, { title: "rewound" }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(born.get(made.id)).resolves.toEqual(made); // untouched
  });
});

describe("delete", () => {
  test("removes the note", async () => {
    const storage = fakeStorage();
    const svc = createNotesService({ storage, clock: at(T0) });
    const made = await svc.create({ title: "bye" });
    await expect(svc.delete(made.id)).resolves.toBeUndefined();
    await expect(svc.get(made.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("deleting a missing note is NOT_FOUND", async () => {
    const svc = createNotesService({ storage: fakeStorage(), clock: at(T0) });
    await expect(svc.delete("nope")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("domain error contract", () => {
  test("serializes to { error: { code, message, issues } }", () => {
    const err = new NotesError("NOT_FOUND", "Note x not found");
    expect(JSON.parse(JSON.stringify(err))).toEqual({
      error: { code: "NOT_FOUND", message: "Note x not found", issues: [] },
    });
  });

  test("a validation error carries structured issues", async () => {
    const svc = createNotesService({ storage: fakeStorage(), clock: at(T0) });
    let thrown: unknown;
    try {
      await svc.create({ title: "" });
    } catch (e) {
      thrown = e;
    }
    const e = thrown as NotesError;
    expect(e.code).toBe("VALIDATION_FAILED");
    expect(e.issues.length).toBeGreaterThan(0);
    expect(e.issues[0]).toHaveProperty("path");
  });
});
