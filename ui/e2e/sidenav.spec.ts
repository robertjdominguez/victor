import { test, expect } from "@playwright/test";

// The sidenav on the narrow web, end to end: the rail sleeps
// off-canvas, the toggle summons it, navigation closes it, and the
// brand is the way home. In a real browser, at a phone's width.
//
// The video of this run is the artifact (a PR's After section), and
// the assertions are what keep the run stable — so the dwell exists
// for the eye, not for the test: a beat on each screen, long enough
// to read it. This file speaks to the web at a phone's width: the
// viewport is a test option, and the recording follows the viewport
// the context is born with, so the page is the whole frame, not a
// column of it.
test.use({ viewport: { width: 430, height: 860 } });

test.describe("the sidenav on a narrow web", () => {
  test("summons the rail, walks to the notes, and returns home", async ({
    page,
  }) => {
    const dwell = () => page.waitForTimeout(1400);

    // Home: the topbar names what the stage shows — Victor — and the
    // rail waits off-canvas, not yet spoken for.
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Victor" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await dwell();

    // The toggle summons the rail: expanded, and the section it
    // promises is readable in it.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const notes = page.getByRole("link", { name: "Notes", exact: true });
    await expect(notes).toBeVisible();
    await dwell();

    // Choosing the notes serves the rail's purpose: it closes with
    // the route, and the topbar comes to name the new section.
    await notes.click();
    await expect(page).toHaveURL(new RegExp("/notes$"));
    await expect(
      page.getByRole("heading", { name: "Notes", exact: true }),
    ).toBeVisible();
    const back = page.getByRole("button", { name: "Notes" });
    await expect(back).toHaveAttribute("aria-expanded", "false");
    await dwell();

    // And home is a row, not a place: the rail summoned once more
    // holds the brand, and the brand returns to the index.
    await back.click();
    await expect(back).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("link", { name: "Victor", exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/$"));
    await expect(page.getByRole("button", { name: "Victor" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await dwell();
  });
});
