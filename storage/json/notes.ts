import { readFile, readdir, rm, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Note, NoteSchema, NoteStorage, compareNotes } from "@victor/notes";

/**
 * JSON on disk: one file per note (named by uuid id) in a directory
 * of the caller's choosing — no hidden default location. The first
 * choice of persistence, not a commitment: the interface is the
 * commitment; this file is one value of it.
 *
 * Validation mirrors the seam: parse on write, parse on read.
 */
export function createNotesJsonStorage(dir: string): NoteStorage {
  const pathFor = (id: string) => join(dir, `${id}.json`);

  const readNote = async (id: string) =>
    NoteSchema.parse(JSON.parse(await readFile(pathFor(id), "utf8")));

  return {
    async save(note) {
      const valid = NoteSchema.parse(note);
      await mkdir(dir, { recursive: true });
      await writeFile(pathFor(valid.id), JSON.stringify(valid, null, 2) + "\n");
    },
    async get(id) {
      try {
        return await readNote(id);
      } catch (err) {
        if (isMissingFile(err)) return null;
        throw err;
      }
    },
    async list() {
      let names: string[];
      try {
        names = (await readdir(dir))
          .filter((name) => name.endsWith(".json"))
          .sort();
      } catch (err) {
        if (isMissingFile(err)) return [];
        throw err;
      }
      const notes = await Promise.all(
        names.map((name) => readNote(name.slice(0, -".json".length))),
      );
      return notes.sort(compareNotes);
    },
    async search(query) {
      const q = query.trim().toLowerCase();
      if (q === "") return [];
      const all = await this.list();
      return all
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.body.toLowerCase().includes(q),
        )
        .sort(compareNotes);
    },
    async delete(id) {
      try {
        await rm(pathFor(id));
        return true;
      } catch (err) {
        if (isMissingFile(err)) return false;
        throw err;
      }
    },
  };
}

function isMissingFile(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === "ENOENT";
}
