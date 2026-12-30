import { readFile, rm, mkdir, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { AgentRunSchema, type AgentStorage } from "@victor/agent";

/**
 * JSON on disk: one file per run (named by runId) in a directory of
 * the caller's choosing — no hidden default location. The first choice
 * of persistence for the agent domain, mirroring the notes adapter
 * beside it: the interface is the commitment; this file is one value
 * of it. The contract (AgentRunSchema) is applied on the way in and on
 * the way out: an invalid run is never handed back.
 */
export function createAgentJsonStorage(dir: string): AgentStorage {
  const pathFor = (runId: string) => join(dir, `${runId}.json`);

  const readRun = async (runId: string) =>
    AgentRunSchema.parse(JSON.parse(await readFile(pathFor(runId), "utf8")));

  const listRunIds = async (): Promise<string[]> => {
    let names: string[];
    try {
      names = await readdir(dir);
    } catch (err) {
      if (isMissingFile(err)) return [];
      throw err;
    }
    return names
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.slice(0, -".json".length));
  };

  return {
    async append(runId: string, run: unknown) {
      const valid = AgentRunSchema.parse(run);
      await mkdir(dir, { recursive: true });
      await writeFile(pathFor(runId), JSON.stringify(valid, null, 2) + "\n");
    },
    async get(runId: string) {
      try {
        return await readRun(runId);
      } catch (err) {
        if (isMissingFile(err)) return null;
        throw err;
      }
    },
    async list() {
      const runs = await Promise.all(
        (await listRunIds()).map(async (runId) => ({
          runId,
          run: await readRun(runId),
        })),
      );
      return runs.sort((a, b) =>
        a.run.startedAt.localeCompare(b.run.startedAt),
      );
    },
    async prune(keep: number) {
      const ids = await listRunIds();
      if (ids.length <= keep) return;
      const runs = await Promise.all(
        ids.map(async (id) => [id, await readRun(id)] as const),
      );
      runs.sort((a, b) => a[1].startedAt.localeCompare(b[1].startedAt));
      for (const [id] of runs.slice(0, runs.length - keep)) {
        await rm(pathFor(id), { force: true });
      }
    },
  };
}

function isMissingFile(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === "ENOENT";
}
