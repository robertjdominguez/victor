// The published surface of @victor/storage: the adapters, by technology.
// The contracts they must honor live in the contract files, next to them.
export * from "./memory/notes.ts";
export * from "./json/notes.ts";
export * from "./json/agent.ts";
export * from "./postgres/notes.ts";
export * from "./postgres/agent.ts";
export * from "./model/ollama.ts";
export * from "./domains.ts";
