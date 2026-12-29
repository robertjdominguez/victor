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
import { createServer } from "../server/index.ts";
import {
  composeNotesService,
  composeOptionsFromEnv,
} from "../server/services/index.ts";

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
    body: 'I am not so hot as you, my dear. But I am a certified **lover of a donut**. It is what it is. Mmmmmmmmmmm…\n\n### How I know a good donut\n\nA little *method* for a proper donut — here is the SQL behind a Tuesday that went well:\n\n```sql\nSELECT donut.title, donut.glaze, donut.fried_at\nFROM donut\nWHERE donut.quality = \'certified\'\nORDER BY donut.fried_at DESC\nLIMIT 3;\n```\n\nThe Go I wish I could reach for when the glaze slides off:\n\n```go\nfunc (d *Donut) RetainGlaze() error {\n    if d.Cold {\n        return errors.New("glaze will slide off a cold donut")\n    }\n    return d.Reglaze("glossy")\n}\n```\n\nAnd the TypeScript that types the donut, because of course:\n\n```ts\ninterface Donut {\n  title: string;\n  glaze: "glossy" | "sticky" | "sliding-off";\n  quality: "certified" | "masquerading";\n  friedAt: number;\n}\n\nfunction score(d: Donut): number {\n  switch (d.quality) {\n    case "certified":\n      return 10;\n    default:\n      return 0;\n  }\n}\n```\n\n| quality | score |\n| ------- | ----- |\n| warm | 10/10 |\n| cold | 3/10 |\n| plain bagel, masquerading | 0/10 |\n\n> Mmmmmmmmmmm…',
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
