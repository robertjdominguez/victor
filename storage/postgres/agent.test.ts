import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import postgres from "postgres";
import { agentStorageContractSuite } from "../contract.ts";
import { PostgresAgentStorage, createAgentPostgresStorage } from "./agent.ts";
import type { AgentRun } from "@victor/agent";

/**
 * The same contract, another reality. The suite is unmodified; what
 * changes is how `make` keeps the promise it is given — a pristine
 * store per test. For Postgres that is one scratch database, emptied
 * before each test: a database is shared by nature, so its tests
 * sweep for themselves.
 *
 * The suite runs only when NOTES_DATABASE_URL points at a Postgres;
 * without it, `bun test` stays honest everywhere. `just db-test` is
 * the way to turn it on.
 */
const dsn = process.env.NOTES_DATABASE_URL;

if (dsn) {
  const admin = postgres(dsn, { max: 1 });
  const made: PostgresAgentStorage[] = [];
  const make = (): PostgresAgentStorage => {
    const storage = createAgentPostgresStorage(dsn);
    made.push(storage);
    return storage;
  };

  // The first TRUNCATE below needs a table; the adapter makes its
  // own home on first use, so ask one instance for it, then close it.
  const boot = createAgentPostgresStorage(dsn);
  await (
    boot as unknown as { get: (id: string) => Promise<unknown | null> }
  ).get("bootstrap");
  await boot.close();

  describe("postgres agent storage", () => {
    beforeEach(async () => {
      await admin`TRUNCATE agent_runs`;
    });
    agentStorageContractSuite(make);
  });

  describe("postgres agent storage, Postgres-specific", () => {
    beforeEach(async () => {
      await admin`TRUNCATE agent_runs`;
    });

    test("persists beyond instance recreation — that is what a database is for", async () => {
      const first = make();
      const run: AgentRun = {
        goal: "bootstrap",
        status: "completed",
        steps: [
          {
            kind: "answer",
            summary: "persisted across a store recreation",
          },
        ],
        answer: "persisted across a store recreation",
        startedAt: "2025-01-20T10:00:00.000Z",
        finishedAt: "2025-01-20T10:00:00.000Z",
      };
      await first.append("bootstrap", run);
      await first.close();
      const back = await make().get("bootstrap");
      expect(back).toEqual(run);
    });
  });

  afterAll(async () => {
    await admin`TRUNCATE agent_runs`;
    await Promise.all(made.map((storage) => storage.close()));
    await admin.end({ timeout: 5 });
  });
} else {
  describe.skip("postgres agent storage (skip: no NOTES_DATABASE_URL)", () => {
    test("point NOTES_DATABASE_URL at a Postgres and this suite runs unmodified", () => {});
  });
}

describe("postgres agent storage, failures are loud, never silent", () => {
  test("an unreachable database rejects the operation, and the store retries", async () => {
    const storage = createAgentPostgresStorage(
      "postgres://victor:victor@127.0.0.1:1/nodb",
    );
    await expect(storage.get("nope")).rejects.toThrow();
    await expect(storage.get("nope")).rejects.toThrow();
    await storage.close();
  });
});
