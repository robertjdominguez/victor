/**
 * The shared compose options that every face speaks: where the notes
 * domain stores its state, and — when the agent domain is composed —
 * which model the harness calls.
 *
 * These are the composition root's choices, not a domain rule: the
 * notes domain does not know which storage adapter serves it, and the
 * agent domain does not know which model provider the composition binds.
 */
export interface ComposeOptions {
  /** the JSON store's directory; default "notes" (explicit when passed) */
  dir?: string;
  /**
   * "memory" skips the disk entirely (embedding, tests); "postgres"
   * trades the file for a shared database; default "json"
   */
  store?: "json" | "memory" | "postgres";
  /** the Postgres connection URL; wins over NOTES_DATABASE_URL */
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
 * The environment contract, identical for every face: NOTES_STORE picks
 * the store (json on disk by default; memory; postgres), NOTES_DIR
 * locates the json store. The port is an HTTP concern; it stays with the
 * HTTP face.
 */
export function composeOptionsFromEnv(): ComposeOptions {
  const store = (process.env.NOTES_STORE ?? "json") as NonNullable<
    ComposeOptions["store"]
  >;
  return store === "json" ? { dir: process.env.NOTES_DIR } : { store };
}
