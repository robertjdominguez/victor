/**
 * Seed the notes store with a small, recognizable starter set.
 *
 * Run with:  bun scripts/seed.ts
 *
 * It composes a NotesService the same way the HTTP face does
 * (via composeOptionsFromEnv → NOTES_STORE / NOTES_DIR /
 * NOTES_DATABASE_URL), lists what's already there, and only
 * creates a seed note if its exact title + body is missing.
 * Re-running after a delete re-creates it; re-running with the
 * seeds present is a no-op.
 *
 * Which store it hits is whichever store the API is running on —
 * pass the same NOTES_STORE (and NOTES_DIR / NOTES_DATABASE_URL)
 * you pass to `just dev` when you run it. In the default dev-setup
 * (just dev → NOTES_STORE=memory) this script's default is wrong;
 * set NOTES_STORE=memory yourself, or run it through `just seed`.
 */
import { createServer, composeOptionsFromEnv, composeNotesService } from "../server/index.ts";

const SEEDS: { title: string; body: string }[] = [
  {
    title: "To be a good neighbor",
    body: "To be a good neighbor… say hello and wave to the people you pass. It's easy who to help — Mr. Burns, who lives by himself and is always in need of a hand up. It's easy to be good — all you need to do is be kind and polite. (Lyrics, The Simpsons theme song.)",
  },
  {
    title: "D’oh!",
    body: "Mmmmmmmmmmmm.... Doohickey. Doohickey. Doohickey. Doohickey...... D’oh!",
  },
  {
    title: "I knew it",
    body: "I KNEW I LEFT SOMETHING IN THE KITCHEN!",
  },
  {
    title: "Mmm, donuts",
    body: "I am not so hot as you, my dear. But I am a certified lover of a donut. It is what it is. Mmmmmmmmmmm…",
  },
  {
    title: "Bart",
    body: "Eat my short!",
  },
];

async function main() {
  const options = composeOptionsFromEnv();
  const service = composeNotesService(options);
  const existing = await service.list();
  const have = new Set(existing.map((n) => n.title));

  let created = 0;
  let skipped = 0;
  for (const seed of SEEDS) {
    if (have.has(seed.title)) {
      skipped += 1;
      console.log(`= ${seed.title}`);
      continue;
    }
    const note = await service.create(seed);
    created += 1;
    console.log(`+ ${note.title}  (${note.id})`);
  }

  console.log(
    `\nseeding done: ${created} created, ${skipped} already present.`,
  );
}

main().catch((err) => {
  console.error("seed failed:", err);
  process.exit(1);
});
