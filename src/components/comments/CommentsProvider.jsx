// Comments (design/comments, mock only): Google Docs-style comments on a page. Drop-in, four pieces:
//   <CommentsProvider docId="r-ds-week" title="Weekly summary">     the threads of one document (a report, Benchmarking)
//     <CommentsButton />                                              the header's count; opens the side panel
//     <CommentsSurface>{the page's content}</CommentsSurface>         highlights, and the popover beside a selection or a thread
//     <CommentsPanel />                                               every thread: Open / Resolved / Mine (a sheet on phones)
//   </CommentsProvider>
// and anchorProps(kind, key, label) (./anchors) on what can be commented on. See docs/comments-design.md.
// The data and the saves come from one hook, data/commentsStore.js (useCommentsStore): the app replaces that file only.
// URL (so every state can be opened and screenshotted): ?comments=empty|one|many|resolved|mention|other|compose|rerun|edit|
// delete|failpost|failresolve (default many) · &thread=<id> (the active thread) · &panel=1 (&filter=open|resolved|mine) ·
// &version=<id> (an older version) · &write=0 · &start=0 · &ai=0 · &email=1 · &openv=0 · &fail=1 (data/commentsStore.js)
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useParams, openDrawer } from '../audit/parts'
import { useToast } from '../dashboard/overlays'
import { useMedia } from '../../hooks/useMedia'
import { commentsNow, commentsZone, useCommentsStore } from '../../data/commentsStore'
import { counts, failReason, mentionIds, mentionable, notifyLine, onScreen, serializeMentions, versionView, when } from './logic'
import { resolveAnchor } from './anchors'

const Ctx = createContext(null)
export const useComments = () => useContext(Ctx)
export const nowIso = commentsNow
// a comment's time, against the store's clock, in the store's zone (the app: the viewer's own)
export const whenAt = (iso) => when(iso, commentsNow(), commentsZone)
export const WIDE = '(min-width: 768px)' // the popover beside the anchor shows from here; below it, the Comments sheet holds the box and the thread
// what a change that isn't typed (so has no box to keep the text in) says when it can't be saved
export const FAILED = { resolve: 'Couldn’t resolve this.', reopen: 'Couldn’t reopen this.', delete: 'Couldn’t delete this.' }

// ai: the page's Ask AI and editing adapter: { variant: 'read' | 'edit', fact(anchor) (read), format(anchor, mark, href),
//   suggest(kind, text), apply(anchor, text) → undo (edit) }. No ai: the toolbar is Copy | Comment, with no Ask AI.
// notifies (the store's, default true): false while nothing is sent yet (no bell, no email): the lines that say who
//   hears about a comment are left out.
// canWrite (default true): false makes the layer read only: threads can be read, nothing can be added or changed.
// canStart (default true): false keeps reply, resolve and reopen but starts no new thread (no Comment button, shortcut or
//   new-comment box). An older version on screen is always like this (owner's decision 6).
// email (default: the store's): true once a mention also sends an email; the copy follows it.
// version: the id of the version on screen, for a page that knows it without `?version=` in its address (the app). It
//   takes the place of the URL read; the store's `version` field does the same when the page passes none. Neither given:
//   `?version=`, else the newest.
export default function CommentsProvider({ docId, title, ai: aiProp = null, canWrite: canWriteProp = true, canStart: canStartProp = true, email: emailProp, version: versionProp, children }) {
  const q = useParams()
  const store = useCommentsStore(docId)
  const { threads, seed } = store
  const canWrite = canWriteProp && store.canWrite !== false
  const view = versionView(threads, store.versions, onScreen(versionProp, store.version, q.get('version')))
  const canStart = canWrite && canStartProp && store.canStart !== false && !view.viewingOld
  const email = emailProp ?? !!store.email
  const notifies = store.notifies !== false
  const dirty = useRef(false) // a new comment has words typed (the popover: a click outside doesn't close it)
  const ai = store.ai === false ? null : aiProp
  const [activeId, setActive] = useState(() => q.get('thread') ?? seed.activeId)
  const [draft, setDraft] = useState(seed.draft && canStart ? { anchor: seed.draft, text: seed.draftText, error: !!seed.draftError } : null)
  const [editing, setEditing] = useState(seed.editing)
  const [confirm, setConfirm] = useState(seed.confirm)
  const [failed, setFailed] = useState(seed.failed ?? {}) // threadId → { what: 'resolve' | 'reopen' | 'delete', cid? }
  const [filter, setFilter] = useState(() => (['open', 'resolved', 'mine'].includes(q.get('filter')) ? q.get('filter') : 'open'))
  // a new scenario from the URL (the states index): start again from it
  const prevSeed = useRef(seed)
  useEffect(() => {
    if (prevSeed.current === seed) return
    prevSeed.current = seed
    setActive(seed.activeId); setDraft(seed.draft && canStart ? { anchor: seed.draft, text: seed.draftText, error: !!seed.draftError } : null); setEditing(seed.editing); setConfirm(seed.confirm); setFailed(seed.failed ?? {})
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const wide = useMedia(WIDE)
  const people = store.people
  const byId = Object.fromEntries(people.map((p) => [p.id, p]))
  const me = store.me
  const here = view.here
  const listed = [...here, ...view.others.flatMap((g) => g.threads)] // the panel: this version's threads, then the other versions'
  const surface = useRef(null) // the content root, for scrolling to an anchor
  const [toastNode, toast] = useToast({ position: 'center' })

  // who hears about a comment: the people mentioned and, for a reply, whoever started the thread
  const notify = (body, verb, starterId = null) => {
    const mentioned = mentionIds(body).filter((id) => id !== me).map((id) => byId[id]).filter(Boolean)
    const line = notifyLine(verb, { mentioned, starter: starterId && starterId !== me ? byId[starterId] ?? null : null, email, notifies })
    toast(line, line === verb ? {} : { duration: 4000 })
  }
  // a failed save: the server's reason, when it gave one, in a toast (the box or the card still says "Couldn’t save")
  const told = (p) => p.catch((e) => { const r = failReason(e); if (r) toast(r, { duration: 6000 }); throw e })
  // the threads couldn't be read: say so once
  useEffect(() => { if (store.error) toast(failReason(store.error) ?? 'Couldn’t load the comments.', { duration: 6000 }) }, [store.error]) // eslint-disable-line react-hooks/exhaustive-deps
  const clearFailed = (id) => setFailed((f) => { const { [id]: _, ...rest } = f; return rest })
  const fail = (id, what, cid) => setFailed((f) => ({ ...f, [id]: { what, cid } }))

  const openPanel = useCallback((threadId = null) => {
    if (threadId) setActive(threadId)
    openDrawer('panel', '1', threadId ? { thread: threadId } : {})
  }, [])
  // a thread's anchor, scrolled into view and made active
  const showOnPage = useCallback((id) => {
    setActive(id)
    const t = threads.find((x) => x.id === id)
    const r = t && resolveAnchor(surface.current, t.anchor)
    const el = r?.range ? r.range.startContainer.parentElement : r?.el
    el?.scrollIntoView?.({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [threads])

  const setStatus = (id, status, quiet = false) => {
    const what = status === 'resolved' ? 'resolve' : 'reopen'
    clearFailed(id)
    return told(store.setStatus(id, status)).then(() => {
      if (status === 'resolved') {
        if (activeId === id) setActive(null)
        if (!quiet) toast('Resolved', { action: { label: 'Undo', onClick: () => setStatus(id, 'open', true) } })
      } else if (!quiet) toast('Reopened')
    }, () => fail(id, what))
  }
  const remove = (cid) => {
    const t = threads.find((x) => x.comments.some((c) => c.id === cid))
    setConfirm(null)
    if (t) clearFailed(t.id)
    return told(store.deleteComment(cid)).then(() => toast('Comment deleted'), () => t && fail(t.id, 'delete', cid))
  }

  const api = {
    docId, title, ai, canWrite, canStart, email, notifies, dirty, stale: store.stale ?? null, threads, here, listed, view, versions: store.versions, people, byId, me, wide, surface,
    mentionable: mentionable(people, { email }).filter((p) => p.id !== me),
    openVersion: store.openVersion ?? null,
    activeId, setActive, draft, setDraft, editing, setEditing, confirm, setConfirm, filter, setFilter, toast, failed,
    counts: counts(here, me), panelCounts: counts(listed, me),
    openPanel, showOnPage,
    // a new comment on a selection, a cell or a chart point: the popover beside it; on a narrow screen the box in the
    // Comments sheet. live: it belongs to the selection still on the page and goes when the selection does (until it is
    // clicked into). focus false: the popover opens without taking the keyboard (the selection can still be copied)
    startDraft: (anchor, { focus = true, live = false } = {}) => { if (!canStart) return; dirty.current = false; setDraft({ anchor, text: '', focus, live, at: Date.now() }); setActive(null); if (!wide) openPanel() },
    cancelDraft: () => { dirty.current = false; setDraft(null) },
    // post, reply and edit return the save's promise: the box keeps its text and shows "Couldn't save" when it rejects
    post: (text, picked) => {
      if (!draft) return Promise.resolve()
      const body = serializeMentions(text, picked)
      return told(store.createThread({ anchor: draft.anchor, version: view.shown?.id ?? null, body })).then((t) => {
        dirty.current = false; setDraft(null); if (t?.id) setActive(t.id)
        notify(body, 'Comment added')
      })
    },
    reply: (id, text, picked) => {
      const body = serializeMentions(text, picked)
      const starter = threads.find((t) => t.id === id)?.comments[0]?.authorId ?? null
      return told(store.addReply(id, body)).then(() => notify(body, 'Reply added', starter))
    },
    edit: (cid, text, picked) => told(store.editComment(cid, serializeMentions(text, picked))).then(() => setEditing(null)),
    remove,
    resolve: (id) => setStatus(id, 'resolved'),
    reopen: (id) => setStatus(id, 'open'),
    // Retry on a thread's "Couldn't …" line
    retry: (id) => { const f = failed[id]; if (!f) return; if (f.what === 'delete') remove(f.cid); else setStatus(id, f.what === 'resolve' ? 'resolved' : 'open') },
    dismissFailed: clearFailed,
  }
  return <Ctx.Provider value={api}>{children}{toastNode}</Ctx.Provider>
}
