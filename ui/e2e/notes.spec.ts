import { expect, test } from "@playwright/test";

// The list journey: notes are made over the wire, the way a user would,
// and /notes answers with every one of them — each row a real Note, the
// title and the body. The urls are local choices — `just e2e` injects
// both.
const api = (process.env.E2E_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

const stamp = new Date().toISOString();

test("the list shows the notes made over the wire", async ({
  page,
  request,
}) => {
  const made = [
    { title: `e2e alpha ${stamp}`, body: "body of alpha" },
    { title: `e2e bravo ${stamp}`, body: "body of bravo" },
  ];
  for (const note of made) {
    const created = await request.post(`${api}/notes`, { data: note });
    expect(created.status(), "POST /notes").toBe(201);
  }

  await page.goto("/notes");
  await expect(page.getByRole("heading", { name: "Notes" })).toBeVisible();
  for (const note of made) {
    await expect(page.getByText(note.title)).toBeVisible();
    await expect(page.getByText(note.body)).toBeVisible();
  }

  // and the list is a door: each title is an anchor to the note itself,
  // and the note's page is the whole note, with a way back.
  await page.getByRole("link", { name: made[0].title }).click();
  await expect(page).toHaveURL(/\/notes\//);
  await expect(
    page.getByRole("heading", { name: made[0].title }),
  ).toBeVisible();
  await expect(page.getByText(made[0].body)).toBeVisible();
  await page.getByRole("link", { name: "all notes" }).click();
  await expect(page).toHaveURL("/notes");
  await expect(page.getByRole("heading", { name: "Notes" })).toBeVisible();
});
