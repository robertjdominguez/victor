'use client'

import * as React from 'react'
import { Card, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { VimNoteEditor } from '@/components/vim-note-editor'

/**
 * The compose card shared by the `New note` page and the per-note edit
 * mode: a large title input on top, the vim-mode editor below, and a tiny
 * kbd hint. Pure — no store, no router. The parent owns the draft, decides
 * what "save" means (create vs. update), and controls the header buttons.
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
          autoFocus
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
            // Don't steal focus from the title input on the New note page.
            autoFocus={false}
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
