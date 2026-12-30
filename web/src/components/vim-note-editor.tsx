"use client";

import * as React from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { vim, Vim } from "@replit/codemirror-vim";

// CodeMirror's *default* highlight palette is tuned for a white page and uses
// fixed hexes (tags.meta -> #404740, tags.labelName -> #219, ...). On our
// dark card those render dim-on-dim. We provide our own HighlightStyle and
// point every color at a `color-mix(...)` over `var(--foreground)`, which
// flips with `next-themes` and stays readable in both. We keep the default
// *typography* (bold/italic/underline) for headings/emphasis/links but drop
// the fixed colors.
const highlight = syntaxHighlighting(
  HighlightStyle.define([
    {
      tag: t.comment,
      color: "color-mix(in oklab, var(--foreground) 55%, transparent)",
      fontStyle: "italic",
    },
    {
      tag: t.keyword,
      color: "color-mix(in oklab, var(--foreground) 80%, transparent)",
      fontWeight: "600",
    },
    {
      tag: [t.atom, t.bool, t.url, t.contentSeparator, t.labelName],
      color: "color-mix(in oklab, var(--foreground) 75%, transparent)",
    },
    {
      tag: [t.string, t.regexp, t.escape, t.special(t.string)],
      color: "color-mix(in oklab, var(--foreground) 70%, transparent)",
    },
    {
      tag: [t.number, t.literal, t.inserted],
      color: "color-mix(in oklab, var(--foreground) 70%, transparent)",
    },
    {
      tag: [t.typeName, t.namespace, t.className],
      color: "color-mix(in oklab, var(--foreground) 85%, transparent)",
      fontWeight: "500",
    },
    {
      tag: t.function(t.variableName),
      color: "color-mix(in oklab, var(--foreground) 90%, transparent)",
    },
    {
      tag: [
        t.definition(t.variableName),
        t.local(t.variableName),
        t.special(t.variableName),
      ],
      color: "var(--foreground)",
    },
    {
      tag: [t.definition(t.propertyName), t.propertyName, t.labelName],
      color: "var(--foreground)",
    },
    // Markdown-specific
    { tag: t.heading, fontWeight: "700" },
    { tag: t.strong, fontWeight: "700" },
    { tag: t.emphasis, fontStyle: "italic" },
    { tag: t.strikethrough, textDecoration: "line-through" },
    { tag: t.link, textDecoration: "underline" },
    // Fenced-code fences, info-string (the "js" after ```), meta markers: all
    // were the dim green/blue. Pull them up to a readable foreground tint.
    {
      tag: t.meta,
      color: "color-mix(in oklab, var(--foreground) 60%, transparent)",
    },
    // Fallback so anything untagged is never unreadable: point the base
    // `tagContent` (the catch-all CodeMirror applies to unstyled text) at the
    // foreground. `t.standard` is a tag *modifier* (a function), not a tag,
    // so it cannot be used bare — the old `tag: t.standard` was a type error.
    { tag: t.contentSeparator, color: "var(--foreground)" },
  ]),
);

// One theme, both modes. Every color is a var from the site's
// `--background`/`--foreground`/`--primary` tokens, which `next-themes`
// swaps when the `.dark` class is on `<html>`. `EditorView.theme({dark:true})`
// is intentionally NOT used: that facet flips CodeMirror's *built-in*
// dark palette under us, which is exactly the bug that was producing a
// dark editor on a light-mode page (and vice-versa). Instead we let the
// editor pick its base via `color-scheme`, and our CSS-var colors do the
// rest.
const theme = EditorView.theme(
  {
    "&": {
      flex: "1 1 0",
      minHeight: "0",
      fontSize: "0.9375rem",
      // Beat CodeMirror's base theme, which paints `.cm-editor` itself.
      // `!important` is required because CM6 emits its base rules via a
      // dynamic CSS module class that wins on specificity.
      backgroundColor: "transparent !important",
    },
    ".cm-scroller": {
      fontFamily:
        'var(--font-geist-mono, ui-monospace, "SF Mono", Menlo, monospace)',
      fontSize: "0.9375rem",
      lineHeight: "1.7",
      backgroundColor: "transparent !important",
      color: "var(--foreground)",
    },
    ".cm-gutters": {
      backgroundColor: "transparent !important",
      border: "0",
      color: "color-mix(in oklab, var(--foreground) 38%, transparent)",
      paddingRight: "0.75rem",
      // Gutter background follows the line highlight for that classic editor feel.
      transition: "background-color 90ms ease",
    },
    ".cm-lineNumbers .cm-gutterElement": {
      padding: "0 0.75rem 0 0.25rem",
      direction: "ltr",
    },
    ".cm-line": { padding: "0 1rem 0 0" },
    ".cm-content": { padding: "0.75rem 0 1.5rem" },
    // CM6 paints the active line-number cell with hardcoded light/dark hexes
    // (`#e2f2ff` / `#222227`). Since we force the *light* facet, the pale-blue
    // cell would win in dark mode and fail contrast. Override it with a
    // site-token color so the gutter highlight follows the theme and stays
    // readable.
    ".cm-activeLineGutter": {
      color: "var(--foreground)",
      backgroundColor:
        "color-mix(in oklab, var(--foreground) 12%, transparent)",
    },
    ".cm-cursor": {
      borderLeftColor: "var(--foreground)",
      borderLeftWidth: "2px",
    },
    // Active line: a soft bar that reads as "this is my line" in both themes.
    ".cm-activeLine": {
      backgroundColor: "color-mix(in oklab, var(--foreground) 7%, transparent)",
    },
    ".cm-selectionBackground": {
      backgroundColor:
        "color-mix(in oklab, var(--primary) 25%, transparent) !important",
    },
    // Selection should also tint the gutter, like a real editor.
    ".cm-selectionMatch": {
      backgroundColor: "color-mix(in oklab, var(--primary) 16%, transparent)",
    },
    "&.cm-focused .cm-selectionBackground": {
      backgroundColor:
        "color-mix(in oklab, var(--primary) 25%, transparent) !important",
    },
  },
  { dark: false },
);

export interface VimNoteEditorProps {
  initial: string;
  onChange: (next: string) => void;
  onDirty: () => void;
  onSave: () => void;
  autoFocus?: boolean;
}

export interface VimNoteEditorHandle {
  focus: () => void;
}

// The body is a vim-mode CodeMirror 6 editor. It owns its own state after
// mount (typing, motions, marks, registers all live in the view); the
// parent is notified of every document change through `onChange` so it can
// track the draft and dirty flag. `initial` is only the seed.
export const VimNoteEditor = React.forwardRef<
  VimNoteEditorHandle,
  VimNoteEditorProps
>(function VimNoteEditor(
  { initial, onChange, onDirty, onSave, autoFocus = true },
  ref,
) {
  // Keep the save handler fresh without rebuilding the extension set each
  // render — reconfiguring on every render would drop vim's key state.
  const onSaveRef = React.useRef(onSave);
  React.useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Store a reference to the editor view for programmatic focus.
  const viewRef = React.useRef<EditorView | null>(null);
  React.useImperativeHandle(ref, () => ({
    focus: () => {
      viewRef.current?.focus();
    },
  }));

  // Register `:wq` once on mount. The vim instance's `Vim.defineEx` is
  // global, so we only need to do this when the editor first appears.
  React.useEffect(() => {
    Vim.defineEx("wq", "wq", () => {
      onSaveRef.current();
    });
  }, []);

  const extensions = React.useMemo(
    () => [
      theme,
      markdown({ base: markdownLanguage }),
      // Replace the default (light-tuned) highlight palette with the
      // theme-adaptive one above. Must come after `theme` so it can see it.
      highlight,
      EditorView.lineWrapping,
      // vim first: its keymap must sit before anything else that binds keys
      vim(),
      // Ctrl/Cmd+S saves the note. The editor is where the user reaches
      // first; the handler stays in note-detail (which owns the save).
      EditorView.domEventHandlers({
        keydown(event) {
          if (
            (event.metaKey || event.ctrlKey) &&
            event.key.toLowerCase() === "s"
          ) {
            event.preventDefault();
            onSaveRef.current();
            return true;
          }
          return false;
        },
      }),
    ],
    [],
  );

  return (
    <CodeMirror
      className="font-mono flex-1 min-h-0"
      style={{ display: "flex", flexDirection: "column", flex: "1 1 0", minHeight: "0" }}
      value={initial}
      autoFocus={autoFocus}
      extensions={extensions}
      ref={(handle) => {
        // @uiw/react-codemirror exposes { view: EditorView } on the ref.
        (viewRef as React.MutableRefObject<EditorView | null>).current = handle?.view ?? null;
      }}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: true,
        allowMultipleSelections: true,
        bracketMatching: true,
      }}
      placeholder="More detail — optional."
      onChange={(next) => {
        onChange(next);
        onDirty();
      }}
    />
  );
});
