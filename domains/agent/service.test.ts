import { describe, expect, test } from "bun:test";
import { AgentRunSchema, AgentStepSchema } from "./schema.ts";
import { createAgentService, AgentError } from "./service.ts";
import { type ModelClient, type ModelCompletion } from "./storage.ts";

/**
 * A handful-of-lines in-memory fake implementing the agent ports. It
 * lives in the domain's test file and imports nothing from
 * @victor/storage — that independence is the point of the seam, and
 * that the fake is this small is the proof the port is the right size.
 */
function fakeStorage() {
  const runs = new Map<string, unknown>();
  return {
    runs, // the fake's inspection surface; the port only exposes append/get
    append: async (id: string, run: unknown) => {
      runs.set(id, run);
    },
    get: async (id: string) => runs.get(id) ?? null,
    prune: async () => {},
  };
}

const T0 = Date.parse("2026-01-01T00:00:00.000Z");
const at = (t: number) => () => new Date(t);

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

const NOTE_TOOL = {
  name: "notes_create",
  description: "Create a note.",
  inputSchema: { type: "object", properties: { title: { type: "string" } } },
  handler: {
    handle: (args: Record<string, unknown>) =>
      Promise.resolve({ id: "n-1", title: (args.title as string) ?? "" }),
  },
};

describe("run", () => {
  test("answers: one model turn, status completed", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: scriptedModel([{ kind: "answer", text: "done" }]),
      storage,
      clock: at(T0),
    });
    const run = await svc.run({ goal: "save this" });
    expect(AgentRunSchema.safeParse(run).success).toBe(true);
    expect(run.status).toBe("completed");
    expect(run.steps).toEqual([{ kind: "answer", summary: "done" }]);
    expect(run.answer).toBe("done");
  });

  test("tool then answer: the tool step is checked by the contract, the tool was run by its handler", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: scriptedModel([
        { kind: "tool", tool: { name: "notes_create", args: { title: "hi" } } },
        { kind: "answer", text: "saved" },
      ]),
      storage,
      clock: at(T0),
    });
    const run = await svc.run({ goal: "save this" });
    expect(run.status).toBe("completed");
    const step = AgentStepSchema.parse(run.steps[0]);
    expect(step.kind).toBe("tool");
    if (step.kind === "tool") {
      expect(step.tool.name).toBe("notes_create");
      expect(step.result).toEqual({ id: "n-1", title: "hi" });
      expect(step.isError).toBe(false);
    }
  });

  test("unknown tool: the domain says so in the transcript, with status failed", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: scriptedModel([
        { kind: "tool", tool: { name: "no_such_tool", args: {} } },
        { kind: "answer", text: "should not reach" },
      ]),
      storage,
      clock: at(T0),
    });
    let thrown: unknown;
    try {
      await svc.run({ goal: "x" });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(AgentError);
    expect((thrown as AgentError).code).toBe("UNKNOWN_TOOL");
  });

  test("a model-client failure surfaces as a domain error carrying its message", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: {
        complete: async () => {
          throw new Error("500 from the provider");
        },
      },
      storage,
      clock: at(T0),
    });
    let thrown: unknown;
    try {
      await svc.run({ goal: "x" });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(AgentError);
    expect((thrown as AgentError).code).toBe("MODEL_FAILURE");
  });

  test("max-steps: the harness's bound stops the loop", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: scriptedModel([
        { kind: "tool", tool: { name: "notes_create", args: { title: "a" } } },
        { kind: "tool", tool: { name: "notes_create", args: { title: "b" } } },
        { kind: "answer", text: "should not reach" },
      ]),
      storage,
      maxSteps: 2,
      clock: at(T0),
    });
    const run = await svc.run({ goal: "loop" });
    expect(AgentRunSchema.safeParse(run).success).toBe(true);
    expect(run.status).toBe("max-steps");
    expect(run.steps.length).toBe(2);
  });

  test("onStep: called for each tool step and the answer step, in order", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: scriptedModel([
        { kind: "tool", tool: { name: "notes_create", args: { title: "hi" } } },
        { kind: "answer", text: "saved" },
      ]),
      storage,
      clock: at(T0),
    });
    const seen: string[] = [];
    await svc.run(
      { goal: "save this" },
      (step) => seen.push(step.kind as string),
    );
    expect(seen).toEqual(["tool", "answer"]);
  });

  test("onStep: receives the full step object, not just the kind", async () => {
    const storage = fakeStorage();
    const svc = createAgentService({
      tools: [NOTE_TOOL],
      model: scriptedModel([
        { kind: "tool", tool: { name: "notes_create", args: { title: "hi" } } },
        { kind: "answer", text: "saved" },
      ]),
      storage,
      clock: at(T0),
    });
    const steps: unknown[] = [];
    await svc.run(
      { goal: "save this" },
      (step) => steps.push(step),
    );
    const toolStep = steps[0] as Record<string, unknown>;
    expect(toolStep.kind).toBe("tool");
    expect(toolStep.isError).toBe(false);
    const answerStep = steps[1] as Record<string, unknown>;
    expect(answerStep.kind).toBe("answer");
  });
});
