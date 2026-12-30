import { expect, test } from "bun:test";
import { NoteSchema } from "@victor/notes";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { bindToolset, createMcpServer, createToolset } from "../mcp.ts";

/**
 * The transport layer, tested through the wire — the MCP protocol's
 * wire, in memory: a real client, a real server, no processes. The tour
 * mirrors requests/notes.http: one round trip per operation, and the
 * same failure codes and body shape the HTTP adapter answers with.
 *
 * One storage, one service, two faces: this is the same promise the
 * HTTP suite makes in server.test.ts, spoken over the protocol an agent
 * client speaks.
 */

type CallResult = {
  content: { type: string; text: string }[];
  isError?: boolean;
};

function face(options = {}): ReturnType<typeof createMcpServer> {
  return createMcpServer({ store: "memory", ...options });
}

async function openPair(server: ReturnType<typeof face>) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "mcp-test", version: "0.1.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return client;
}

function body(result: CallResult): Record<string, unknown> {
  return JSON.parse(result.content[0].text);
}

test("the tool set is the domain's operation set, namespaced one-for-one", async () => {
  const client = await openPair(face());
  const { tools } = await client.listTools();
  const notes = tools.map((tool) => tool.name).filter((n) => /^notes_/.test(n));
  expect(notes.sort()).toEqual([
    "notes_create",
    "notes_delete",
    "notes_get",
    "notes_list",
    "notes_search",
    "notes_update",
  ]);
});

test("the argument schemas are the domain's contracts, generated", async () => {
  const client = await openPair(face());
  const { tools } = await client.listTools();
  const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));

  // The title rule travels from the contract to the wire: required for
  // a create, non-empty, and the body's optionality likewise.
  expect(byName["notes_create"].inputSchema).toMatchObject({
    required: ["title"],
    properties: {
      title: { type: "string", minLength: 1 },
      body: { type: "string" },
    },
  });

  // The update stays partial — "at least one field" is a service rule,
  // so the wire schema must not claim either field required — and the
  // id joins without displacing the contract's fields.
  expect(byName["notes_update"].inputSchema).toMatchObject({
    required: ["id"],
    properties: {
      id: { type: "string" },
      title: { type: "string", minLength: 1 },
      body: { type: "string" },
    },
  });
  expect(byName["notes_update"].inputSchema.required).toEqual(["id"]);
});

test("create, get, list: the happy tour, bodies parse against the contract", async () => {
  const client = await openPair(face());

  const created = (await client.callTool({
    name: "notes_create",
    arguments: { title: "Persisted", body: "Does the contract travel?" },
  })) as CallResult;
  const note = NoteSchema.parse(body(created));

  const fetched = (await client.callTool({
    name: "notes_get",
    arguments: { id: note.id },
  })) as CallResult;
  expect(body(fetched)).toEqual(note);

  const listed = (await client.callTool({ name: "notes_list" })) as CallResult;
  expect(body(listed)).toEqual([note]);
});

test("update changes the note and refuses a change-less call", async () => {
  const client = await openPair(face());
  const note = NoteSchema.parse(
    body(
      (await client.callTool({
        name: "notes_create",
        arguments: { title: "Before" },
      })) as CallResult,
    ),
  );

  const updated = (await client.callTool({
    name: "notes_update",
    arguments: { id: note.id, title: "After" },
  })) as CallResult;
  expect(body(updated)).toEqual(
    NoteSchema.parse({
      ...note,
      title: "After",
      updatedAt: body(updated).updatedAt,
    }),
  );

  const empty = (await client.callTool({
    name: "notes_update",
    arguments: { id: note.id },
  })) as CallResult;
  expect(empty.isError).toBe(true);
  expect(body(empty).error).toMatchObject({ code: "VALIDATION_FAILED" });
});

test("failures speak the domain's grammar: code, message, issues", async () => {
  const client = await openPair(face());

  const badTitle = (await client.callTool({
    name: "notes_create",
    arguments: { title: "   " },
  })) as CallResult;
  expect(badTitle.isError).toBe(true);
  expect(body(badTitle).error).toMatchObject({ code: "VALIDATION_FAILED" });

  const missing = (await client.callTool({
    name: "notes_get",
    arguments: { id: "00000000-0000-4000-8000-000000000000" },
  })) as CallResult;
  expect(missing.isError).toBe(true);
  expect(body(missing).error).toMatchObject({ code: "NOT_FOUND" });
});

test("notes_search finds a word in title or body, case-insensitively; empty query is a refusal", async () => {
  const client = await openPair(face());
  const ids = [] as string[];
  for (const title of ["Mmm, donuts", "Standing orders", "Groceries"]) {
    const n = NoteSchema.parse(
      body(
        (await client.callTool({
          name: "notes_create",
          arguments: { title, body: "coffee, " + title.toLowerCase() },
        })) as CallResult,
      ),
    );
    ids.push(n.id);
  }

  // Finds by body (lower-case), across the corpus.
  const hit = (await client.callTool({
    name: "notes_search",
    arguments: { q: "coffee" },
  })) as CallResult;
  expect(hit.isError).toBeUndefined();
  const matches = body(hit) as { id: string }[];
  expect(matches).toHaveLength(3);

  // Finds by title, case-insensitively, and only the one that matches.
  const one = (await client.callTool({
    name: "notes_search",
    arguments: { q: "DONUTS" },
  })) as CallResult;
  expect((body(one) as { id: string }[]).map((n) => n.id)).toEqual([ids[0]]);

  // Nothing matches, nothing comes back — a state, not an error.
  const none = (await client.callTool({
    name: "notes_search",
    arguments: { q: "zzz-no-such-note" },
  })) as CallResult;
  expect(none.isError).toBeUndefined();
  expect(body(none)).toEqual([]);

  // The empty-query refusal is the domain's VALIDATION_FAILED, as on HTTP.
  const empty = (await client.callTool({
    name: "notes_search",
    arguments: { q: "" },
  })) as CallResult;
  expect(empty.isError).toBe(true);
  expect(body(empty).error).toMatchObject({ code: "VALIDATION_FAILED" });
});

test("delete removes the note, and its absence is domain grammar too", async () => {
  const client = await openPair(face());
  const note = NoteSchema.parse(
    body(
      (await client.callTool({
        name: "notes_create",
        arguments: { title: "Doomed" },
      })) as CallResult,
    ),
  );

  const deleted = (await client.callTool({
    name: "notes_delete",
    arguments: { id: note.id },
  })) as CallResult;
  expect(deleted.isError).toBeUndefined();

  const gone = (await client.callTool({
    name: "notes_get",
    arguments: { id: note.id },
  })) as CallResult;
  expect(gone.isError).toBe(true);
  expect(body(gone).error).toMatchObject({ code: "NOT_FOUND" });
});

test("an unknown tool answers in the same failure grammar", async () => {
  const client = await openPair(face());
  const unknown = (await client.callTool({
    name: "notes_frobnicate",
  })) as CallResult;
  expect(unknown.isError).toBe(true);
  expect(body(unknown).error).toMatchObject({ code: "UNKNOWN_TOOL" });
});

/* The protocol core, tested directly (no domain involved): the rules a
   future domain inherits just by registering. */

test("a domain's error contract travels intact from any registered tool", async () => {
  const toolset = createToolset();
  toolset.register({
    name: "demo_break",
    description: "fails with a domain-shaped error",
    inputSchema: { type: "object", properties: {} },
    handle: () => {
      const err = new Error("demo failure");
      err.name = "DemoError";
      (err as { code: string }).code = "NOT_FOUND";
      (err as { toJSON: () => unknown }).toJSON = () => ({
        error: {
          code: "NOT_FOUND",
          message: "demo failure",
          issues: [],
        },
      });
      throw err;
    },
  });
  const client = await openPair(bindToolset(toolset));
  const result = (await client.callTool({
    name: "demo_break",
  })) as CallResult;
  expect(result.isError).toBe(true);
  expect(body(result).error).toMatchObject({ code: "NOT_FOUND" });
});

test("an unexpected failure goes to the log sink and answers INTERNAL", async () => {
  const toolset = createToolset();
  toolset.register({
    name: "demo_explode",
    description: "dies without a contract",
    inputSchema: { type: "object", properties: {} },
    handle: () => {
      throw new Error("no idea");
    },
  });
  const seen: unknown[] = [];
  const client = await openPair(
    bindToolset(toolset, { log: (e) => seen.push(e) }),
  );
  const result = (await client.callTool({
    name: "demo_explode",
  })) as CallResult;
  expect(result.isError).toBe(true);
  expect(body(result).error).toMatchObject({ code: "INTERNAL" });
  expect(seen).toHaveLength(1);
});

test("a duplicate tool name is a composition error, not a runtime surprise", () => {
  const toolset = createToolset();
  toolset.register({
    name: "demo",
    description: "first",
    inputSchema: { type: "object", properties: {} },
    handle: () => 1,
  });
  expect(() =>
    toolset.register({
      name: "demo",
      description: "second — two domains must not share a tool name",
      inputSchema: { type: "object", properties: {} },
      handle: () => 2,
    }),
  ).toThrow(/collision/);
});
