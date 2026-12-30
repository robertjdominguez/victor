import { describe, expect, test } from "bun:test";
import {
  createAgentService,
  type AgentService,
  type ModelClient,
  type ModelCompletion,
  AgentStepSchema,
} from "@victor/agent";
import { createNotesService, type NotesService } from "@victor/notes";
import {
  createAgentJsonStorage,
  createNotesMemoryStorage,
} from "@victor/storage";
import { resolveAgentStorage } from "../services/agent.ts";
import { createAgentRoutes, buildNotesTools } from "../http/agent-routes.ts";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * A scripted model that emits a known sequence of completions.
 */
function scriptedModel(script: ModelCompletion[]): ModelClient {
  let i = 0;
  return {
    complete: async () => {
      const c = script[i++];
      if (!c) throw new Error("model script exhausted");
      return c;
    },
  };
}

function compose({
  script,
  model = "test-model",
}: {
  script: ModelCompletion[];
  model?: string;
}): { service: AgentService; notesService: NotesService } {
  const notesService = createNotesService({
    storage: createNotesMemoryStorage(),
  });
  const service = createAgentService({
    tools: buildNotesTools(notesService),
    model: scriptedModel(script),
    storage: createAgentJsonStorage(mkdtempSync(join(tmpdir(), "agent-test-"))),
  });
  return { service, notesService };
}

const j = (body: unknown) => ({
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("POST /agent (sync)", () => {
  test("a goal that gets an answer returns the finished run", async () => {
    const { service } = compose({
      script: [{ kind: "answer", text: "done" }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent", {
        method: "POST",
        ...j({ goal: "hello" }),
      }),
      new URL("http://t/agent"),
    );
    expect(res.status).toBe(200);
    const run = await res.json();
    expect(run.goal).toBe("hello");
    expect(run.status).toBe("completed");
    expect(run.answer).toBe("done");
  });

  test("a goal that hits an unknown tool returns a 400 with the domain error", async () => {
    const { service } = compose({
      script: [{ kind: "tool", tool: { name: "no_such_tool", args: {} } }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent", { method: "POST", ...j({ goal: "x" }) }),
      new URL("http://t/agent"),
    );
    expect(res.status).toBe(400);
    const err = await res.json();
    expect(err.error.code).toBe("UNKNOWN_TOOL");
  });

  test("a malformed goal is a 400 VALIDATION_FAILED", async () => {
    const { service } = compose({
      script: [{ kind: "answer", text: "ok" }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent", {
        method: "POST",
        ...j({ goal: "   " }),
      }),
      new URL("http://t/agent"),
    );
    expect(res.status).toBe(400);
    const err = await res.json();
    expect(err.error.code).toBe("VALIDATION_FAILED");
  });

  test("a non-POST to /agent is a 405", async () => {
    const { service } = compose({
      script: [{ kind: "answer", text: "ok" }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent", { method: "GET" }),
      new URL("http://t/agent"),
    );
    expect(res.status).toBe(405);
  });

  test("an unknown path is a 404", async () => {
    const { service } = compose({
      script: [{ kind: "answer", text: "ok" }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/nothing"),
      new URL("http://t/nothing"),
    );
    expect(res.status).toBe(404);
  });
});

describe("POST /agent/stream (SSE)", () => {
  test("emits step events for tool calls and the answer, then done", async () => {
    const { service, notesService } = compose({
      script: [
        {
          kind: "tool",
          tool: { name: "notes_create", args: { title: "sse-note" } },
        },
        { kind: "answer", text: "created it" },
      ],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent/stream", {
        method: "POST",
        ...j({ goal: "create a note" }),
      }),
      new URL("http://t/agent/stream"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/event-stream");

    // Read the SSE body
    const text = await res.text();
    const lines = text.split("\n");

    // Verify event types
    const events = lines.filter((l) => l.startsWith("event: "));
    expect(events).toContain("event: step");
    expect(events).toContain("event: step");
    expect(events).toContain("event: done");

    // Verify the data payloads
    const datas = lines.filter((l) => l.startsWith("data: "));
    expect(datas.length).toBe(3);

    const step1 = JSON.parse(datas[0].replace("data: ", ""));
    expect(step1.kind).toBe("tool");
    expect(step1.args.title).toBe("sse-note");
    expect(step1.isError).toBe(false);

    const step2 = JSON.parse(datas[1].replace("data: ", ""));
    expect(step2.kind).toBe("answer");
    expect(step2.summary).toBe("created it");

    const done = JSON.parse(datas[2].replace("data: ", ""));
    expect(done.status).toBe("completed");

    // The note was actually created in the shared notes store
    const notes = await notesService.list();
    expect(notes.some((n) => n.title === "sse-note")).toBe(true);
  });

  test("a run that fails still emits a done event with failed status", async () => {
    const { service } = compose({
      script: [{ kind: "tool", tool: { name: "no_such_tool", args: {} } }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent/stream", {
        method: "POST",
        ...j({ goal: "bad goal" }),
      }),
      new URL("http://t/agent/stream"),
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("event: done");
    expect(text).toContain('"status":"failed"');
  });

  test("a non-POST to /agent/stream is a 405", async () => {
    const { service } = compose({
      script: [{ kind: "answer", text: "ok" }],
    });
    const routes = createAgentRoutes({ service, log: () => {} });
    const res = await routes.handle(
      new Request("http://t/agent/stream", { method: "GET" }),
      new URL("http://t/agent/stream"),
    );
    expect(res.status).toBe(405);
  });
});

/* The seam both faces use to pick the agent's adapter from the shared
options. When the options name a postgres store, the seam returns a
postgres adapter — identifiable by the lifecycle the postgres adapter
offers and the json adapter does not. This proves the wiring without
needing a live database; the persistence is already proven by the
adapter's own contract test. */
describe("resolveAgentStorage", () => {
  test("a postgres store resolves to a postgres adapter (has a close)", () => {
    const storage = resolveAgentStorage({
      store: "postgres",
      databaseUrl: "postgres://u:p@localhost:5432/db",
    });
    // the json adapter has no close: the postgres one does.
    expect((storage as { close?: unknown }).close).toBeTypeOf("function");
  });

  test("a json store with no caller dir falls back to 'agent'", async () => {
    // the default home is 'agent'; a run lands in ./agent/&lt;runId&gt;.json
    const run = {
      goal: "a goal",
      status: "completed" as const,
      steps: [AgentStepSchema.parse({ kind: "answer", summary: "done" })],
      answer: "done",
      startedAt: "2026-12-26T12:00:00.000Z",
      finishedAt: "2026-12-26T12:00:00.000Z",
    };
    const storage = resolveAgentStorage({ store: "json" });
    await storage.append("test-run", run);
    const onDisk = JSON.parse(
      readFileSync(join("agent", "test-run.json"), "utf8"),
    );
    expect(onDisk).toEqual(run);
    // clean up the test artifact.
    rmSync("agent", { recursive: true, force: true });
  });
});
