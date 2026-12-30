// `cli/new/verify.ts`
//
// Proof that the new domain works and broke nothing: the repo's tests,
// which now include its own (rules, stores, a round trip over HTTP and
// MCP on a free port), and the web app's typecheck. Real data is never
// touched. Postgres needs a database: `just db-test` covers it.

import { spawnSync } from "node:child_process";
import { join } from "node:path";

export interface Step {
  label: string;
  ok: boolean;
  output: string;
}

export function run(label: string, cmd: string[], cwd: string): Step {
  const r = spawnSync(cmd[0], cmd.slice(1), {
    cwd,
    encoding: "utf8",
    timeout: 120_000,
    // Blank, not unset, so .env cannot fill them back in: with a DB_URL
    // the notes suite empties that database's table.
    env: { ...process.env, AGENT_MODEL: "", DB_URL: "", STORE: "" },
  });
  return {
    label,
    ok: r.status === 0,
    output: `${r.stdout ?? ""}${r.stderr ?? ""}${r.error?.message ?? ""}`,
  };
}

export function* verify(root: string): Generator<Step> {
  // Everything, not only the new files: a domain that breaks another
  // domain's tests is not done.
  yield run("tests", [process.execPath, "test"], root);
  const web = join(root, "web");
  const types = run("web route types", ["bun", "x", "next", "typegen"], web);
  yield types.ok
    ? run("web page typechecks", ["bun", "x", "tsc", "--noEmit"], web)
    : types;
}
