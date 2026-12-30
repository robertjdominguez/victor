import { agentStorageContractSuite } from "../contract.ts";
import { createAgentMemoryStorage } from "./agent.ts";

/**
 * The same contract, another reality. The in-memory store earns its
 * promise the easy way: a fresh map per test, no cleanup owed.
 */
agentStorageContractSuite(() => createAgentMemoryStorage());
