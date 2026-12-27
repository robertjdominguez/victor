import { test, expect } from "bun:test";
import { Note, NoteStorage, createNote } from "@victor/notes";

let seq = 0;
export function aValidNote(overrides: { id?: string; at?: string } = {}): Note {
  const id =
    overrides.id ??
    `aaaaaaaa-bbbb-4ccc-8ddd-${String(seq++).padStart(12, "0")}`;
  const at = overrides.at ?? "2026-12-26T12:00:00.000Z";
  return createNote("A note", "A body.", { id, at: new Date(at) });
}

/**
 * The storage contract. Any implementation of NoteStorage — present
 * or future — must pass this suite unmodified. Swappability is
 * proven here, not claimed in the docs.
 *
 * `make` is called once per test and must hand back a pristine
 * store: implementations earn that with a fresh directory, a fresh
 * map, or a truncation hook — the suite only knows the promise.
 */
export function notesStorageContractSuite(make: () => NoteStorage) {
  test("starts empty", async () => {
    expect(await make().list()).toEqual([]);
  });

  test("round-trips a saved note", async () => {
    const storage = make();
    const note = aValidNote();
    await storage.save(note);
    expect(await storage.get(note.id)).toEqual(note);
  });

  test("returns null for an unknown id", async () => {
    expect(await make().get("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  test("upserts by id: save twice, one note, latest wins", async () => {
    const storage = make();
    const note = aValidNote();
    await storage.save(note);
    await storage.save({ ...note, body: "rewritten" });
    expect(await storage.list()).toHaveLength(1);
    expect((await storage.get(note.id))!.body).toBe("rewritten");
  });

  test("list carries every note, ordered by createdAt then id", async () => {
    const storage = make();
    const a = aValidNote({ at: "2026-12-24T00:00:00.000Z" });
    const b = aValidNote({ at: "2026-12-25T00:00:00.000Z" });
    const c = aValidNote({
      id: "eeeeeeee-0000-4000-8000-eeeeeeeeeeee",
      at: "2026-12-25T00:00:00.000Z",
    });
    await storage.save(c);
    await storage.save(a);
    await storage.save(b);
    expect(await storage.list()).toEqual([a, b, c]);
  });

  test("delete removes the note and returns true", async () => {
    const storage = make();
    const note = aValidNote();
    await storage.save(note);
    expect(await storage.delete(note.id)).toBe(true);
    expect(await storage.get(note.id)).toBeNull();
  });

  test("delete of an unknown id returns false", async () => {
    expect(await make().delete("00000000-0000-4000-8000-000000000000")).toBe(
      false,
    );
  });

  test("refuses to persist a note that violates the contract", async () => {
    await expect(make().save({ ...aValidNote(), title: "" })).rejects.toThrow();
  });
}
