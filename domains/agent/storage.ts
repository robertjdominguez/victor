import type { AgentRun, AgentTool } from "./schema.ts";

/**
 * The outward seams of the agent domain. The domain owns the ports;
 * the implementations live in the storage/adapter layer and are wired
 * in at the composition root (the server) — exactly as with the notes
 * domain's NoteStorage port.
 *
 * Two seams, both injected:
 *
 *  - AgentStorage: the run's transcript, durable across restarts.
 *  - ModelClient:  one completion, spoken in the model's tool-call
 *    protocol. The harness does not name a provider; the provider names
 *    itself in the adapter. A model's refusal or mistake is a technical
 *    failure; the harness decides what it means for the run.
 *
 * Both async: a future network must be a file swap, not a signature
 * rewrite.
 */

/**
 * One tool call the model issued. The harness runs it; the model never
 * sees the execution, only the result it asked for.
 */
export interface ModelToolCall {
  name: string;
  args: Record<string, unknown>;
}

/**
 * One completion: either the model wants a tool, or it has its answer.
 * A model that does neither is a protocol violation the adapter detects
 * and speaks as a technical failure; the harness only sees one of these.
 */
export type ModelCompletion =
  { kind: "tool"; tool: ModelToolCall } | { kind: "answer"; text: string };

export interface ModelClientOptions {
  model?: string;
  /** the harness's tool table as the model must see it */
  tools?: readonly AgentTool[];
  /** the transcript so far: goal, prior steps, prior results */
  context?: unknown[];
  /** the harness may bound the call; the adapter honours it or falls back to its own */
  signal?: AbortSignal;
}

/** A completion, or a technical failure the domain maps to its own. */
export interface ModelClient {
  complete(options: ModelClientOptions): Promise<ModelCompletion>;
  /**
   * Stream an answer token-by-token. `onDelta` is invoked for each
   * content chunk as it arrives; the returned Promise resolves to the
   * full `ModelCompletion` once the stream ends. Adapters that do not
   * support token streaming may fall back to `complete` internally.
   * The harness does not name a provider; the provider names itself in
   * the adapter.
   */
  completeStream(
    options: ModelClientOptions,
    onDelta: (text: string) => void,
  ): Promise<ModelCompletion>;
}

/** A run and the id it is stored under. */
export interface StoredRun {
  runId: string;
  run: AgentRun;
}

export interface AgentStorage {
  /** persist the run's transcript under runId; called for each step and on finish */
  append(runId: string, run: unknown): Promise<void>;
  get(runId: string): Promise<unknown | null>;
  /** every stored run, oldest first (by startedAt) */
  list(): Promise<StoredRun[]>;
  /** the harness's retention choice: bound how many runs to keep */
  prune(keep: number): Promise<void>;
}
