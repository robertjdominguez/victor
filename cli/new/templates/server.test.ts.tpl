import { expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../index.ts";
import { createMcpServer } from "../mcp.ts";

const ORIGIN = "http://ui.test";
const NOWHERE = "00000000-0000-4000-8000-ffffffffffff";
const base = createServer({ store: "memory", port: 0, corsOrigin: ORIGIN });

const call = (method: string, path = "", body?: unknown) =>
  fetch(`${base}/{{name}}${path}`, {
    method,
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
{{#if create}}

const input = (n: number) => ({
  {{createSample}}
});
{{/if}}
{{#if update}}

const changes = (n: number) => ({
  {{updateSample}}
});
{{/if}}

test("{{name}} is mounted, and a browser may call it", async () => {
  const preflight = await call("OPTIONS");
  expect(preflight.status).toBe(204);
  const res = await call("GET");
  expect(res.status).toBe(200);
  expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
  expect(await res.json()).toEqual([]);
});

test("failures are well-formed", async () => {
  expect((await call("GET", `/${NOWHERE}`)).status).toBe(404);
  const res = await call("PUT");
  expect(res.status).toBe(405);
  expect((await res.json()).error.code).toBe("METHOD_NOT_ALLOWED");
});
{{#if create}}

test("a {{noun}}'s life over HTTP", async () => {
  expect((await call("POST", "", { nonsense: 1 })).status).toBe(400);
  const res = await call("POST", "", input(1));
  expect(res.status).toBe(201);
  const made = await res.json();
  expect(made).toMatchObject(input(1));
  expect(await (await call("GET", `/${made.id}`)).json()).toEqual(made);
{{/if}}
{{#if testUpdate}}
  const updated = await call("PATCH", `/${made.id}`, changes(2));
  expect(updated.status).toBe(200);
  expect(await updated.json()).toMatchObject(changes(2));
{{/if}}
{{#if testDelete}}
  expect((await call("DELETE", `/${made.id}`)).status).toBe(204);
  expect((await call("GET", `/${made.id}`)).status).toBe(404);
{{/if}}
{{#if create}}
});
{{/if}}

test("the same domain over MCP", async () => {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "{{name}}-test", version: "0.1.0" });
  const server = createMcpServer({ store: "memory" });
  await Promise.all([server.connect(theirs), client.connect(ours)]);

  const names = (await client.listTools()).tools.map((t) => t.name);
  expect(names).toContain("{{table}}_list");
{{#if create}}
  const made = await client.callTool({
    name: "{{table}}_create",
    arguments: input(1),
  });
  expect(made.isError).toBeFalsy();
{{/if}}
  const listed = await client.callTool({ name: "{{table}}_list", arguments: {} });
  expect(listed.isError).toBeFalsy();
  await client.close();
});
