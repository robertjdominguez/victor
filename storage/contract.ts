import { test, expect } from "bun:test";
import { Note, NoteStorage, createNote } from "@victor/notes";
import { AgentStepSchema, type AgentStorage } from "@victor/agent";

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

/**
 * The search contract. A search is a domain operation like list, so it
 * lives beside it in this suite file and is the same kind of promise:
 * any adapter that earns `list` must also earn `search`. The contract
 * is the semantics, not an implementation detail:
 *
 *  - matches a fragment of the title or the body;
 *  - is case-insensitive (a fragment finds the note whatever its case);
 *  - finds nothing when the fragment is absent from title and body;
 *  - is honest about the empty case (a blank query finds nothing).
 */
export function notesSearchContractSuite(make: () => NoteStorage) {
  const aNote =
    (idSuffix: string, day: string, title: string, body: string) =>
    async (storage: NoteStorage) => {
      // The skeleton aValidNote would generate (…4ccc-8ddd-…) is a valid
      // v4 UUID; only the final 12-hex group is ours to vary. Keep the
      // label's own hex digits (so distinct labels stay distinct ids) and
      // pad on the right to exactly 12 — a short label still lands in a
      // valid id rather than tripping the schema.
      const hex = (idSuffix.match(/[0-9a-f]/gi) ?? [""]).join("");
      const tail = (hex + "0".repeat(12)).slice(0, 12);
      const n = aValidNote({
        id: `aaaaaaaa-bbbb-4ccc-8ddd-${tail}`,
        at: new Date(`${day}T00:00:00.000Z`).toISOString(),
      });
      await storage.save({ ...n, title, body });
      return n;
    };

  test("finds a note by a fragment of its title", async () => {
    const storage = make();
    const donut = await aNote(
      "d00000000001",
      "2026-12-20",
      "Mmm, donuts",
      "The shop by the corner.",
    )(storage);
    expect((await storage.search("donut")).map((n) => n.id)).toContain(
      donut.id,
    );
  });

  test("finds a note by a fragment of its body", async () => {
    const storage = make();
    await aNote(
      "b00000000001",
      "2026-12-21",
      "Quiet kind",
      "It is the quiet kind of thing.",
    )(storage);
    expect(
      (await storage.search("quiet kind of thing")).length,
    ).toBeGreaterThan(0);
  });

  test("is case-insensitive", async () => {
    const storage = make();
    await aNote(
      "c00000000001",
      "2026-12-22",
      "Good NEIGHBOR",
      "a warm one.",
    )(storage);
    expect((await storage.search("NEIGHBOR")).length).toBeGreaterThan(0);
    expect((await storage.search("neighbor")).length).toBeGreaterThan(0);
  });

  test("finds nothing when the fragment is absent from title and body", async () => {
    const storage = make();
    await aNote("a00000000001", "2026-12-23", "One note", "a body.")(storage);
    expect(await storage.search("a phrase no note holds at all")).toEqual([]);
  });

  test("orders results by createdAt then id, like list", async () => {
    const storage = make();
    // Three notes all matching the fragment; the older two have the
    // same createdAt, so the tie-break (id) is what the contract tests.
    const early = aNote("e10000000001", "2026-12-20", "match one", "shared");
    const mid = aNote("f20000000002", "2026-12-20", "match two", "shared");
    const late = aNote("a30000000003", "2026-12-21", "match three", "shared");
    await Promise.all([early(storage), mid(storage), late(storage)]);
    const hits = await storage.search("shared");
    expect(hits.map((n) => n.id)).toEqual(sortedIds(hits));
    expect(hits.length).toBe(3);
  });

  test("a blank query finds nothing (it is not a search)", async () => {
    const storage = make();
    await aNote("blank000001", "2026-12-24", "A note", "a body.")(storage);
    expect(await storage.search("")).toEqual([]);
    expect(await storage.search("   ")).toEqual([]);
  });
}

/**
 * The agent storage contract. Same promise, another domain: any
 * implementation of AgentStorage must pass this suite unmodified.
 * Swappability is proven here, not claimed in the docs.
 *
 * A run is keyed by its runId (the harness's identity for it); the
 * payload is the AgentRun shape the schema owns — no id inside it.
 */
let runSeq = 0;
function aValidRun(overrides: { startedAt?: string } = {}): {
  runId: string;
  run: unknown;
} {
  const runId = `11111111-2222-4333-8444-${String(runSeq++).padStart(12, "0")}`;
  const startedAt = overrides.startedAt ?? "2026-12-26T12:00:00.000Z";
  const run = {
    goal: `a goal ${runId.slice(-4)}`,
    status: "completed",
    steps: [
      AgentStepSchema.parse({
        kind: "answer",
        summary: "done",
      }),
    ],
    answer: "done",
    startedAt,
    finishedAt: startedAt,
  };
  return { runId, run };
}

export function agentStorageContractSuite(make: () => AgentStorage) {
  test("agent storage: get of an unknown id is null", async () => {
    expect(await make().get("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  test("agent storage: append then get round-trips the run", async () => {
    const storage = make();
    const { runId, run } = aValidRun();
    await storage.append(runId, run);
    expect(await storage.get(runId)).toEqual(run);
  });

  test("agent storage: two distinct runs coexist under their runIds", async () => {
    const storage = make();
    const first = aValidRun({ startedAt: "2026-12-25T00:00:00.000Z" });
    const second = aValidRun({ startedAt: "2026-12-26T00:00:00.000Z" });
    await storage.append(first.runId, first.run);
    await storage.append(second.runId, second.run);
    expect(await storage.get(first.runId)).toEqual(first.run);
    expect(await storage.get(second.runId)).toEqual(second.run);
  });

  test("agent storage: a run that violates the contract is refused", async () => {
    await expect(
      make().append("22222222-3333-4444-8555-666666666666", {
        goal: "a goal",
        status: "not-a-status",
        steps: [],
        startedAt: "2026-12-26T12:00:00.000Z",
        finishedAt: "2026-12-26T12:00:00.000Z",
      }),
    ).rejects.toThrow();
  });

  test("agent storage: prune keeps the newest runs", async () => {
    const storage = make();
    const runs = [
      aValidRun({ startedAt: "2026-12-24T00:00:00.000Z" }),
      aValidRun({ startedAt: "2026-12-25T00:00:00.000Z" }),
      aValidRun({ startedAt: "2026-12-26T00:00:00.000Z" }),
    ];
    for (const { runId, run } of runs) {
      await storage.append(runId, run);
    }
    await storage.prune(2);
    expect(await storage.get(runs[0].runId)).toBeNull();
    for (let i = 1; i < runs.length; i++) {
      expect(await storage.get(runs[i].runId)).not.toBeNull();
    }
  });

  test("agent storage: prune below the count is a no-op", async () => {
    const storage = make();
    const { runId, run } = aValidRun();
    await storage.append(runId, run);
    await storage.prune(10);
    expect(await storage.get(runId)).toEqual(run);
  });
}

function sortedIds(notes: Note[]) {
  const cmp = (a: Note, b: Note) =>
    a.createdAt !== b.createdAt
      ? a.createdAt < b.createdAt
        ? -1
        : 1
      : a.id.localeCompare(b.id);
  return [...notes].sort(cmp).map((n) => n.id);
}
