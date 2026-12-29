import { describe, expect, test } from "bun:test";
import type { HttpRoutes } from "../http/http-routes.ts";

describe("HttpRoutes", () => {
  test("the registry dispatches by matches() before handle()", async () => {
    const notes: HttpRoutes = {
      domain: "notes",
      matches: (url) =>
        url.pathname === "/notes" || url.pathname.startsWith("/notes/"),
      handle: async (req) => new Response("notes", { status: 200 }),
    };

    const agent: HttpRoutes = {
      domain: "agent",
      matches: (url) =>
        url.pathname === "/agent" || url.pathname.startsWith("/agent/"),
      handle: async () => new Response("agent", { status: 200 }),
    };

    const registry = [notes, agent];

    const dispatch = (req: Request, url: URL) => {
      const route = registry.find((r) => r.matches(url));
      if (!route)
        return new Response("unknown", {
          status: 404,
          headers: { "content-type": "text/plain" },
        });
      return route.handle(req, url);
    };

    const statusRes = (res: Response) => res.status;

    expect(
      statusRes(
        await dispatch(
          new Request("http://x/notes"),
          new URL("http://x/notes"),
        ),
      ),
    ).toBe(200);
    expect(
      await (
        await dispatch(new Request("http://x/notes"), new URL("http://x/notes"))
      ).text(),
    ).toBe("notes");
    expect(
      await (
        await dispatch(
          new Request("http://x/agent", { method: "POST" }),
          new URL("http://x/agent"),
        )
      ).text(),
    ).toBe("agent");
    expect(
      statusRes(
        await dispatch(
          new Request("http://x/nothing"),
          new URL("http://x/nothing"),
        ),
      ),
    ).toBe(404);
    expect(
      await (
        await dispatch(
          new Request("http://x/nothing"),
          new URL("http://x/nothing"),
        )
      ).text(),
    ).toBe("unknown");
  });

  test("a future domain plugs in without touching the dispatcher", async () => {
    const todos: HttpRoutes = {
      domain: "todos",
      matches: (url) =>
        url.pathname === "/todos" || url.pathname.startsWith("/todos/"),
      handle: async () => new Response("todos", { status: 200 }),
    };

    const registry: HttpRoutes[] = [todos];
    const route = registry.find((r) => r.matches(new URL("http://x/todos")));
    expect(route?.domain).toBe("todos");
    expect(
      (
        await route!.handle(
          new Request("http://x/todos"),
          new URL("http://x/todos"),
        )
      ).status,
    ).toBe(200);
    expect(
      await (
        await route!.handle(
          new Request("http://x/todos"),
          new URL("http://x/todos"),
        )
      ).text(),
    ).toBe("todos");
  });
});
