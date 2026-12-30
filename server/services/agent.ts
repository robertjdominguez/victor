import { createAgentService, type AgentService } from "@victor/agent";
import type { NotesService } from "@victor/notes";
import {
  createOllamaModelClient,
  createAgentPostgresStorage,
  createAgentJsonStorage,
} from "@victor/storage";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildNotesTools } from "../http/agent-routes.ts";
import type { AgentStorage } from "@victor/agent";
import type { ComposeOptions } from "./options.ts";

/**
 * The agent's storage, resolved from the shared compose options. When
 * the composer named one explicitly (options.agentStore) it wins; when
 * the shared store is postgres and a URL is resolvable, it is the
 * Postgres adapter; otherwise it is a JSON dir on disk. This keeps the
 * choice in one place so both faces (HTTP, MCP) speak it without
 * duplicating the logic, and a process that names a database sees its
 * agent runs land alongside its notes runs in the same database.
 */
export function resolveAgentStorage(
  options: ComposeOptions = {},
): AgentStorage {
  if (options.agentStore) return options.agentStore;
  if (options.store === "postgres") {
    const dsn =
      options.databaseUrl ??
      process.env.NOTES_DATABASE_URL ??
      (() => {
        throw new Error(
          "store is 'postgres' but there is no database URL: " +
            "pass databaseUrl or set NOTES_DATABASE_URL",
        );
      })();
    return createAgentPostgresStorage(dsn);
  }
  // the face owns the dir choice: it is a transport-level concern, and
  // the only face that composes the agent is the one that knows where
  // a persistent home is acceptable. We do not pick here; the face does.
  // no database was named: a JSON dir on disk. A temp dir per process
  // keeps a face that doesn't name a store from clobbering a sibling
  // face in the same tree, and the domain does not pick a persistence —
  // the face does, and a face that names a database is the one that
  // wants a durable home.
  const dir = mkdtempSync(join(tmpdir(), "victor-agent-runs-"));
  return createAgentJsonStorage(dir);
}

export interface AgentComposeOptions extends ComposeOptions {
  /**
   * Enable the agent domain on this face. When false, /agent routes are
   * not mounted and the notes face serves everything. The agent needs a
   * model; this flag is the explicit choice to accept one.
   * Default: false.
   */
  agent?: boolean;
  /**
   * Ollama base URL for the agent model; wins over OLLAMA_BASE_URL.
   * Only meaningful when agent is enabled.
   */
  agentOllamaBaseUrl?: string;
  /**
   * The agent model name (e.g. "qwen3:27b"). When set, the agent domain
   * is enabled (equivalent to agent: true). Wins over AGENT_MODEL. When
   * neither is set and agent is not explicitly true, the agent is
   * disabled.
   */
  agentModel?: string;
  /**
   * the agent domain's storage adapter. When absent, the face resolves
   * one from the shared options (postgres when the shared store is
   * postgres, json on disk otherwise). A face may always name one
   * explicitly to override that choice.
   */
  agentStore?: AgentStorage;
}

/**
 * Compose the agent service from the options. Returns null when any
 * prerequisite is missing (no model name, or agent explicitly disabled).
 *
 * The notes service is reused — the agent's tools wrap the same
 * NotesService, so /agent and /notes see the same data. The storage
 * adapter is the caller's choice — the composition root passes one in
 * (the server's, the MCP face's, a test's), so this module names no
 * technology.
 */
export function composeAgentService(
  notesService: NotesService,
  options: AgentComposeOptions = {},
): AgentService | null {
  const model = options.agentModel ?? process.env.AGENT_MODEL;
  if (model === undefined || model === "") {
    if (options.agent === false) return null;
    // agent not explicitly enabled and no model: skip it silently
    return null;
  }

  const baseUrl =
    options.agentOllamaBaseUrl ??
    process.env.OLLAMA_BASE_URL ??
    "http://localhost:11434";

  const modelClient = createOllamaModelClient({ model, baseUrl });
  const tools = buildNotesTools(notesService);
  const storage = resolveAgentStorage(options);

  return createAgentService({
    tools,
    model: modelClient,
    storage,
  });
}
