import { afterAll } from "bun:test";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { agentStorageContractSuite } from "../contract.ts";
import { createAgentJsonStorage } from "./agent.ts";

/**
 * The same contract, another reality. JSON-on-disk earns its promise
 * the hard way: a file layout that is shared by nature (the directory
 * the caller picks), so its tests cut a fresh directory per store and
 * collect them at the end of the run.
 */
const root = join(tmpdir(), `agent-json-${process.pid}-${Date.now()}`);

const stores: string[] = [];
function makeDir() {
  const dir = join(
    root,
    `store-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  mkdir(dir, { recursive: true }).catch(() => {});
  stores.push(dir);
  return dir;
}

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

agentStorageContractSuite(() => createAgentJsonStorage(makeDir()));
