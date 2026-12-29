import { test, expect } from "bun:test";
import { createNotesService } from "@victor/notes";
import { createNotesMemoryStorage } from "../../storage/memory/notes.ts";
import { createNotesRoutes } from "../http/routes.ts";

test("GET /notes/search?q=donut finds it", async () => {
  const service = createNotesService({ storage: createNotesMemoryStorage() });
  const routes = createNotesRoutes({ service, log: () => {} });

  await service.create({
    title: "Mmm, donuts",
    body: "The shop by the corner.",
  });
  await service.create({
    title: "Groceries",
    body: "eggs, milk, and a few apples",
  });

  const res = await routes.handle(
    new Request("http://x/notes/search?q=donut", { method: "GET" }),
    new URL("http://x/notes/search?q=donut"),
  );
  expect(res.status).toBe(200);
  const body = await res.json();
  console.log("envelope:", JSON.stringify(body));
  expect(body.count).toBe(1);
  expect(body.query).toBe("donut");
  expect(body.notes[0].title).toBe("Mmm, donuts");
});

test("empty q -> 400 VALIDATION_FAILED", async () => {
  const service = createNotesService({ storage: createNotesMemoryStorage() });
  const routes = createNotesRoutes({ service, log: () => {} });
  const res = await routes.handle(
    new Request("http://x/notes/search", { method: "GET" }),
    new URL("http://x/notes/search"),
  );
  console.log("empty-q status:", res.status);
  const body = await res.json();
  console.log("empty-q body:", JSON.stringify(body));
  expect(res.status).toBe(400);
  expect(body.error.code).toBe("VALIDATION_FAILED");
});

test("non-GET -> 405", async () => {
  const service = createNotesService({ storage: createNotesMemoryStorage() });
  const routes = createNotesRoutes({ service, log: () => {} });
  const res = await routes.handle(
    new Request("http://x/notes/search", { method: "POST" }),
    new URL("http://x/notes/search"),
  );
  expect(res.status).toBe(405);
});
