import {
  createAgentService,
  type AgentTool,
  type ToolHandler,
} from "../domains/agent/index.ts";
import {
  createNotesService,
  type NotesService,
} from "../domains/notes/index.ts";
import {
  createNotesMemoryStorage,
  createOllamaModelClient,
  createAgentJsonStorage,
} from "../storage/index.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * `bun scripts/agent-smoke.ts` — one scripted goal against the real local
 * model, through the same harness the MCP face uses. It is the preflight
 * that proves the Ollama adapter's wire shape and the loop work, before
 * an external MCP client attempts it.
 *
 * It is one goal only — not a test suite — because a live model is a
 * resource you are using, not a dependency to mock. A green run here is
 * the "plumbing works" proof; `bun test` is the "logic is right" proof.
 *
 * Environment:
 *   AGENT_MODEL     the model name ollama knows (required)
 *   OLLAMA_BASE_URL the base URL (default http://localhost:11434)
 *
 * Output: the full run as JSON on stdout; exit 0 on a completed run with
 * an answer, 1 otherwise. The failure message points at the step that
 * stopped, so the full record above is the debugging surface.
 */

const BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
const MODEL = process.env.AGENT_MODEL ?? process.env.OLLAMA_MODEL;

if (!MODEL) {
  console.error(
    "agent-smoke: no model named. Set AGENT_MODEL (or OLLAMA_MODEL) — " +
      "run `ollama list` to see the names.",
  );
  process.exit(1);
}

// --- preflight: is ollama reachable? -----------------------------------------
try {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2000);
  const res = await fetch(`${BASE_URL}/api/version`, { signal: ctrl.signal });
  clearTimeout(t);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
} catch (cause) {
  console.error(
    `agent-smoke: cannot reach ollama at ${BASE_URL} — is it running? ` +
      "(if you are using tailscale, set OLLAMA_BASE_URL appropriately.)",
  );
  if (cause instanceof Error) console.error(`  ${cause.message}`);
  process.exit(1);
}
console.error(
  `agent-smoke: ollama at ${BASE_URL}, model ${MODEL}, one scripted goal.`,
);

// --- compose the agent domain, as the MCP face does --------------------------
const notesService: NotesService = createNotesService({
  storage: createNotesMemoryStorage(),
});

// A fresh dir for this run's transcript: the smoke test is the proof the
// run is persisted, not just in memory. The dir is a random sub-path of
// the OS temp dir, so the call is repeatable without cleaning up first.
const STORAGE_DIR = mkdtempSync(join(tmpdir(), "victor-smoke-"));

const tools: (AgentTool & { handler?: ToolHandler })[] = [
  {
    name: "notes_create",
    description:
      "Create a note. The title is required; the body defaults to empty.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        body: { type: "string" },
      },
      required: ["title"],
    },
    handler: {
      handle: (args) =>
        notesService.create({
          title: args.title as string,
          body: (args.body as string) ?? "",
        }),
    },
  },
  {
    name: "notes_get",
    description: "Fetch a note by id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
    handler: { handle: (args) => notesService.get(args.id as string) },
  },
  {
    name: "notes_list",
    description: "List all notes, oldest first.",
    inputSchema: { type: "object", properties: {} },
    handler: { handle: () => notesService.list() },
  },
  {
    name: "notes_search",
    description:
      "Find notes whose title or body contains the query, case-insensitively.",
    inputSchema: {
      type: "object",
      properties: { q: { type: "string" } },
      required: ["q"],
    },
    handler: { handle: (args) => notesService.search(args.q as string) },
  },
  {
    name: "notes_update",
    description:
      "Change a note's title and/or body. At least one must be provided.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        body: { type: "string" },
      },
      required: ["id"],
    },
    handler: {
      handle: (args) => {
        const { id, ...changes } = args;
        return notesService.update(id as string, changes);
      },
    },
  },
  {
    name: "notes_delete",
    description: "Delete a note by id. It is gone when this returns.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
    handler: { handle: (args) => notesService.delete(args.id as string) },
  },
];

const agent = createAgentService({
  tools,
  model: createOllamaModelClient({ model: MODEL, baseUrl: BASE_URL }),
  storage: createAgentJsonStorage(STORAGE_DIR),
  maxSteps: 6,
});

// --- run one scripted goal ---------------------------------------------------
const GOAL =
  "Create a note with the title 'smoke' and the body 'smoke test body'. " +
  "Then list all notes. Then answer with the number of notes that exist.";

const started = Date.now();
let run;
try {
  run = await agent.run({ goal: GOAL });
} catch (err) {
  const ms = Date.now() - started;
  const message = err instanceof Error ? err.message : String(err);
  console.error(`\nagent-smoke: FAULT after ${ms}ms — ${message}\n`);
  console.error(
    "This is a domain error (the harness caught it). If it is a " +
      "wire-shape problem in the Ollama adapter, the message will say so. " +
      "The steps array in the run object above is the full record.",
  );
  process.exit(1);
}
const ms = Date.now() - started;

// --- print the whole run ----------------------------------------------------
const output = {
  ok: run.status === "completed",
  status: run.status,
  wallMs: ms,
  answer: run.answer,
  steps: run.steps.map((s) => {
    if (s.kind === "answer") return { kind: s.kind, text: s.summary ?? "" };
    return {
      kind: s.kind,
      tool: s.tool?.name ?? s.tool,
      args: s.args ?? {},
      result: s.result ?? null,
      isError: s.isError === true,
    };
  }),
  notesInStore: await notesService.list(),
};

console.log(JSON.stringify(output, null, 2));

if (output.ok && output.answer) {
  process.exit(0);
} else {
  console.error(
    `\nagent-smoke: the harness did not finish with an answer ` +
      `(status: ${run.status}). The run object above is the full record — ` +
      `look at the steps for where it stopped.`,
  );
  process.exit(1);
}
