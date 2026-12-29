'use client'

import * as React from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { EditorView } from '@codemirror/view'
import { vim } from '@replit/codemirror-vim'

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
    '&': {
      height: '100%',
      fontSize: '0.9375rem',
      // Beat CodeMirror's base theme, which paints `.cm-editor` itself.
      // `!important` is required because CM6 emits its base rules via a
      // dynamic CSS module class that wins on specificity.
      backgroundColor: 'transparent !important',
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-geist-mono, ui-monospace, "SF Mono", Menlo, monospace)',
      fontSize: '0.9375rem',
      lineHeight: '1.7',
      backgroundColor: 'transparent !important',
      color: 'var(--foreground)',
    },
    '.cm-gutters': {
      backgroundColor: 'transparent !important',
      border: '0',
      color: 'color-mix(in oklab, var(--foreground) 38%, transparent)',
      paddingRight: '0.75rem',
      // Gutter background follows the line highlight for that classic editor feel.
      transition: 'background-color 90ms ease',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 0.75rem 0 0.25rem',
      direction: 'ltr',
    },
    '.cm-line': { padding: '0 1rem 0 0' },
    '.cm-content': { padding: '0.75rem 0 1.5rem' },
    // CM6 paints the active line-number cell with hardcoded light/dark hexes
    // (`#e2f2ff` / `#222227`). Since we force the *light* facet, the pale-blue
    // cell would win in dark mode and fail contrast. Override it with a
    // site-token color so the gutter highlight follows the theme and stays
    // readable.
    '.cm-activeLineGutter': {
      color: 'var(--foreground)',
      backgroundColor: 'color-mix(in oklab, var(--foreground) 12%, transparent)',
    },
    '.cm-cursor': { borderLeftColor: 'var(--foreground)', borderLeftWidth: '2px' },
    // Active line: a soft bar that reads as "this is my line" in both themes.
    '.cm-activeLine': {
      backgroundColor: 'color-mix(in oklab, var(--foreground) 7%, transparent)',
    },
    '.cm-selectionBackground': {
      backgroundColor: 'color-mix(in oklab, var(--primary) 25%, transparent) !important',
    },
    // Selection should also tint the gutter, like a real editor.
    '.cm-selectionMatch': {
      backgroundColor: 'color-mix(in oklab, var(--primary) 16%, transparent)',
    },
    '&.cm-focused .cm-selectionBackground': {
      backgroundColor: 'color-mix(in oklab, var(--primary) 25%, transparent) !important',
    },
  },
  { dark: false }
)

export interface VimNoteEditorProps {
  initial: string
  onChange: (next: string) => void
  onDirty: () => void
  onSave: () => void
}

// The body is a vim-mode CodeMirror 6 editor. It owns its own state after
// mount (typing, motions, marks, registers all live in the view); the
// parent is notified of every document change through `onChange` so it can
// track the draft and dirty flag. `initial` is only the seed.
export function VimNoteEditor({
  initial,
  onChange,
  onDirty,
  onSave,
}: VimNoteEditorProps) {
  // Keep the save handler fresh without rebuilding the extension set each
  // render — reconfiguring on every render would drop vim's key state.
  const onSaveRef = React.useRef(onSave)
  React.useEffect(() => {
    onSaveRef.current = onSave
  }, [onSave])

  const extensions = React.useMemo(
    () => [
      theme,
      markdown({ base: markdownLanguage }),
      EditorView.lineWrapping,
      // vim first: its keymap must sit before anything else that binds keys
      vim(),
      // Ctrl/Cmd+S saves the note. The editor is where the user reaches
      // first; the handler stays in note-detail (which owns the save).
      EditorView.domEventHandlers({
        keydown(event) {
          if (
            (event.metaKey || event.ctrlKey) &&
            event.key.toLowerCase() === 's'
          ) {
            event.preventDefault()
            onSaveRef.current()
            return true
          }
          return false
        },
      }),
    ],
    []
  )

  return (
    <CodeMirror
      className='font-mono'
      value={initial}
      autoFocus
      extensions={extensions}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: true,
        allowMultipleSelections: true,
        bracketMatching: true,
        matchBrackets: true,
      }}
      placeholder='More detail — optional.'
      onChange={(next) => {
        onChange(next)
        onDirty()
      }}
    />
  )
}
