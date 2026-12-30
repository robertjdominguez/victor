#!/usr/bin/env bun
// `victor new <name>` — the new-domain CLI.
//
// The full flow: prompt → spec → rules (deterministic or LLM) → render
// → emit → wire-in patch. Each step is a tested seam in `cli/new/`;
// this file is only the command boundary.

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as clack from "@clack/prompts";
import { Command } from "commander";
import { emit } from "../new/emit";
import { wireInPatch } from "../new/patch";
import { rulesFromText } from "../new/rules";
import { specFromPrompts } from "../new/prompts";
import { parseDomainSpec } from "../new/spec";

const program = new Command();
program.name("victor").description("The Victorian monorepo's toolkit.");

program
  .command("new")
  .description("Scaffold a new domain (schema, service, storage, tests).")
  .argument("<name>", "the domain name, kebab-case (e.g. notes)")
  .option(
    "--spec <file>",
    "a JSON spec file (overrides the interactive prompts)",
  )
  .action(async (name: string, opts: { spec?: string }) => {
    const root = process.cwd();

    // 1) spec: from a file, or interactive.
    let spec;
    if (opts.spec) {
      const raw = readFileSync(opts.spec, "utf8");
      spec = parseDomainSpec(JSON.parse(raw));
      clack.intro(`spec read from ${opts.spec}`);
    } else {
      spec = await specFromPrompts();
    }

    // 2) rules: any rule that arrived as a plain-English sentence is
    //    run through the deterministic translator now.
    for (let i = 0; i < spec.rules.length; i++) {
      const raw = (spec.rules[i] as unknown as { raw?: string }).raw;
      if (raw) {
        const translated = rulesFromText(raw);
        if (translated) spec.rules[i] = translated;
      }
    }

    // 3) emit the domain's files under `domains/<name>`.
    const files = await emit(spec, root);
    console.log(`emitted ${files.length} files under domains/${spec.name}/`);

    // 4) the wire-in patch: prose the user reads and applies.
    const patch = wireInPatch(spec);
    const patchPath = join(root, `${spec.name}-wire-in.txt`);
    await writeFile(patchPath, patch, "utf8");
    console.log(`wire-in patch written to ${patchPath}`);

    console.log("");
    console.log("Next:");
    console.log(
      "  1. `just install` (or `bun install`) — the new domain is a workspace",
    );
    console.log("  2. apply the wire-in patch (above, by hand)");
    console.log("  3. `bun test` — the domain's tests run with the rest");
  });

program.parse();
