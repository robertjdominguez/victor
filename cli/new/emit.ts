// `cli/new/emit.ts`
//
// The files a new domain is made of: path → content. Pure: it reads the
// templates and touches nothing else. Writing is `apply`'s job.

import { namesOf, renderTemplate, specToVars } from "./render";
import type { DomainSpec } from "./spec";

export function emit(spec: DomainSpec): Map<string, string> {
  const vars = specToVars(spec);
  const { name } = namesOf(spec);
  const files: [path: string, template: string][] = [
    [`domains/${name}/package.json`, "package.json"],
    [`domains/${name}/schema.ts`, "schema.ts"],
    [`domains/${name}/entity.ts`, "entity.ts"],
    [`domains/${name}/storage.ts`, "storage-port.ts"],
    [`domains/${name}/error.ts`, "error.ts"],
    [`domains/${name}/service.ts`, "service.ts"],
    [`domains/${name}/index.ts`, "index.ts"],
    [`domains/${name}/service.test.ts`, "service.test.ts"],
    [`storage/memory/${name}.ts`, "storage-memory.ts"],
    [`storage/json/${name}.ts`, "storage-json.ts"],
    [`storage/postgres/${name}.ts`, "storage-postgres.ts"],
    [`storage/${name}.test.ts`, "storage.test.ts"],
    [`server/domains/${name}.ts`, "server-domain.ts"],
    [`server/services/${name}.ts`, "server-service.ts"],
    [`server/http/${name}-routes.ts`, "http-routes.ts"],
    [`server/mcp/${name}.ts`, "mcp.ts"],
    [`server/tests/${name}.test.ts`, "server.test.ts"],
    [`web/src/lib/${name}-api.ts`, "web-api.ts"],
    [`web/src/app/${name}/page.tsx`, "web-page.tsx"],
  ];
  return new Map(files.map(([path, tpl]) => [path, renderTemplate(tpl, vars)]));
}
