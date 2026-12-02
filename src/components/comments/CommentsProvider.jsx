// Comments (design/comments, mock only): Google Docs-style comments on a page. Drop-in, four pieces:
//   <CommentsProvider docId="r-ds-week" title="Weekly summary">     the threads of one document (a report, Benchmarking)
//     <CommentsButton />                                              the header's count; opens the side panel
//     <CommentsSurface>{the page's content}</CommentsSurface>         highlights, the Comment button, the margin cards
//     <CommentsPanel />                                               every thread: Open / Resolved / Mine (a sheet on phones)
//   </CommentsProvider>
// and anchorProps(kind, key, label) (./anchors) on what can be commented on. See docs/comments-design.md.
// URL (so every state can be opened and screenshotted): ?comments=empty|one|many|resolved|mention|other|compose|rerun|edit|delete
// (default many) · &thread=<id> (the active thread) · &panel=1 (&filter=open|resolved|mine) · &version=<id> (an older version)
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, setParams, openDrawer } from '../audit/parts'
import { useToast } from '../dashboard/overlays'
import { useMedia } from '../../hooks/useMedia'
import { COMMENTS_NOW, ME, SCENARIOS, commentPeople, commentScenario } from '../../data/comments'
import { counts, mentionIds, namesLine, serializeMentions, versionView } from './logic'
import { resolveAnchor } from './anchors'

const Ctx = createContext(null)
export const useComments = () => useContext(Ctx)
const LOADED = Date.now()
// the mock's clock: its "now" plus the time since the page loaded, so a new comment reads "Just now"
export const nowIso = () => new Date(Date.parse(COMMENTS_NOW) + (Date.now() - LOADED)).toISOString()
let seq = 0
const newId = (p) => `${p}${Date.now().toString(36)}${seq++}`
export const WIDE = '(min-width: 1280px)' // the margin shows from here; below it, the panel / sheet holds the threads

// ai: the page's Ask AI and editing adapter: { variant: 'read' | 'edit', fact(anchor) (read), format(anchor, mark, href),
//   suggest(kind, text), apply(anchor, text) → undo (edit) }. side: a page with its own right column starts on it ('aside')
export default function CommentsProvider({ docId, title, ai = null, side: side0 = null, children }) {
  const q = useParams()
  const name = SCENARIOS.includes(q.get('comments')) ? q.get('comments') : 'many'
  const seed = useMemo(() => commentScenario(docId, name), [docId, name])
  const [threads, setThreads] = useState(seed.threads)
  const [activeId, setActive] = useState(() => q.get('thread') ?? seed.activeId)
  const [draft, setDraft] = useState(seed.draft ? { anchor: seed.draft, text: seed.draftText } : null)
  const [editing, setEditing] = useState(seed.editing)
  const [confirm, setConfirm] = useState(seed.confirm)
  const [side, setSide] = useState(() => (side0 && (q.get('side') === 'comments' || seed.draft || q.get('thread')) ? 'comments' : side0))
  const [filter, setFilter] = useState(() => (['open', 'resolved', 'mine'].includes(q.get('filter')) ? q.get('filter') : 'open'))
  // a new scenario from the URL (the states index): start again from it
  const prevSeed = useRef(seed)
  useEffect(() => {
    if (prevSeed.current === seed) return
    prevSeed.current = seed
    setThreads(seed.threads); setActive(seed.activeId); setDraft(seed.draft ? { anchor: seed.draft, text: seed.draftText } : null); setEditing(seed.editing); setConfirm(seed.confirm)
  }, [seed])
  const wide = useMedia(WIDE)
  const people = useMemo(() => commentPeople(), [])
  const byId = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people])
  const view = versionView(threads, seed.versions, q.get('version'))
  const here = view.here
  const surface = useRef(null) // the content root, for scrolling to an anchor
  const [toastNode, toast] = useToast({ position: 'center' })

  const patchThread = (id, fn) => setThreads((ts) => ts.map((t) => (t.id === id ? fn(t) : t)))
  // a mention notifies the person (bell + email); pending invites get the email only
  const notify = (body, verb) => {
    const ids = mentionIds(body).filter((id) => id !== ME)
    if (!ids.length) { toast(verb); return }
    const ps = ids.map((id) => byId[id]).filter(Boolean)
    const pending = ps.filter((p) => p.status === 'pending')
    const active = ps.filter((p) => p.status !== 'pending')
    const parts = [active.length && `${namesLine(active.map((p) => p.name))} ${active.length === 1 ? 'gets' : 'get'} a notification and an email`, pending.length && `${namesLine(pending.map((p) => p.name))} ${pending.length === 1 ? 'gets' : 'get'} an email (invite pending)`].filter(Boolean)
    toast(`${verb}. ${parts.join('; ')}.`, { duration: 4000 })
  }

  const openPanel = useCallback((threadId = null) => {
    if (threadId) setActive(threadId)
    openDrawer('panel', '1', threadId ? { thread: threadId } : {})
  }, [])
  // a thread's anchor, scrolled into view and made active
  const showOnPage = useCallback((id) => {
    setActive(id)
    if (side) setSide('comments')
    const t = threads.find((x) => x.id === id)
    const r = t && resolveAnchor(surface.current, t.anchor)
    const el = r?.range ? r.range.startContainer.parentElement : r?.el
    el?.scrollIntoView?.({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [threads, side])

  const api = {
    docId, title, ai, side, setSide, threads, here, view, versions: seed.versions, people, byId, me: ME, wide, surface,
    activeId, setActive, draft, setDraft, editing, setEditing, confirm, setConfirm, filter, setFilter, toast,
    counts: counts(here, ME),
    openPanel, showOnPage,
    // a selection's Comment button: a draft card (the margin), or the composer in the panel / sheet
    startDraft: (anchor) => { setDraft({ anchor, text: '' }); setActive(null); if (side) setSide('comments'); if (!wide) openPanel() },
    cancelDraft: () => setDraft(null),
    post: (text, picked) => {
      if (!draft) return
      const body = serializeMentions(text, picked)
      const t = { id: newId('t'), docId, version: view.shown?.id ?? null, anchor: draft.anchor, status: 'open', comments: [{ id: newId('c'), authorId: ME, body, createdAt: nowIso() }] }
      setThreads((ts) => [...ts, t]); setDraft(null); setActive(t.id)
      notify(body, 'Comment added')
    },
    reply: (id, text, picked) => {
      const body = serializeMentions(text, picked)
      patchThread(id, (t) => ({ ...t, comments: [...t.comments, { id: newId('c'), authorId: ME, body, createdAt: nowIso() }] }))
      notify(body, 'Reply added')
    },
    edit: (cid, text, picked) => {
      const body = serializeMentions(text, picked)
      setThreads((ts) => ts.map((t) => ({ ...t, comments: t.comments.map((c) => (c.id === cid ? { ...c, body, editedAt: nowIso() } : c)) })))
      setEditing(null)
    },
    // deleting the first comment deletes the thread (its replies go with it)
    remove: (cid) => {
      setConfirm(null)
      setThreads((ts) => ts.flatMap((t) => (t.comments[0].id === cid ? [] : [{ ...t, comments: t.comments.filter((c) => c.id !== cid) }])))
      toast('Comment deleted')
    },
    resolve: (id) => {
      patchThread(id, (t) => ({ ...t, status: 'resolved', resolvedBy: ME, resolvedAt: nowIso() }))
      if (activeId === id) setActive(null)
      toast('Resolved', { action: { label: 'Undo', onClick: () => patchThread(id, (t) => ({ ...t, status: 'open', resolvedBy: undefined, resolvedAt: undefined })) } })
    },
    reopen: (id) => { patchThread(id, (t) => ({ ...t, status: 'open', resolvedBy: undefined, resolvedAt: undefined })); toast('Reopened') },
    openVersion: (id) => setParams({ version: id === seed.versions[0]?.id ? null : id, thread: null }),
  }
  return <Ctx.Provider value={api}>{children}{toastNode}</Ctx.Provider>
}
