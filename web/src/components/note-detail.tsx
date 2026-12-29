'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardFooter, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { VimNoteEditor } from '@/components/vim-note-editor'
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
    if (!confirm(`Delete “${n.title}”? This is permanent.`)) return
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
    <main className="mx-auto flex w-full flex-1 flex-col px-4 pt-6">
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
                  setMode('view')
                }}
              >
                Discard
              </Button>
              <Button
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

      {mode === 'view' ? (
        <article className='flex flex-col gap-4 py-2'>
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
        </article>
      ) : (
        <Card className='gap-5'>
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
              onChange={e => {
                setTitle(e.target.value)
                setDirty(true)
              }}
            />
            <CardDescription>
              created{' '}
              {new Date(n.createdAt).toLocaleString('en-US', {
                timeZone: 'UTC',
              })}
              {dirty && ' — unsaved changes'}
            </CardDescription>
          </CardHeader>
          <div className='flex flex-col gap-1 px-(--card-spacing) pb-2'>
            <Label className='sr-only' htmlFor='note-body'>
              Body
            </Label>
            <VimNoteEditor
              key={n.id}
              initial={body}
              onChange={(next) => {
                setBody(next)
                setDirty(true)
              }}
              onDirty={() => setDirty(true)}
              onSave={() => void save()}
            />
            <p className='px-1 text-xs text-muted-foreground'>
              <kbd>i</kbd> insert ·{' '}
              <kbd>Esc</kbd> normal ·{' '}
              <kbd>:</kbd> command ·{' '}
              <kbd>Ctrl/⌘S</kbd> save
            </p>
          </div>
        </Card>
      )}
    </main>
  )
}
