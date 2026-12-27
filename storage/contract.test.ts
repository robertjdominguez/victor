import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotesMemoryStorage } from "./memory/notes.ts";
import { createNotesJsonStorage } from "./json/notes.ts";
import { aValidNote, notesStorageContractSuite } from "./contract.ts";

/**
 * Two implementations, one contract. The suite lives in contract.ts:
 * any implementation of NoteStorage — present or future — must pass
 * it unmodified. Swappability is proven here, not claimed in the docs.
 */

describe("memory storage", () =>
  notesStorageContractSuite(createNotesMemoryStorage));

describe("json storage", () =>
  notesStorageContractSuite(() =>
    createNotesJsonStorage(mkdtempSync(join(tmpdir(), "victor-notes-"))),
  ));

describe("json storage, disk-specific", () => {
  test("persists beyond instance recreation — that is what disk is for", async () => {
    const dir = mkdtempSync(join(tmpdir(), "victor-notes-"));
    const note = aValidNote();
    await createNotesJsonStorage(dir).save(note);
    expect(await createNotesJsonStorage(dir).get(note.id)).toEqual(note);
  });

  test("a corrupted file is a loud failure, not a silent null", async () => {
    const dir = mkdtempSync(join(tmpdir(), "victor-notes-"));
    const note = aValidNote();
    await createNotesJsonStorage(dir).save(note);
    await writeFile(join(dir, `${note.id}.json`), "{ not a note");
    await expect(createNotesJsonStorage(dir).get(note.id)).rejects.toThrow();
  });
});
