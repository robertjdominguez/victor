import * as React from "react";
import { ArrowRight, FileText } from "lucide-react";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Button } from "@/components/ui/button";
import type { Note } from "@/lib/notes-api";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function NoteRow({ note }: { note: Note }) {
  const open = () => window.location.assign(`/notes/${note.id}`);
  return (
    <Item size="default">
      <ItemMedia variant="icon" className="text-muted-foreground">
        <FileText strokeWidth={1.5} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{note.title}</ItemTitle>
        <ItemDescription className="pt-0 text-xs">
          {formatTimestamp(note.updatedAt)}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            open();
          }}
          aria-label={`Open note: ${note.title}`}
          className="group/cursor cursor-pointer"
        >
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 ease-out group-hover/cursor:translate-x-0.5" />
        </Button>
      </ItemActions>
    </Item>
  );
}

export function NoteRowList({ notes }: { notes: Note[] }) {
  return (
    <ItemGroup className="gap-0 border-b border-border/50 [&_border-b]:border-border/50">
      {notes.map((note, i) => (
        <React.Fragment key={note.id}>
          <NoteRow note={note} />
          {i < notes.length - 1 && (
            <ItemSeparator className="my-2 bg-border/50" />
          )}
        </React.Fragment>
      ))}
    </ItemGroup>
  );
}
