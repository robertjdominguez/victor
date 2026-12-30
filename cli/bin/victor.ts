#!/usr/bin/env bun
// `victor new <name>` — a working domain, from a spec, with no hand edits.
//
// spec (file or prompts) → plan → write → install → verify. Each step is
// a seam in `cli/new/`; this file is only the command boundary.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Command } from "commander";
import { ZodError } from "zod/v4";
import { plan, write } from "../new/apply";
import { specFromPrompts } from "../new/prompts";
import { resolveRules } from "../new/rules";
import { parseDomainSpec, type DomainSpec } from "../new/spec";
import { run, verify, type Step } from "../new/verify";

const root = join(import.meta.dir, "../..");

const program = new Command();
program.name("victor").description("The Victorian monorepo's toolkit.");

program
  .command("new")
  .description("Create a domain: rules, storage, HTTP, MCP, and a web page.")
  .argument("<name>", "the domain name, plural and kebab-case (e.g. tasks)")
  .option("--spec <file>", "a JSON spec file (instead of the prompts)")
  .action(async (name: string, opts: { spec?: string }) => {
    let spec: DomainSpec;
    if (opts.spec) {
      const raw = JSON.parse(readFileSync(opts.spec, "utf8"));
      spec = parseDomainSpec(resolveRules(raw));
      if (spec.name !== name)
        throw new Error(`the spec is for "${spec.name}", not "${name}"`);
    } else {
      spec = await specFromPrompts(name);
    }

    const changes = await plan(spec, root);
    await write(changes, root);
    for (const path of changes.created.keys()) console.log(`  + ${path}`);
    for (const path of changes.edited.keys()) console.log(`  ~ ${path}`);
    console.log("");

    report(run("install", [process.execPath, "install"], root));
    for (const step of verify(root)) report(step);

    console.log(
      `\n${name} is ready. Run \`just dev\` and \`just web-dev\`, then`,
    );
    console.log(
      `open http://localhost:${process.env.DEV_UI_PORT ?? 3001}/${name}`,
    );
    if (spec.store === "postgres")
      console.log("It is stored in postgres by default: set DB_URL.");
  });

function report({ label, ok, output }: Step) {
  console.log(`  ${ok ? "✓" : "✗"} ${label}`);
  if (ok) return;
  console.error(`\n${output}`);
  console.error("The files are in place. Fix the above, then run this again.");
  process.exit(1);
}

program.parseAsync().catch((err) => {
  const why =
    err instanceof ZodError
      ? err.issues
          .map((i) => [i.path.join("."), i.message].filter(Boolean).join(": "))
          .join("\n  ")
      : err.message;
  console.error(`Nothing was written:\n  ${why}`);
  process.exit(1);
});
