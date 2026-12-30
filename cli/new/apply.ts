// `cli/new/apply.ts`
//
// Put a new domain in the tree: its own files, plus the lines that wire
// it into the storage, server, and web registries. Everything is computed
// and checked first; the disk is touched only when the whole plan holds,
// so a refusal leaves the tree as it was. Running it again with the same
// spec changes nothing.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { format } from "prettier";
import { emit } from "./emit";
import { namesOf } from "./render";
import type { DomainSpec } from "./spec";

export interface Plan {
  created: Map<string, string>;
  edited: Map<string, string>;
}

type Edit = (text: string) => string;

const read = (root: string, path: string) =>
  readFile(join(root, path), "utf8").catch((err) => {
    if (err.code === "ENOENT") return undefined;
    throw err;
  });

/**
 * Add an entry to the list a registry ends with. `key` is how an entry
 * already there is known, however prettier has laid it out.
 */
const addEntry =
  (entry: string, key: RegExp): Edit =>
  (text) => {
    if (key.test(text)) return text;
    const end = /([[,]?)\s*\];\s*$/;
    if (!end.test(text)) throw new Error("it does not end with a list");
    return text.replace(end, (_m, last) => `${last || ","}\n${entry}\n];\n`);
  };

/** Add an import after the last one-line import. */
const addImport =
  (line: string): Edit =>
  (text) => {
    if (text.includes(line)) return text;
    const all = text.split("\n");
    const at = all.findLastIndex((l) => /^import .* from ".*";$/.test(l));
    if (at < 0) throw new Error("no import to follow");
    all.splice(at + 1, 0, line);
    return all.join("\n");
  };

const append =
  (line: string): Edit =>
  (text) =>
    text.split("\n").includes(line)
      ? text
      : `${text.replace(/\n*$/, "\n")}${line}\n`;

const addDependency =
  (name: string): Edit =>
  (text) => {
    const pkg = JSON.parse(text);
    pkg.dependencies = { ...pkg.dependencies, [name]: "*" };
    return JSON.stringify(pkg, null, 2) + "\n";
  };

/** Registries, which the core leaves alone, and the two manifests. */
function wiring(spec: DomainSpec): Record<string, Edit[]> {
  const { name, plural, title } = namesOf(spec);
  const pkg = `@victor/${name}`;
  return {
    "storage/package.json": [addDependency(pkg)],
    "server/package.json": [addDependency(pkg)],
    "storage/domains.ts": ["memory", "json", "postgres"].map((tech) =>
      append(`export * from "./${tech}/${name}.ts";`),
    ),
    "server/domains.ts": [
      addImport(`import { ${plural} } from "./domains/${name}.ts";`),
      addEntry(`${plural},`, new RegExp(`[[\\s]${plural}[,\\]]`)),
    ],
    "web/src/domains.ts": [
      addEntry(
        `{ title: ${JSON.stringify(title)}, href: "/${name}" },`,
        new RegExp(`href: "/${name}"`),
      ),
    ],
  };
}

export async function plan(spec: DomainSpec, root: string): Promise<Plan> {
  const created = new Map<string, string>();
  const edited = new Map<string, string>();

  for (const [path, raw] of emit(spec)) {
    const text = await format(raw, { filepath: path, printWidth: 80 });
    const current = await read(root, path);
    if (current === text) continue;
    if (current !== undefined)
      throw new Error(
        `${path} already exists and is different; not touching it`,
      );
    created.set(path, text);
  }
  for (const [path, edits] of Object.entries(wiring(spec))) {
    const current = await read(root, path);
    if (current === undefined) throw new Error(`${path} is missing`);
    try {
      const wired = edits.reduce((text, edit) => edit(text), current);
      const next = await format(wired, { filepath: path, printWidth: 80 });
      if (next !== current) edited.set(path, next);
    } catch (err) {
      throw new Error(`cannot wire ${path}: ${(err as Error).message}`);
    }
  }
  return { created, edited };
}

export async function write({ created, edited }: Plan, root: string) {
  for (const [path, text] of [...created, ...edited]) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
}
