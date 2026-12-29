'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { NoteForm } from '@/components/note-form'
import { useNotesStore } from '@/hooks/notes-store'
import { describeError } from '@/lib/describe-error'

/**
 * The "New note" surface. It is not a modal and not a per-note route — it is
 * the compose view. The draft lives purely in local state (no store, no
 * server record); a note is only ever created when the user explicitly
 * saves *with a non-empty title*, so there is no path to a stray empty note.
 *
 * Cancel (the back arrow) just navigates away; the store never heard about
 * the draft, so there is nothing to roll back.
 */
export function NewNote() {
  const store = useNotesStore()
  const router = useRouter()
  const [title, setTitle] = React.useState('')
  const [body, setBody] = React.useState('')
  const [dirty, setDirty] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  async function save() {
    const t = title.trim()
    if (!t) {
      toast.error('a note needs a title')
      return
    }
    setSaving(true)
    const note = await store.create({ title: t, body: body.trim() })
    setSaving(false)
    if (note) {
      // replace, not push: back from the new note goes to the list, not
      // back to this (now-empty) compose page.
      router.replace(`/notes/${note.id}`)
    }
  }

  return (
    <main className='mx-auto flex h-full w-full flex-1 flex-col px-4 pb-4 pt-6'>
      <header className='flex items-center justify-between gap-4 py-4'>
        <Button variant='ghost' size='sm' onClick={() => router.push('/')}>
          <ArrowLeft strokeWidth={2} className='mr-1' />
          All notes
        </Button>
        <div className='flex items-center gap-2'>
          <Button
            variant='ghost'
            size='sm'
            disabled={saving || !dirty}
            onClick={() => router.push('/')}
          >
            Discard
          </Button>
          <Button disabled={saving || !dirty} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Create'}
          </Button>
        </div>
      </header>
      <NoteForm
        title={title}
        body={body}
        dirty={dirty}
        saving={saving}
        subtitle='no note exists yet — one is created when you save with a title'
        editorKey='new'
        onTitleChange={setTitle}
        onBodyChange={setBody}
        onDirty={() => setDirty(true)}
        onSave={() => void save()}
      />
    </main>
  )
}
