import { expect, test } from "@playwright/test";

// The home journey: a note is made over the wire, the way a user would
// (a POST to /notes, not a seed into a store), and the home answers
// with it. The urls are local choices — `just e2e` injects both.
const api = (process.env.E2E_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

test("the home shows a note made over the wire", async ({ page, request }) => {
  const title = `e2e ${new Date().toISOString()}`;
  const created = await request.post(`${api}/notes`, {
    data: { title, body: "" },
  });
  expect(created.status(), "POST /notes").toBe(201);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Victor" })).toBeVisible();
  await expect(page.getByText(title)).toBeVisible();
});
