import { describe } from "bun:test";
import {
  notesSearchContractSuite,
  notesStorageContractSuite,
} from "../contract.ts";
import { createNotesMemoryStorage } from "./notes.ts";

/**
 * The same contract, another reality. Memory is a fresh map per test, so
 * `make` keeps its promise trivially: nothing to sweep, nothing to leak.
 * The suite is the one value that must hold for every adapter, and this
 * is the fastest way to prove it for the in-memory one.
 */
const make = () => createNotesMemoryStorage();

describe("memory storage", () => {
  notesStorageContractSuite(make);
});

describe("memory storage, search", () => {
  notesSearchContractSuite(make);
});
