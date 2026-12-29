import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NoteSchema, type NotesService } from "@victor/notes";
import { createServer } from "../index.ts";
import { createNotesRoutes } from "../http/routes.ts";

/**
 * HTTP tests: the domain as a machine sees it. Real Bun server, real JSON
 * store in an ephemeral directory, and nothing but the wire: request in,
 * { code, message, issues } or the entity out. Domain logic is already
 * pinned by the domain suite — these tests pin the adapter itself.
 */
const dir = mkdtempSync(join(tmpdir(), "victor-notes-"));

let base: string;

beforeAll(async () => {
  base = createServer({ dir, port: 0 }); // explicit: the suite never reads ambient env
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

const headers = { "content-type": "application/json" };
const j = (body: unknown) => ({ headers, body: JSON.stringify(body) });

describe("create", () => {
  test("POST /notes creates and returns the note", async () => {
    const res = await fetch(`${base}/notes`, {
      method: "POST",
      ...j({ title: "via http" }),
    });
    expect(res.status).toBe(201);
    const note = await res.json();
    expect(NoteSchema.safeParse(note).success).toBe(true);
    expect(note).toMatchObject({ title: "via http", body: "" });
  });

  test("a blank title is a 400 with the domain's issues", async () => {
    const res = await fetch(`${base}/notes`, {
      method: "POST",
      ...j({ title: "   " }),
    });
    expect(res.status).toBe(400);
    const err = await res.json();
    expect(err.error.code).toBe("VALIDATION_FAILED");
    expect(err.error.issues[0].path).toEqual(["title"]);
  });

  test("a malformed body is a 400 the adapter owns", async () => {
    const res = await fetch(`${base}/notes`, {
      method: "POST",
      headers,
      body: "not json {",
    });
    expect(res.status).toBe(400);
    const err = await res.json();
    expect(err.error.code).toBe("MALFORMED_BODY");
    expect(Array.isArray(err.error.issues)).toBe(true);
  });
});

describe("list and get", () => {
  test("GET /notes lists the stored notes", async () => {
    const res = await fetch(`${base}/notes`);
    expect(res.status).toBe(200);
    const notes = await res.json();
    expect(Array.isArray(notes)).toBe(true);
    expect(notes.some((n: { title: string }) => n.title === "via http")).toBe(
      true,
    );
  });

  test("GET /notes/:id returns one note", async () => {
    const made = await (
      await fetch(`${base}/notes`, { method: "POST", ...j({ title: "one" }) })
    ).json();
    const res = await fetch(`${base}/notes/${made.id}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(made);
  });

  test("a missing id is a 404 NOT_FOUND", async () => {
    const res = await fetch(`${base}/notes/nope`);
    expect(res.status).toBe(404);
    const err = await res.json();
    expect(err.error.code).toBe("NOT_FOUND");
  });
});

describe("update", () => {
  test("PATCH /notes/:id changes the field and re-stamps updatedAt", async () => {
    const made = await (
      await fetch(`${base}/notes`, {
        method: "POST",
        ...j({ title: "old", body: "keep" }),
      })
    ).json();
    const res = await fetch(`${base}/notes/${made.id}`, {
      method: "PATCH",
      ...j({ title: "new" }),
    });
    expect(res.status).toBe(200);
    const updated = await res.json();
    expect(updated.title).toBe("new");
    expect(updated.body).toBe("keep");
    expect(updated.id).toBe(made.id);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(updated.createdAt),
    );
  });

  test("a no-op PATCH is a 400 VALIDATION_FAILED", async () => {
    const made = await (
      await fetch(`${base}/notes`, { method: "POST", ...j({ title: "x" }) })
    ).json();
    const res = await fetch(`${base}/notes/${made.id}`, {
      method: "PATCH",
      ...j({}),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_FAILED");
  });
});

describe("delete", () => {
  test("DELETE removes the note, then GET is 404", async () => {
    const made = await (
      await fetch(`${base}/notes`, { method: "POST", ...j({ title: "bye" }) })
    ).json();
    expect(
      (await fetch(`${base}/notes/${made.id}`, { method: "DELETE" })).status,
    ).toBe(204);
    expect((await fetch(`${base}/notes/${made.id}`)).status).toBe(404);
  });
});

describe("unexpected failures keep the contract and reach the caller", () => {
  test("a 500 is the last resort, and it is reported where the caller chose", async () => {
    const seen: unknown[] = [];
    const boom = async () => {
      throw new Error("storage on fire");
    };
    const broken: NotesService = {
      list: boom,
      get: boom,
      create: boom,
      update: boom,
      delete: boom,
    };
    const routes = createNotesRoutes({
      service: broken,
      log: (err) => seen.push(err),
    });

    const res = await routes.handle(
      new Request("http://notes.test/notes"),
      new URL("http://notes.test/notes"),
    );

    expect(res.status).toBe(500);
    expect((await res.json()).error.code).toBe("INTERNAL");
    expect(seen).toHaveLength(1);
    expect(String(seen[0])).toContain("storage on fire");
  });
});

describe("the port is a deployment choice", () => {
  const withEnv = (value: string | undefined, work: () => void) => {
    const previous = process.env.PORT;
    if (value === undefined) delete process.env.PORT;
    else process.env.PORT = value;
    try {
      work();
    } finally {
      if (previous === undefined) delete process.env.PORT;
      else process.env.PORT = previous;
    }
  };

  test("PORT from the environment is honored", () => {
    withEnv("44781", () => {
      expect(createServer({ store: "memory" })).toBe("http://localhost:44781");
    });
  });

  test("an explicit option wins over PORT", () => {
    withEnv("12345", () => {
      expect(createServer({ store: "memory", port: 0 })).not.toBe(
        "http://localhost:12345",
      );
    });
  });

  test("a PORT that cannot be a port is a startup error", () => {
    withEnv("not-a-port", () => {
      expect(() => createServer({ store: "memory" })).toThrow(/PORT/);
    });
  });
});

describe("the store is the choice, not a leak", () => {
  test("state lives in files behind the seam", async () => {
    const made = await (
      await fetch(`${base}/notes`, {
        method: "POST",
        ...j({ title: "on disk" }),
      })
    ).json();
    const onDisk = JSON.parse(
      readFileSync(join(dir, `${made.id}.json`), "utf8"),
    );
    expect(NoteSchema.safeParse(onDisk).success).toBe(true);
    expect(onDisk).toEqual(made);
  });

  test("a fresh server on the same store resumes — storage is a choice", async () => {
    const resumed = createServer({ dir, port: 0 });
    const notes = await (await fetch(`${resumed}/notes`)).json();
    expect(notes.some((n: { title: string }) => n.title === "on disk")).toBe(
      true,
    );
  });

  test("postgres without a database URL fails loudly at startup", () => {
    const previous = process.env.NOTES_DATABASE_URL;
    delete process.env.NOTES_DATABASE_URL;
    try {
      expect(() => createServer({ store: "postgres" })).toThrow(
        /NOTES_DATABASE_URL/,
      );
    } finally {
      if (previous !== undefined) process.env.NOTES_DATABASE_URL = previous;
    }
  });
});

describe("CORS: a transport choice, not a domain rule", () => {
  const corsBase = createServer({
    store: "memory",
    port: 0,
    corsOrigin: "http://localhost:3001",
  });

  const originHeader = {
    origin: "http://localhost:3001",
    "content-type": "application/json",
  };

  test("an allowed origin gets exactly its own reflection", async () => {
    const res = await fetch(`${corsBase}/notes`, { headers: originHeader });
    expect(res.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:3001",
    );
    expect(res.headers.get("vary")).toBe("origin");
  });

  test("disallowed origins get no CORS headers — not the wildcard, not 200", async () => {
    const res = await fetch(`${corsBase}/notes`, {
      headers: { origin: "https://example.com" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("a preflight is answered with the methods and headers it may use", async () => {
    const res = await fetch(`${corsBase}/notes`, {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:3001",
        "access-control-request-method": "POST",
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:3001",
    );
    expect(
      (res.headers.get("access-control-allow-methods") ?? "")
        .split(",")
        .some((m) => m.trim() === "POST"),
    ).toBe(true);
  });

  test("no origin header (curl, MCP, same-origin): no CORS headers at all", async () => {
    const res = await fetch(`${corsBase}/notes`);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(res.status).toBe(200);
  });

  test("a preflight from a disallowed origin is a 404 — not a 204 the browser will then retry", async () => {
    const res = await fetch(`${corsBase}/notes`, {
      method: "OPTIONS",
      headers: {
        origin: "https://not-allowed.example",
        "access-control-request-method": "POST",
      },
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("failure responses carry the CORS headers too (the browser needs them to read a 400)", async () => {
    const res = await fetch(`${corsBase}/notes/does-not-matter`, {
      headers: originHeader,
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:3001",
    );
  });

  afterAll(() => {
    // The memory server on corsBase keeps its ephemeral port; nothing to clean.
  });
});

// The same choice against a real Postgres: a scratch database, wiped over
// the API before and after, because the table is a shared thing.
const dsn = process.env.NOTES_DATABASE_URL;
if (dsn) {
  describe("the postgres store is a choice too", () => {
    let base: string;

    const wipe = async (url: string) => {
      const notes = (await (await fetch(`${url}/notes`)).json()) as {
        id: string;
      }[];
      for (const note of notes) {
        await fetch(`${url}/notes/${note.id}`, { method: "DELETE" });
      }
    };

    beforeAll(async () => {
      base = createServer({ store: "postgres", databaseUrl: dsn, port: 0 });
      await wipe(base);
    });

    afterAll(async () => {
      await wipe(base);
    });

    test("a note made in one postgres-backed server is read by another", async () => {
      const note = await (
        await fetch(`${base}/notes`, {
          method: "POST",
          ...j({ title: "on the database" }),
        })
      ).json();
      const resumed = createServer({
        store: "postgres",
        databaseUrl: dsn,
        port: 0,
      });
      expect(await (await fetch(`${resumed}/notes/${note.id}`)).json()).toEqual(
        note,
      );
    });
  });
}
