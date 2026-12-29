'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import { Button } from '@/components/ui/button'
import { NoteForm } from '@/components/note-form'
import { useNotesStore } from '@/hooks/notes-store'
import { describeError } from '@/lib/describe-error'
import { Markdown } from '@/components/markdown'


export function NoteDetail({ id }: { id: string }) {
  const store = useNotesStore()
  const router = useRouter()
  const note = store.byId(id)

  // The view/edit state is *local* to this component (not the note itself)
  // so navigating back/forward between notes resets to the view mode.
  const [mode, setMode] = React.useState<'view' | 'edit'>('view')
  const [title, setTitle] = React.useState(note?.title ?? '')
  const [body, setBody] = React.useState(note?.body ?? '')
  const [dirty, setDirty] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  // When in view mode, pressing `i` enters edit mode (vim convention:
  // enter insert mode). The editor gets initial focus.
  const [focusEditor, setFocusEditor] = React.useState(false)

  React.useEffect(() => {
    if (mode !== 'view') return
    function handler(e: KeyboardEvent) {
      // Ignore if the user is typing in a form element (unlikely in view mode
      // but be safe).
      if (e.target !== document.body) return
      if (e.key === 'i' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setFocusEditor(true)
        setMode('edit')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [mode])

  // When the store's note changes underneath us and the form is
  // pristine (no typing yet), follow it. If the user had typed, the
  // store moving would silently overwrite their work — we would have
  // to surface that, which is a separate concern (optimistic UI is a
  // later commit). For now: re-seed only when pristine.
  React.useEffect(() => {
    if (!dirty && note) {
      setTitle(note.title)
      setBody(note.body)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id, note?.title, note?.body])

  if (!note) return null // the gate above renders the "not found" instead
  const n = note // alias: TS doesn't carry non-null through closures

  async function save() {
    const t = title.trim()
    if (!t) {
      toast.error('title — a note needs a title')
      return
    }
    setSaving(true)
    try {
      await store.update(id, { title: t, body: body.trim() })
      setDirty(false)
    } catch (err) {
      toast.error(describeError(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!confirm(`Delete "${n.title}"? This is permanent.`)) return
    const ok = await store.remove(id)
    if (ok) router.push('/')
  }

  // The view renders the *saved* note (what's in the store), not the draft
  // (title/body) — otherwise a discarded edit would leak into the view. The
  // draft is seeded from the store when pristine, so on first load they
  // agree.
  const viewBody = n.body
  const viewTitle = n.title

  return (
    <main className="mx-auto flex h-full w-full flex-1 flex-col px-4 pb-4 pt-6">
      <header className="flex items-center justify-between gap-4 py-4">
        <Button variant='ghost' size='sm' onClick={() => router.push('/')}>
          <ArrowLeft strokeWidth={2} className='mr-1' />
          All notes
        </Button>
        <div className='flex items-center gap-2'>
          {mode === 'view' ? (
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setMode('edit')}
              aria-label='Edit note'
            >
              <Pencil strokeWidth={1.75} className='mr-1' />
              Edit
            </Button>
          ) : (
            <>
              <Button
                variant='ghost'
                size='sm'
                disabled={saving || !dirty}
                onClick={() => {
                  setTitle(n.title)
                  setBody(n.body)
                  setDirty(false)
                  setFocusEditor(false)
                  setMode('view')
                }}
              >
                Discard
              </Button>
              <Button
                variant='ghost'
                size='sm'
                disabled={saving || !dirty}
                onClick={() => {
                  void save().then(() => setMode('view'))
                }}
              >
                {saving ? 'Saving…' : 'Save'}
              </Button>
            </>
          )}
          <Button
            variant='ghost'
            size='sm'
            className='text-destructive hover:text-destructive'
            onClick={() => void remove()}
          >
            <Trash2 strokeWidth={1.75} className='mr-1' />
            Delete
          </Button>
        </div>
      </header>

      <AnimatePresence mode='wait' initial={false}>
        {mode === 'view' ? (
          <motion.article
            key='view'
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14, ease: [0.4, 0, 0.2, 1] }}
            className='flex flex-col gap-4 py-2'
          >
            <div>
              <h1 className='text-3xl font-semibold tracking-tight'>
                {viewTitle}
              </h1>
              <p className='mt-1 text-sm text-muted-foreground'>
                created{' '}
                {new Date(n.createdAt).toLocaleString('en-US', {
                  timeZone: 'UTC',
                })}
              </p>
            </div>
            <Markdown body={viewBody} />
          </motion.article>
        ) : (
          <motion.div
            key='edit'
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14, ease: [0.4, 0, 0.2, 1] }}
            className='flex flex-1 min-h-0 flex-col'
          >
            <NoteForm
              title={title}
              body={body}
              dirty={dirty}
              saving={saving}
              subtitle={
                <>
                  created{' '}
                  {new Date(n.createdAt).toLocaleString('en-US', {
                    timeZone: 'UTC',
                  })}
                  {dirty && ' — unsaved changes'}
                </>
              }
              editorKey={n.id}
              focusEditor={focusEditor}
              onTitleChange={setTitle}
              onBodyChange={setBody}
              onDirty={() => setDirty(true)}
              onSave={() => void save().then(() => {
                setFocusEditor(false)
                setMode('view')
              })}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
