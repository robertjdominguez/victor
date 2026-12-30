"use client";

import * as React from "react";
{{#if delete}}
import { Trash2 } from "lucide-react";
{{/if}}
import { toast } from "sonner";
{{#if hasButton}}
import { Button } from "@/components/ui/button";
{{/if}}
{{#if create}}
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
{{/if}}
import { describeError } from "@/lib/describe-error";
import * as api from "@/lib/{{name}}-api";

interface Field {
  name: string;
  label: string;
  type: "string" | "uuid" | "date" | "number" | "boolean" | "enum";
  required?: boolean;
  options?: string[];
}
{{#if create}}

const FORM: Field[] = [
  {{formFields}}
];
{{/if}}
{{#if update}}

/** Booleans, changed in place. */
const TOGGLES: Field[] = [
  {{toggleFields}}
];
{{/if}}

/** What a row shows under its first line. */
const DETAILS: Field[] = [
  {{detailFields}}
];

/** {{title}}: the list, and what can be done to it. */
export default function {{Plural}}Page() {
  const [rows, setRows] = React.useState<api.{{Entity}}[] | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    api.{{plural}}Api.list().then(setRows, (err) => setFailure(describeError(err)));
  }, []);

  /** One write at a time; a refusal is a toast, and the list stays true. */
  async function attempt(write: () => Promise<void>) {
    setBusy(true);
    try {
      await write();
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setBusy(false);
    }
  }
{{#if create}}

  function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void attempt(async () => {
      const made = await api.{{plural}}Api.create(readForm(new FormData(form)));
      setRows((all) => [...(all ?? []), made]);
      form.reset();
    });
  }
{{/if}}

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{{title}}</h1>
{{#if create}}

      <form onSubmit={create} className="flex flex-wrap items-end gap-3">
        {FORM.map((field) => (
          <FormField key={field.name} field={field} />
        ))}
        <Button type="submit" disabled={busy || rows === null}>
          Add {{noun}}
        </Button>
      </form>
{{/if}}

      {rows === null ? (
        <p role="status" className="text-sm text-muted-foreground">
          {failure ? `Could not load {{name}}: ${failure}` : "Loading…"}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-4 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{row.{{lead}}}</p>
                <p className="text-xs text-muted-foreground">
                  {DETAILS.map((f) => [f, show(row[f.name as keyof api.{{Entity}}])] as const)
                    .filter(([, value]) => value !== "")
                    .map(([f, value]) => `${f.label}: ${value}`)
                    .join(" · ")}
                </p>
              </div>
{{#if update}}
              {TOGGLES.map((field) => (
                <label key={field.name} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={row[field.name as keyof api.{{Entity}}] as unknown === true}
                    onChange={(event) => {
                      const change = { [field.name]: event.target.checked };
                      void attempt(async () => {
                        const next = await api.{{plural}}Api.update(row.id, change);
                        setRows((all) =>
                          (all ?? []).map((r) => (r.id === next.id ? next : r)),
                        );
                      });
                    }}
                  />
                  {field.label}
                </label>
              ))}
{{/if}}
{{#if delete}}
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                aria-label={`Delete ${row.{{lead}}}`}
                onClick={() =>
                  void attempt(async () => {
                    await api.{{plural}}Api.delete(row.id);
                    setRows((all) => (all ?? []).filter((r) => r.id !== row.id));
                  })
                }
              >
                <Trash2 />
              </Button>
{{/if}}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

const DATE = /^\d{4}-\d\d-\d\dT/;

function show(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "string" && DATE.test(value))
    return new Date(value).toLocaleString();
  return String(value);
}
{{#if create}}

/** The form's strings, as the API's types. A blank field is not sent. */
function readForm(form: FormData): api.CreateInput {
  const input: Record<string, unknown> = {};
  for (const { name, type } of FORM) {
    const raw = String(form.get(name) ?? "").trim();
    if (type === "boolean") input[name] = raw === "on";
    else if (raw === "") continue;
    else if (type === "number") input[name] = Number(raw);
    else if (type === "date") input[name] = new Date(raw).toISOString();
    else input[name] = raw;
  }
  return input as unknown as api.CreateInput;
}

const INPUT_TYPE: Partial<Record<Field["type"], string>> = {
  number: "number",
  date: "datetime-local",
};

function FormField({ field }: { field: Field }) {
  const { name, label, type, required, options } = field;
  const id = `new-${name}`;
  if (type === "boolean")
    return (
      <Label htmlFor={id} className="h-8">
        <input id={id} name={name} type="checkbox" />
        {label}
      </Label>
    );
  return (
    <div className="flex min-w-40 flex-1 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {type === "enum" ? (
        <select
          id={id}
          name={name}
          required={required}
          className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
        >
          {!required && <option value="" />}
          {options?.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <Input
          id={id}
          name={name}
          type={INPUT_TYPE[type] ?? "text"}
          step={type === "number" ? "any" : undefined}
          required={required}
        />
      )}
    </div>
  );
}
{{/if}}
