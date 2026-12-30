import { oncePerOptions, type DomainModule } from "../domain.ts";
import { create{{Plural}}Routes } from "../http/{{name}}-routes.ts";
import { register{{Plural}}Tools } from "../mcp/{{name}}.ts";
import { compose{{Plural}}Service } from "../services/{{name}}.ts";

const service = oncePerOptions(compose{{Plural}}Service);

export const {{plural}}: DomainModule = {
  routes: (options, face) =>
    create{{Plural}}Routes({ service: service(options), ...face }),
  tools: (toolset, options) =>
    register{{Plural}}Tools(toolset, service(options)),
};
