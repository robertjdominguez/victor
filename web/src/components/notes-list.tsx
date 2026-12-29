"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useNotesStore } from "@/hooks/notes-store";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function NotesList() {
  const { notes, loaded } = useNotesStore();

  if (!loaded)
    return (
      <p className="mx-auto max-w-lg px-4 py-24 text-center text-sm text-muted-foreground">
        Could not reach the notes API. Start it with{" "}
        <code className="font-mono">just dev</code>, then refresh.
      </p>
    );

  if (notes.length === 0) return <NewNoteCta />;

  return (
    <ul className="flex flex-col gap-3 py-2">
      {notes.map((note) => (
        <li key={note.id}>
          <Link href={`/notes/${note.id}`} className="group">
            <Card className="gap-2 py-0">
              <CardHeader>
                <CardTitle className="truncate text-base">
                  {note.title}
                </CardTitle>
                <CardDescription className="text-xs">
                  updated {formatTimestamp(note.updatedAt)}
                </CardDescription>
              </CardHeader>
              {note.body && (
                <p className="px-(--card-spacing) pb-1 text-sm leading-relaxed text-muted-foreground line-clamp-2">
                  {note.body.replace(/\s+/g, " ").slice(0, 200)}
                </p>
              )}
              <CardAction className="absolute end-4 top-4 hidden text-muted-foreground group-hover:flex">
                <FileText strokeWidth={1.5} className="h-4 w-4" />
              </CardAction>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NewNoteDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const { create } = useNotesStore();
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function submit() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    setBusy(true);
    const note = await create({ title: trimmedTitle, body: body.trim() });
    setBusy(false);
    if (note) {
      setTitle("");
      setBody("");
      onOpenChange(false);
      onDone?.();
      router.push(`/notes/${note.id}`);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New note</DialogTitle>
          <DialogDescription>
            A title is the note, even when the body is empty.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="new-note-title">Title</Label>
          <Input
            id="new-note-title"
            placeholder="What is this note about?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submit();
              }
            }}
            autoFocus
          />
          <Label htmlFor="new-note-body">Body</Label>
          <Textarea
            id="new-note-body"
            placeholder="More detail — optional."
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void submit();
              }
            }}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => void submit()}
            disabled={busy || !title.trim()}
          >
            {busy ? "Creating…" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NewNoteCta() {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex flex-col items-center gap-6 py-24">
      <FileText strokeWidth={1} className="h-10 w-10 text-muted-foreground" />
      <div className="flex flex-col items-center gap-2 text-center">
        <h2 className="text-lg font-semibold">No notes yet</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          A note is a title and a body — that is the whole domain. Start with
          the one you have been meaning to write.
        </p>
      </div>
      <Button onClick={() => setOpen(true)}>
        <Plus strokeWidth={2} />
        New note
      </Button>
      <NewNoteDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

export { NewNoteDialog, NewNoteCta };
