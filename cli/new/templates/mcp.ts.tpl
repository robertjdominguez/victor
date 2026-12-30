import * as contract from "@victor/{{name}}";
import type { McpToolset } from "../mcp.ts";
import { described, withId } from "./schema.ts";

/** How each field is explained to the model. */
const WORDING = {
  {{wording}}
};
const ID = "The {{noun}}'s id.";

const NO_ARGS = { type: "object", properties: {} };

/** {{title}} as tools. Input schemas come from the domain's contracts. */
export function register{{Plural}}Tools(
  toolset: McpToolset,
  service: contract.{{Plural}}Service,
): void {
  toolset.register({
    name: "{{table}}_list",
    description: "List every {{noun}}, oldest first.",
    inputSchema: NO_ARGS,
    handle: () => service.list(),
  });

  toolset.register({
    name: "{{table}}_get",
    description: "Fetch one {{noun}} by id.",
    inputSchema: withId(NO_ARGS, ID),
    handle: (args) => service.get(args.id as string),
  });
{{#if create}}

  toolset.register({
    name: "{{table}}_create",
    description: "Create one {{noun}}.",
    inputSchema: described(contract.Create{{Entity}}Schema, WORDING),
    handle: (args) => service.create(args as contract.CreateInput),
  });
{{/if}}
{{#if update}}

  toolset.register({
    name: "{{table}}_update",
    description:
      "Change one {{noun}}. Send at least one field; the rest stay as they are.",
    inputSchema: withId(described(contract.Update{{Entity}}Schema, WORDING), ID),
    handle: ({ id, ...changes }) =>
      service.update(id as string, changes as contract.UpdateInput),
  });
{{/if}}
{{#if delete}}

  toolset.register({
    name: "{{table}}_delete",
    description: "Delete one {{noun}} by id. It is gone when this returns.",
    inputSchema: withId(NO_ARGS, ID),
    handle: (args) => service.delete(args.id as string),
  });
{{/if}}
}
