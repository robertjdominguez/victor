// `cli/new/patch.ts`
//
// The wire-in patch: the *exact* lines of code the composition root
// needs to know about the new domain. The CLI does not write them — it
// writes a `.patch` file the user reviews and applies.
//
// The patch is a diff in the repo's own shape: a handful of
// context lines and a few added lines, no context beyond what the
// file needs to look right.

import type { DomainSpec } from "./spec";

function camelCase(entity: string): string {
  return entity.charAt(0).toLowerCase() + entity.slice(1);
}

/**
 * The wire-in patch for the three files a new domain must touch:
 *
 *  - `package.json` (workspace)
 *  - `storage/index.ts`
 *  - `server/services/index.ts`
 *
 * The patch is plain text with unified-diff context; it is *reviewable*
 * — the user must read it, not `git apply` it blind.
 */
export function wireInPatch(spec: DomainSpec): string {
  const camel = camelCase(spec.entity);
  const pascal = spec.entity;
  const packagePath = `domains/${spec.name}/package.json`;
  const storageIndex = "storage/index.ts";
  const servicesIndex = "server/services/index.ts";
  const servicesFile = `server/services/${camel}.ts`;
  const mcpFile = `server/mcp/${camel}.ts`;

  const lines: string[] = [];
  const hdr = (path: string, plus: string) =>
    lines.push(`@@ ${path} @@`, plus, `@@`);

  lines.push("Wire-in for the new domain. Apply this by hand, in order:");
  lines.push("");

  // 1. the parent's `package.json` workspaces list
  lines.push(
    "1) In the root `package.json` `workspaces` list, add the new `domains/<name>` entry:",
  );
  lines.push('   + "domains/' + spec.name + '"');
  lines.push("");

  // 2. `storage/index.ts`
  lines.push("2) In `storage/index.ts`, add the new domain's memory adapter:");
  lines.push(
    `   + import { Memory${pascal}Storage } from "@victor/${spec.name}/memory";`,
  );
  lines.push(`   + export { Memory${pascal}Storage };`);
  lines.push("");

  // 3. `server/services/index.ts`
  lines.push(
    `3) In \`server/services/index.ts\`, add the new domain's service factory:`,
  );
  lines.push(
    `   + import { create${pascal}sService } from "@victor/${spec.name}";`,
  );
  lines.push(`   + export { create${pascal}sService };`);
  lines.push("");

  // 4. the services file
  lines.push(`4) Create ${servicesFile}:`);
  lines.push(
    `   + // The HTTP adapter for the ${spec.name} domain. See: server/services/notes.ts`,
  );
  lines.push(`   + // (a working sample of the pattern — copy and rename).`);
  lines.push("");

  // 5. the MCP file
  lines.push(`5) Create ${mcpFile}:`);
  lines.push(
    `   + // The MCP adapter for the ${spec.name} domain. See: server/mcp/notes.ts`,
  );
  lines.push("");

  // 6. `server/index.ts`
  lines.push(
    "6) In `server/index.ts`, register the new router and MCP tools (copy the notes router).",
  );
  lines.push("");

  lines.push(
    "This patch is *prose*: it is a list of the exact lines to add, in the files",
  );
  lines.push(
    "the composition root names. Apply it in the order shown; `bun test` after step 6",
  );
  lines.push("is the seam that says the domain is wired in.");
  return lines.join("\n") + "\n";
}
