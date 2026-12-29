'use client'

import * as React from 'react'
import { Card, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { VimNoteEditor } from '@/components/vim-note-editor'

/**
 * When true, the editor gets initial focus instead of the title input.
 * Used when entering edit mode from the rendered view via `i`.
 */
export interface NoteFormProps {
  title: string
  body: string
  dirty: boolean
  saving: boolean
  /** A short line shown under the title — "created …" on edit, a hint on create. */
  subtitle?: React.ReactNode
  /** Stable key so `VimNoteEditor` remounts when the editor seed should reset
   * (e.g., when switching to a different note). */
  editorKey: React.Key
  onTitleChange: (next: string) => void
  onBodyChange: (next: string) => void
  onDirty: () => void
  onSave: () => void
  /** When true, the editor receives initial focus; the title input does not. */
  focusEditor?: boolean
}

export function NoteForm({
  title,
  body,
  dirty,
  saving,
  subtitle,
  editorKey,
  onTitleChange,
  onBodyChange,
  onDirty,
  onSave,
  focusEditor = false,
}: NoteFormProps) {
  return (
    <Card className='gap-5 flex-1 min-h-0'>
      <CardHeader className='grid-rows-[auto_auto] gap-1'>
        <Label className='sr-only' htmlFor='note-title'>
          Title
        </Label>
        <Input
          id='note-title'
          aria-label='Title'
          className='h-auto border-none bg-transparent px-0 text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0'
          value={title}
          placeholder='Title'
          autoFocus={!focusEditor}
          onChange={e => {
            onTitleChange(e.target.value)
            onDirty()
          }}
        />
        {subtitle && <CardDescription>{subtitle}</CardDescription>}
      </CardHeader>
      <div className='flex flex-1 min-h-0 flex-col gap-1 px-(--card-spacing) pb-2'>
        <Label className='sr-only' htmlFor='note-body'>
          Body
        </Label>
        <div className='flex flex-1 min-h-0 flex-col'>
          <VimNoteEditor
            key={editorKey}
            initial={body}
            autoFocus={focusEditor}
            onChange={next => {
              onBodyChange(next)
              onDirty()
            }}
            onDirty={onDirty}
            onSave={onSave}
          />
        </div>
        <p className='px-1 text-xs text-muted-foreground'>
          <kbd>i</kbd> insert · <kbd>Esc</kbd> normal · <kbd>:</kbd> command ·{' '}
          <kbd>Ctrl/⌘S</kbd> save
        </p>
      </div>
    </Card>
  )
}
