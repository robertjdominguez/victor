/**
 * The shared compose options that every face speaks: where any domain
 * stores its state, and — when the agent domain is composed — which
 * model the harness calls.
 *
 * These are the composition root's choices, not a domain rule: a domain
 * does not know which storage adapter serves it, and the agent domain
 * does not know which model provider the composition binds.
 */
export interface ComposeOptions {
  /** the JSON store's directory; default per-domain ("notes", "agent", ...) */
  dir?: string;
  /**
   * "memory" skips the disk entirely (embedding, tests); "postgres"
   * trades the file for a shared database; default "json"
   */
  store?: "json" | "memory" | "postgres";
  /** the Postgres connection URL; wins over the DB_URL env */
  databaseUrl?: string;
  /**
   * the storage adapter serving the agent runs. When the face composes
   * this, it uses it; when it does not, the face picks one (json on
   * disk) and the domain is served by the one the caller chose. This
   * keeps the adapter a composition root's binding, not a face's.
   */
  agentStore?: import("@victor/agent").AgentStorage;
}

/**
 * The environment contract, identical for every face and every domain:
 * STORE picks the store (json on disk by default; memory; postgres),
 * STORE_DIR locates the json store (per-domain subdirs), and DB_URL
 * names the Postgres host when STORE=postgres. A new domain inherits
 * all three for free — no per-domain env surface.
 */
export function composeOptionsFromEnv(): ComposeOptions {
  const store = (process.env.STORE ?? "json") as NonNullable<
    ComposeOptions["store"]
  >;
  if (store !== "json") return { store };
  // Only an explicit STORE is a choice; unset, a domain's own default holds.
  return process.env.STORE
    ? { store, dir: process.env.STORE_DIR }
    : { dir: process.env.STORE_DIR };
}
