import {
  createAgentService,
  type AgentService,
  type AgentStorage,
} from "@victor/agent";
import type { NotesService } from "@victor/notes";
import {
  createAgentMemoryStorage,
  createOllamaModelClient,
} from "@victor/storage";
import { buildNotesTools } from "../http/agent-routes.ts";
import type { ComposeOptions } from "./options.ts";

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
   * the agent domain's storage adapter. The caller chooses which
   * (memory, json on disk, postgres, ...) — the server does not.
   * A fresh in-memory store is the default, so a server composed
   * without this stays single-process.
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
  const storage = options.agentStore ?? createAgentMemoryStorage();

  return createAgentService({
    tools,
    model: modelClient,
    storage,
  });
}
