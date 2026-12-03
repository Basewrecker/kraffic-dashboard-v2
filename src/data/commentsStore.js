// Comments: the one place the comments layer gets its data and saves from (owner, 2026-12-03). The app replaces this
// file's hook with its own (the comments API) and changes nothing in components/comments.
//
// useCommentsStore(docId) → {
//   threads     every thread of the document, on any version (the shape in data/comments.js)
//   versions    the document's versions, newest first [{ id, label }]
//   version     optional: the id of the version on screen, when the page's address doesn't say (the mock reads ?version=)
//   people      the workspace's team [{ id, name, email, status: 'active' | 'pending' }]
//   me          the signed-in user's id
//   canStart    false: reply, resolve and reopen only, no new thread (the app: an older version, where the server answers 409)
//   canWrite    false: read only (a superadmin's "view as", a read-only preview). The provider's canWrite prop wins when false.
//   ai          false: no Ask AI on this page, whatever the page passes (v1: Copy and Comment only)
//   email       true once a mention also sends an email (later step; v1: the bell only, active members only)
//   notifies    false while nothing is sent at all yet (no bell, no email): the panel's footer line and the "… gets a
//               notification" part of the toast are left out. Default true
//   stale       { from, latest } when the document was written from an older sync (the sync labels, "Oct 27"): a note
//               above the page says so. The store also sets canStart false then. Otherwise null / absent
//   error       set when the threads could not be read: an error, with `reason` when the server gave one sentence
//               (shown in a toast; without one the toast says "Couldn’t load the comments.")
//   openVersion (versionId) => void, or null when the page has no way to open another version
//   seed        what the page opens with { activeId, draft, draftText, draftError, editing, confirm, failed }: the mock's states
//   createThread({ anchor, version, body }) → Promise<thread>     addReply(threadId, body) → Promise
//   editComment(commentId, body) → Promise                         deleteComment(commentId) → Promise
//   setStatus(threadId, 'open' | 'resolved') → Promise
// }
// Every save returns a promise that rejects when the save fails; the layer then keeps what was typed and shows
// "Couldn't save" with Retry. When the rejection carries `reason` (one plain sentence from the server), a toast says it. The store updates `threads` itself once a save succeeds.
// commentsNow(): the clock the "Today, 4:10 PM" lines are read against (the app: the real time).
// commentsZone: the time zone those lines are written in. The app: undefined (the viewer's own). The mock: 'UTC', so its
// fixed clock reads the same on every machine.
//
// The mock: nothing is saved past a reload. URL: ?comments=<scenario> (data/comments.js) · &write=0 (read only) · &start=0 (reply and resolve only) ·
// &ai=0 (no Ask AI) · &email=1 (mentions also email) · &notify=0 (nothing is sent yet) · &openv=0 (no way to open another version) · &fail=1 (every save fails) · &fail=reason (fails with the server's reason) · &stale=1 (written from an older sync) · &read=fail | reason (the threads couldn't be read)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, setParams } from '../components/audit/parts'
import { COMMENTS_NOW, ME, SCENARIOS, commentPeople, commentScenario } from './comments'

const LOADED = Date.now()
// the mock's clock: its "now" plus the time since the page loaded, so a new comment reads "Just now"
export const commentsNow = () => new Date(Date.parse(COMMENTS_NOW) + (Date.now() - LOADED)).toISOString()
export const commentsZone = 'UTC'
let seq = 0
const newId = (p) => `${p}${Date.now().toString(36)}${seq++}`

export function useCommentsStore(docId) {
  const q = useParams()
  const name = SCENARIOS.includes(q.get('comments')) ? q.get('comments') : 'many'
  const seed = useMemo(() => commentScenario(docId, name), [docId, name])
  const [threads, setThreads] = useState(seed.threads)
  // a new scenario from the URL (the states index): start again from it
  const prev = useRef(seed)
  useEffect(() => {
    if (prev.current === seed) return
    prev.current = seed
    setThreads(seed.threads)
  }, [seed])
  const people = useMemo(() => commentPeople(), [])
  const failing = q.get('fail') === '1' || q.get('fail') === 'reason'
  const why = q.get('fail') === 'reason' ? 'This report was written from an older sync, so it can’t take new comments.' : null
  const stale = q.get('stale') === '1' ? { from: 'Oct 27', latest: 'Oct 28' } : null
  const error = useMemo(() => (q.get('read') === 'reason' ? { reason: 'Comments are switched off for this workspace.' } : q.get('read') === 'fail' ? new Error('read failed') : null), [q.get('read')]) // eslint-disable-line react-hooks/exhaustive-deps
  // a save: the change is made once it "succeeds"; ?fail=1 rejects after a moment instead
  const save = useCallback((change, value) => (failing
    ? new Promise((_, reject) => { setTimeout(() => reject(Object.assign(new Error('The comment could not be saved'), why ? { reason: why } : {})), 500) })
    : Promise.resolve().then(() => { setThreads(change); return value })), [failing, why])
  const patch = (id, fn) => (ts) => ts.map((t) => (t.id === id ? fn(t) : t))
  const first = seed.versions[0]?.id
  return {
    threads, versions: seed.versions, people, me: ME,
    canWrite: q.get('write') !== '0',
    canStart: q.get('start') !== '0' && !stale,
    stale, error,
    ai: q.get('ai') !== '0',
    email: q.get('email') === '1',
    notifies: q.get('notify') !== '0',
    openVersion: q.get('openv') === '0' ? null : (id) => setParams({ version: id === first ? null : id, thread: null }),
    seed,
    createThread: ({ anchor, version, body }) => {
      const t = { id: newId('t'), docId, version: version ?? null, anchor, status: 'open', comments: [{ id: newId('c'), authorId: ME, body, createdAt: commentsNow() }] }
      return save((ts) => [...ts, t], t)
    },
    addReply: (threadId, body) => save(patch(threadId, (t) => ({ ...t, comments: [...t.comments, { id: newId('c'), authorId: ME, body, createdAt: commentsNow() }] }))),
    editComment: (cid, body) => save((ts) => ts.map((t) => ({ ...t, comments: t.comments.map((c) => (c.id === cid ? { ...c, body, editedAt: commentsNow() } : c)) }))),
    // deleting the first comment deletes the thread (its replies go with it)
    deleteComment: (cid) => save((ts) => ts.flatMap((t) => (t.comments[0].id === cid ? [] : [{ ...t, comments: t.comments.filter((c) => c.id !== cid) }]))),
    setStatus: (threadId, status) => save(patch(threadId, (t) => (status === 'resolved'
      ? { ...t, status: 'resolved', resolvedBy: ME, resolvedAt: commentsNow() }
      : { ...t, status: 'open', resolvedBy: undefined, resolvedAt: undefined }))),
  }
}
