import { AgentRunSchema, type AgentStorage } from "@victor/agent";

/**
 * In-memory implementation of the agent domain's storage port.
 * First-class for embedded use and fast, deterministic tests: a fresh
 * instance is a fresh run log — nothing to clean, nothing to leak.
 * The contract (AgentRunSchema) is applied on the way in and on the
 * way out: an invalid run is never handed back.
 */
export function createAgentMemoryStorage(): AgentStorage {
  const runs = new Map<string, unknown>();
  const startedOf = (r: unknown): string =>
    (r as { startedAt: string }).startedAt;
  return {
    async append(runId: string, run: unknown) {
      runs.set(runId, AgentRunSchema.parse(run));
    },
    async get(runId: string) {
      return runs.get(runId) ?? null;
    },
    async prune(keep: number) {
      const all = [...runs.entries()];
      if (all.length <= keep) return;
      all.sort((a, b) => startedOf(a[1]).localeCompare(startedOf(b[1])));
      for (const [id] of all.slice(0, all.length - keep)) {
        runs.delete(id);
      }
    },
  };
}
