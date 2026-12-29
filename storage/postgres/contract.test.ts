import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import postgres from "postgres";
import {
  aValidNote,
  notesSearchContractSuite,
  notesStorageContractSuite,
} from "../contract.ts";
import { PostgresNoteStorage, createNotesPostgresStorage } from "./notes.ts";

/**
 * The same contract, another reality. The suite is unmodified; what
 * changes is how `make` keeps the promise it is given — a pristine
 * store per test. For Postgres that is one scratch database, emptied
 * before each test: a database is shared by nature, so its tests
 * sweep for themselves.
 *
 * The suite runs only when NOTES_DATABASE_URL points at a Postgres;
 * without it, `bun test` stays honest everywhere: visible, skipped,
 * green. `just db-test` from the justfile is the way to turn it on.
 */
const dsn = process.env.NOTES_DATABASE_URL;

if (dsn) {
  const admin = postgres(dsn, { max: 1 });
  const made: PostgresNoteStorage[] = [];
  const make = (): PostgresNoteStorage => {
    const storage = createNotesPostgresStorage(dsn);
    made.push(storage);
    return storage;
  };

  // The first TRUNCATE below needs a table; the adapter makes its
  // own home on first use, so ask one instance for it, then close it.
  const boot = createNotesPostgresStorage(dsn);
  await boot.list();
  await boot.close();

  describe("postgres storage", () => {
    beforeEach(async () => {
      await admin`TRUNCATE notes`;
    });
    notesStorageContractSuite(make);
  });

  describe("postgres storage, search", () => {
    beforeEach(async () => {
      await admin`TRUNCATE notes`;
    });
    notesSearchContractSuite(make);
  });

  describe("postgres storage, Postgres-specific", () => {
    beforeEach(async () => {
      await admin`TRUNCATE notes`;
    });

    test("persists beyond instance recreation — that is what a database is for", async () => {
      const first = make();
      const note = aValidNote();
      await first.save(note);
      await first.close();
      expect(await make().get(note.id)).toEqual(note);
    });
  });

  afterAll(async () => {
    // Leave the scratch as found: it is a shared thing by nature, and
    // the dev environment may be looking at the very same table.
    await admin`TRUNCATE notes`;
    await Promise.all(made.map((storage) => storage.close()));
    await admin.end({ timeout: 5 });
  });
} else {
  describe.skip("postgres storage (skip: no NOTES_DATABASE_URL)", () => {
    test("point NOTES_DATABASE_URL at a Postgres and this suite runs unmodified", () => {});
  });
}

// These need no database at all: the failure is the subject.
describe("postgres storage, failures are loud, never silent", () => {
  test("an unreachable database rejects the operation, and the store retries", async () => {
    const storage = createNotesPostgresStorage(
      "postgres://victor:victor@127.0.0.1:1/nodb",
    );
    // The first operation reports the failure...
    await expect(storage.list()).rejects.toThrow();
    // ...and the second gets a fresh attempt instead of a dead store:
    // a database still starting is a normal moment, not a fatal one.
    await expect(storage.list()).rejects.toThrow();
    await storage.close();
  });
});
