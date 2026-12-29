"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useNotesStore } from "@/hooks/notes-store";
import { describeError } from "@/lib/describe-error";

export function NoteDetail({ id }: { id: string }) {
  const store = useNotesStore();
  const router = useRouter();
  const note = store.byId(id);

  const [title, setTitle] = React.useState(note?.title ?? "");
  const [body, setBody] = React.useState(note?.body ?? "");
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // When the store's note changes underneath us and the form is
  // pristine (no typing yet), follow it. If the user had typed, the
  // store moving would silently overwrite their work — we would have
  // to surface that, which is a separate concern (optimistic UI is a
  // later commit). For now: re-seed only when pristine.
  React.useEffect(() => {
    if (!dirty && note) {
      setTitle(note.title);
      setBody(note.body);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id, note?.title, note?.body]);

  if (!note) return null; // the gate above renders the "not found" instead
  // alias: TS flow analysis does not carry `note`'s non-null through
  // closures, so name it once after the guard.
  const n = note;

  async function save() {
    const t = title.trim();
    if (!t) {
      toast.error("title — a note needs a title");
      return;
    }
    setSaving(true);
    try {
      await store.update(id, { title: t, body: body.trim() });
      setDirty(false);
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete “${n.title}”? This is permanent.`)) return;
    const ok = await store.remove(id);
    if (ok) router.push("/");
  }

  const pristine = title === n.title && body === n.body;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-6">
      <header className="flex items-center justify-between gap-4 py-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/")}>
          <ArrowLeft strokeWidth={2} className="mr-1" />
          All notes
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={() => void remove()}
        >
          <Trash2 strokeWidth={1.75} className="mr-1" />
          Delete
        </Button>
      </header>

      <Card className="gap-5">
        <CardHeader className="grid-rows-[auto_auto] gap-1">
          <Label className="sr-only" htmlFor="note-title">
            Title
          </Label>
          <Input
            id="note-title"
            aria-label="Title"
            className="h-auto border-none bg-transparent px-0 text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
            value={title}
            placeholder="Title"
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
          />
          <CardDescription>
            created{" "}
            {new Date(n.createdAt).toLocaleString("en-US", { timeZone: "UTC" })}
            {dirty && !pristine && " — unsaved changes"}
          </CardDescription>
        </CardHeader>

        <div className="flex flex-col gap-1 px-(--card-spacing) pb-2">
          <Label className="sr-only" htmlFor="note-body">
            Body
          </Label>
          <Textarea
            id="note-body"
            aria-label="Body"
            className="min-h-[240px] resize-y text-base leading-relaxed"
            value={body}
            placeholder="More detail — optional."
            onChange={(e) => {
              setBody(e.target.value);
              setDirty(true);
            }}
          />
        </div>

        <CardFooter className="justify-end gap-2">
          <Button
            variant="ghost"
            disabled={saving || !dirty}
            onClick={() => {
              setTitle(n.title);
              setBody(n.body);
              setDirty(false);
            }}
          >
            Discard
          </Button>
          <Button disabled={saving || !dirty} onClick={() => void save()}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
