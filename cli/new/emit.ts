// `cli/new/emit.ts`
//
// Write the domain's files under `outDir`. The file list is fixed:
// one `package.json`, the domain's `schema.ts`, `entity.ts`,
// `storage.ts`, `service.ts`, `error.ts`, `index.ts`, the memory
// adapter, and the two test files.
//
// `emit` is pure: it reads the spec, renders each template, writes the
// files. It does not run `bun install`, does not run `bun test`, does
// not apply the wire-in patch. (C.4.)

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { renderTemplateName, specToVars } from "./render";
import type { DomainSpec } from "./spec";

/** The file list, in order. The order is the `emit.test.ts` contract. */
const FILE_LIST: ReadonlyArray<{ name: string; path: string }> = [
  { name: "package.json", path: "package.json" },
  { name: "schema.ts", path: "schema.ts" },
  { name: "entity", path: "entity.ts" },
  { name: "storage-port", path: "storage.ts" },
  { name: "service", path: "service.ts" },
  { name: "error", path: "error.ts" },
  { name: "storage-memory", path: "memory.ts" },
  { name: "index", path: "index.ts" },
  { name: "schema.test.ts", path: "schema.test.ts" },
  { name: "service.test.ts", path: "service.test.ts" },
];

const PACKAGE_JSON = (spec: DomainSpec) =>
  JSON.stringify(
    {
      name: `@victor/${spec.name}`,
      version: "0.1.0",
      private: true,
      type: "module",
      exports: { ".": "./index.ts" },
      dependencies: { zod: "^4.0.0" },
    },
    null,
    2,
  ) + "\n";

const TEST_PACKAGE_DEPS = {}; // the domain's tests run with bun test; no extra deps

/**
 * Write the domain's files under `outDir`. Returns the list of files,
 * in the same order as the `FILE_LIST` above. `dryRun` renders
 * everything and returns would-be paths without touching the disk.
 */
export async function emit(
  spec: DomainSpec,
  outDir: string,
  dryRun?: boolean,
): Promise<string[]> {
  const vars = specToVars(spec);
  const dir = join(outDir, "domains", spec.name);
  if (!dryRun) await mkdir(dir, { recursive: true });

  const written: string[] = [];
  for (const f of FILE_LIST) {
    const full = dir + "/" + f.path;
    const content =
      f.name === "package.json"
        ? PACKAGE_JSON(spec)
        : renderTemplateName(f.name, vars);
    if (!dryRun) await writeFile(full, content, "utf8");
    written.push(full);
  }
  return written;
}
