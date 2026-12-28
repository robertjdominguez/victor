import { test, expect } from "@playwright/test";

// The notes journey, end to end: the index, the list, a note, and the
// not-found wall. In a real browser, against the dev environment.
//
// The specs keep the store honest the way a user would: a seed note is
// created-or-found over the same wire the pages speak (E2E_API_URL),
// which is also the baseline "before" for any UI change to come.
const api = process.env.E2E_API_URL ?? "http://localhost:3000";

const seed = {
  title: "E2E baseline note",
  body: "A note the end-to-end test keeps so the journey has somewhere to walk. Any change that touches the notes pages should keep this whole journey green — and its video is the PR's After section.",
};

async function seedNote(): Promise<{ id: string }> {
  const res = await fetch(`${api}/notes`);
  if (!res.ok) throw new Error(`the api answered ${res.status} at ${api}`);
  const list = (await res.json()) as Array<{ id: string; title: string }>;
  const existing = list.find((note) => note.title === seed.title);
  if (existing) return existing;
  const created = await fetch(`${api}/notes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(seed),
  });
  if (!created.ok) throw new Error(`seeding answered ${created.status}`);
  return (await created.json()) as { id: string };
}

test.describe("the notes journey", () => {
  test("starts at the index, walks the list to a note, and finds the not-found wall", async ({
    page,
  }) => {
    // The video of this run is the artifact (a PR's After section), and
    // the assertions are what keep the run stable — so the recording
    // would otherwise flash through every screen. The dwell exists for
    // the eye, not for the test: a beat on each screen, long enough to
    // read it.
    const dwell = () => page.waitForTimeout(1500);

    const note = await seedNote();

    // The index: the ui is a small set of domains, and notes is one of
    // them, linked as a card.
    await page.goto("/");
    const indexCard = page
      .locator("a.card")
      .filter({ hasText: /Free-form notes/ });
    await expect(indexCard).toBeVisible();
    await dwell();

    // The list: the seed note is among them, as the card that is its link.
    await page.goto("/notes");
    await expect(
      page.getByRole("heading", { name: "Notes", exact: true }),
    ).toBeVisible();
    const row = page.locator("a.card").filter({ hasText: seed.title });
    await expect(row).toBeVisible();
    await dwell();
    await row.click();

    // The note: the page the list promised — title, then body.
    await expect(page).toHaveURL(new RegExp(`/notes/${note.id}$`));
    await expect(
      page.getByRole("heading", { name: seed.title, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(seed.body)).toBeVisible();
    await expect(page.getByRole("link", { name: /All notes/ })).toBeVisible();
    await dwell();

    // The wall: an id that is not among the notes says so, plainly.
    await page.goto("/notes/a-note-that-is-not-there");
    await expect(
      page.getByRole("heading", { name: "No such note", exact: true }),
    ).toBeVisible();
    await page.waitForTimeout(1800);
  });
});
