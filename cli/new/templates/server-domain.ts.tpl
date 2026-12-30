import type { DomainModule } from "../domain.ts";
import { create{{Plural}}Routes } from "../http/{{name}}-routes.ts";
import { register{{Plural}}Tools } from "../mcp/{{name}}.ts";
import { compose{{Plural}}Service } from "../services/{{name}}.ts";

export const {{plural}}: DomainModule = {
  routes: (options, face) =>
    create{{Plural}}Routes({ service: compose{{Plural}}Service(options), ...face }),
  tools: (toolset, options) =>
    register{{Plural}}Tools(toolset, compose{{Plural}}Service(options)),
};
