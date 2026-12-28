import { defineConfig } from "@playwright/test";

// The ui's end-to-end tests: a journey through the pages, in a real
// browser, against the dev environment.
//
// The urls are local choices, injected as E2E_UI_URL (what the browser
// speaks to) and E2E_API_URL (the wire the specs use to seed data, the
// way a user would) — the tests never know the ports. `just e2e` takes
// care of both.
//
// The artifact is the recording: with video: "on", every run leaves a
// playable video of each journey under test-results/ — that video is
// what a UI PR attaches under its After section (see AGENTS.md).
export default defineConfig({
  testDir: "./e2e",
  outputDir: "test-results",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
  ],
  use: {
    baseURL: process.env.E2E_UI_URL ?? "http://localhost:3001",
    video: "on",
    trace: "retain-on-failure",
  },
});
