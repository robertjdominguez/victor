import {
  CreateNoteSchema,
  UpdateNoteSchema,
  type CreateInput,
  type NotesService,
  type UpdateInput,
} from "@victor/notes";
import { z } from "zod";
import type { McpToolset } from "../mcp.ts";

/**
 * The notes domain on the MCP face: the same one-for-one, map-don't-
 * decide table as the HTTP routes, over the domain's own contracts.
 *
 * The argument schemas are not described here — they are generated
 * from the domain's input contracts (z.toJSONSchema) and then given the
 * adapter's wording. One source of truth for a shape: the domain's
 * schema speaks it to HTTP, MCP, and every future face alike.
 */

/** The wording for the model: how each field is explained on this face. */
const WORDING = {
  title: "The note's title.",
  body: "The note's body.",
  id: "The note's id.",
  q: "The text to search for. Matches case-insensitively anywhere in the title or the body.",
} as const;

function described(
  contract: z.ZodType,
  wording: Record<string, string> = {},
): Record<string, unknown> {
  const schema = z.toJSONSchema(contract) as unknown as {
    properties?: Record<string, Record<string, unknown>>;
  };
  for (const [field, words] of Object.entries(wording)) {
    const property = schema.properties?.[field];
    if (property) property.description = words;
  }
  return schema;
}

/** Join the transport parameter (id) to a generated contract schema. */
function withId(schema: Record<string, unknown>): Record<string, unknown> {
  return {
    ...schema,
    properties: {
      id: { type: "string", description: WORDING.id },
      ...(schema.properties as Record<string, unknown>),
    },
    required: ["id", ...((schema.required as string[] | undefined) ?? [])],
  };
}

export function registerNotesTools(
  toolset: McpToolset,
  service: NotesService,
): void {
  toolset.register({
    name: "notes_create",
    description:
      "Create a note. The title is required; the body defaults to empty.",
    inputSchema: described(CreateNoteSchema, {
      title: WORDING.title,
      body: WORDING.body,
    }),
    // The MCP protocol does not validate arguments server-side; the
    // domain's service does, against its own contract. The cast is the
    // adapter's declared trust, not a check.
    handle: (args) => service.create(args as CreateInput),
  });

  toolset.register({
    name: "notes_list",
    description: "List all notes, oldest first.",
    inputSchema: { type: "object", properties: {} },
    handle: () => service.list(),
  });

  toolset.register({
    name: "notes_get",
    description: "Fetch a note by id.",
    inputSchema: withId({ type: "object", properties: {} }),
    handle: (args) => service.get(args.id as string),
  });

  toolset.register({
    name: "notes_update",
    description:
      "Change a note's title and/or body. " +
      "At least one must be provided; the other is left as it is.",
    inputSchema: withId(
      described(UpdateNoteSchema, { title: WORDING.title, body: WORDING.body }),
    ),
    handle: (args) => {
      const { id, ...changes } = args;
      return service.update(id as string, changes as UpdateInput);
    },
  });

  toolset.register({
    name: "notes_search",
    description:
      "Find notes that mention a word or phrase, in their title or body, " +
      "case-insensitively. Returns the matches in the list view's order; " +
      "nothing matches, nothing comes back.",
    inputSchema: {
      type: "object",
      properties: { q: { type: "string", description: WORDING.q } },
      required: ["q"],
    },
    handle: (args) => service.search(args.q as string),
  });

  toolset.register({
    name: "notes_delete",
    description: "Delete a note by id. It is gone when this returns.",
    inputSchema: withId({ type: "object", properties: {} }),
    handle: (args) => service.delete(args.id as string),
  });
}
