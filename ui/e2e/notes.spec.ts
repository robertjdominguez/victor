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
  body: `A note the end-to-end test keeps so the journey has somewhere to walk — and it is the **markdown baseline**: the body a note may carry, and the rendering the web promises for it. Any change that touches the notes pages should keep this journey green.

## The surface it carries

- inline voices: *emphasis*, **bold**, ~~gone~~, and \`a fence in a line\`
- a [link that runs long](https://github.com/example-org/example-repo/issues/1234?milestone=surface-4&session=8f3k2j9x), off the web
- tasks, read not checked

- [x] the index, walked
- [ ] the rest, never checked

1. a step, when a note asks for steps
2. and a second one

\`\`\`sh
just e2e   # the journey that keeps this note honest
\`\`\`

| seam      | proof                    |
| --------- | ------------------------ |
| browser   | a real one, on Playwright |
| recording | test-results, the After section |

> Set off on base — tone, not a bar at the edge.`,
};

async function seedNote(): Promise<{ id: string }> {
  const res = await fetch(`${api}/notes`);
  if (!res.ok) throw new Error(`the api answered ${res.status} at ${api}`);
  const list = (await res.json()) as Array<{ id: string; title: string }>;
  const existing = list.find((note) => note.title === seed.title);
  if (existing) {
    const stored = (await fetch(`${api}/notes/${existing.id}`).then((res) =>
      res.json(),
    )) as { body: string };
    if (stored.body !== seed.body) {
      // The dev store is kept across runs, so a baseline from before the
      // note carried markdown may still be in it. The page speaks PATCH,
      // so the seed rebaselines itself the way a user would.
      const patched = await fetch(`${api}/notes/${existing.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: seed.body }),
      });
      if (!patched.ok)
        throw new Error(`re-baselining answered ${patched.status}`);
    }
    return existing;
  }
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
    // The card teases the body in plain text — a read of what the note
    // says, not its source: the words of the long link are there, its
    // address is not.
    await expect(row).toHaveText(/a link that runs long/);
    await expect(row).not.toHaveText(/example-repo/);
    await dwell();

    // The narrow web: the phone's width, set at the list — the surface
    // that once ran widest, its teaser a word the page must be able to
    // split. Nothing may push the page past the web it reads on.
    await page.setViewportSize({ width: 375, height: 812 });
    const fits = () =>
      page
        .evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        )
        .then((overhang) => expect(overhang).toBeLessThanOrEqual(0));
    await fits();
    await page.waitForTimeout(1400);

    await row.click();

    // The note: the page the list promised — the title, then the body,
    // rendered. Each face of the GFM surface the seed carries is pinned
    // to the element the web owes it: that is the promise these
    // assertions keep.
    await expect(page).toHaveURL(new RegExp(`/notes/${note.id}$`));
    await expect(
      page.getByRole("heading", { name: seed.title, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "The surface it carries",
        level: 2,
      }),
    ).toBeVisible();
    await expect(page.locator("ul li em").first()).toHaveText("emphasis");
    await expect(page.locator("ul li strong").first()).toHaveText("bold");
    await expect(page.locator("ul li del").first()).toHaveText("gone");
    await expect(page.locator("ul li code").first()).toHaveText(
      "a fence in a line",
    );
    await expect(
      page.getByRole("link", { name: "link that runs long" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/example-org/example-repo/issues/1234?milestone=surface-4&session=8f3k2j9x",
    );
    await expect(page.getByRole("checkbox").first()).toBeChecked();
    await expect(page.getByRole("checkbox").last()).not.toBeChecked();
    await expect(page.locator("ol li")).toHaveCount(2);
    await expect(page.locator("pre code")).toHaveText(/just e2e/);
    await expect(page.getByRole("table")).toBeVisible();
    await expect(
      page.getByRole("cell", { name: "a real one, on Playwright" }),
    ).toBeVisible();
    await expect(page.locator("blockquote")).toHaveText(/tone, not a bar/);
    // The note itself, on the narrow web: the long link — a word far past
    // a phone's width — breaks where the page ends, and nothing runs past
    // the web it reads on.
    await fits();
    await expect(
      page.getByRole("link", { name: "link that runs long" }),
    ).toBeInViewport();
    await expect(page.getByRole("link", { name: /All notes/ })).toBeVisible();
    // The body is the showpiece of this change: a longer beat, for the
    // eye and the recording alike.
    await page.waitForTimeout(2600);

    // The wall: an id that is not among the notes says so, plainly.
    await page.goto("/notes/a-note-that-is-not-there");
    await expect(
      page.getByRole("heading", { name: "No such note", exact: true }),
    ).toBeVisible();
    await page.waitForTimeout(1800);
  });
});
