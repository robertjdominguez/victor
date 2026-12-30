import { z } from "zod";

/** A domain contract as a tool's input schema, with this face's wording. */
export function described(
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
export function withId(
  schema: Record<string, unknown>,
  idWording: string,
): Record<string, unknown> {
  return {
    ...schema,
    properties: {
      id: { type: "string", description: idWording },
      ...(schema.properties as Record<string, unknown>),
    },
    required: ["id", ...((schema.required as string[] | undefined) ?? [])],
  };
}
