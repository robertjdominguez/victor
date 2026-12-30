import { request } from "@/lib/api";

/** The browser's view of the {{name}} API; mirrors domains/{{name}}/schema.ts. */
export interface {{Entity}} {
  id: string;
  {{tsEntity}}
}
{{#if create}}

export interface CreateInput {
  {{tsCreate}}
}
{{/if}}
{{#if update}}

export interface UpdateInput {
  {{tsUpdate}}
}
{{/if}}

const at = (id: string) => `/{{name}}/${encodeURIComponent(id)}`;

export const {{plural}}Api = {
  list: () => request<{{Entity}}[]>("/{{name}}"),
  get: (id: string) => request<{{Entity}}>(at(id)),
{{#if create}}
  create: (input: CreateInput) =>
    request<{{Entity}}>("/{{name}}", {
      method: "POST",
      body: JSON.stringify(input),
    }),
{{/if}}
{{#if update}}
  update: (id: string, input: UpdateInput) =>
    request<{{Entity}}>(at(id), {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
{{/if}}
{{#if delete}}
  delete: (id: string) => request<void>(at(id), { method: "DELETE" }),
{{/if}}
};
