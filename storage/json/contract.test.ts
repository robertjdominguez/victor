import { afterAll, describe } from "bun:test";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  notesSearchContractSuite,
  notesStorageContractSuite,
} from "../contract.ts";
import { createNotesJsonStorage } from "./notes.ts";

/**
 * The same contract, another reality. JSON-on-disk keeps its promise the
 * hard way: a file layout that is shared by nature (the directory), so
 * its tests sweep for themselves — a fresh directory per test, the whole
 * tree removed at the end of the run. The adapter's own
 * mkdir(dir, {recursive:true}) means we do not need to pre-create the
 * directory; we only cut one per store and keep the root so the
 * suite's afterAll can collect it.
 */
const root = join(
  tmpdir(),
  `victor-json-${process.pid}-${Math.random().toString(16).slice(2)}`,
);
let seq = 0;
const make = () => createNotesJsonStorage(join(root, `${seq++}`));

describe("json storage", () => {
  notesStorageContractSuite(make);
});

describe("json storage, search", () => {
  notesSearchContractSuite(make);
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});
