import { expect, test } from "bun:test";
import { NoteSchema, createNotesService } from "@victor/notes";
import { createNotesMemoryStorage } from "@victor/storage";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "./index.ts";

/**
 * The transport layer, tested through the wire — the MCP protocol's
 * wire, in memory: a real client, a real server, no processes. The tour
 * mirrors requests/notes.http: one round trip per operation, and the
 * same failure codes and body shape the HTTP adapter answers with.
 */

type CallResult = {
  content: { type: string; text: string }[];
  isError?: boolean;
};

async function openPair() {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createMcpServer(
    createNotesService({ storage: createNotesMemoryStorage() }),
  );
  const client = new Client({ name: "spike-test", version: "0.1.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return client;
}

function body(result: CallResult): Record<string, unknown> {
  return JSON.parse(result.content[0].text);
}

test("the tool set is the domain's operation set, one-for-one", async () => {
  const client = await openPair();
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name).sort()).toEqual([
    "create",
    "delete",
    "get",
    "list",
    "update",
  ]);
});

test("create, get, list: the happy tour, bodies parse against the contract", async () => {
  const client = await openPair();

  const created = (await client.callTool({
    name: "create",
    arguments: { title: "Spike", body: "Does the contract travel?" },
  })) as CallResult;
  const note = NoteSchema.parse(body(created));

  const fetched = (await client.callTool({
    name: "get",
    arguments: { id: note.id },
  })) as CallResult;
  expect(body(fetched)).toEqual(note);

  const listed = (await client.callTool({ name: "list" })) as CallResult;
  expect(body(listed)).toEqual([note]);
});

test("update changes the note and refuses a change-less call", async () => {
  const client = await openPair();
  const note = NoteSchema.parse(
    body(
      (await client.callTool({
        name: "create",
        arguments: { title: "Before" },
      })) as CallResult,
    ),
  );

  const updated = (await client.callTool({
    name: "update",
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
    name: "update",
    arguments: { id: note.id },
  })) as CallResult;
  expect(empty.isError).toBe(true);
  expect(body(empty).error).toMatchObject({ code: "VALIDATION_FAILED" });
});

test("failures speak the domain's grammar: code, message, issues", async () => {
  const client = await openPair();

  const badTitle = (await client.callTool({
    name: "create",
    arguments: { title: "   " },
  })) as CallResult;
  expect(badTitle.isError).toBe(true);
  expect(body(badTitle).error).toMatchObject({ code: "VALIDATION_FAILED" });

  const missing = (await client.callTool({
    name: "get",
    arguments: { id: "00000000-0000-4000-8000-000000000000" },
  })) as CallResult;
  expect(missing.isError).toBe(true);
  expect(body(missing).error).toMatchObject({ code: "NOT_FOUND" });
});

test("delete removes the note, and its absence is domain grammar too", async () => {
  const client = await openPair();
  const note = NoteSchema.parse(
    body(
      (await client.callTool({
        name: "create",
        arguments: { title: "Doomed" },
      })) as CallResult,
    ),
  );

  const deleted = (await client.callTool({
    name: "delete",
    arguments: { id: note.id },
  })) as CallResult;
  expect(deleted.isError).toBeUndefined();

  const gone = (await client.callTool({
    name: "get",
    arguments: { id: note.id },
  })) as CallResult;
  expect(gone.isError).toBe(true);
  expect(body(gone).error).toMatchObject({ code: "NOT_FOUND" });
});
