// The comment popover (owner, 2026-12-03, after the inline comment popover in Claude's own app): one small card right
// beside what it is about, in place of the margin column.
//   a new comment   the selected text quoted (muted, a thin bar, two lines at most), then one box: "Add a comment"
//   a thread        the same card: the quote with Resolve and Close in its top right, each comment (avatar, name,
//                   time, the words), then a "Reply" box
// 360px wide, the popovers' surface (--color-raised, the hairline, a soft shadow). It sits under the anchor (above when
// there is no room: logic.js placePopover), follows it while the page scrolls, and hides once it has left the window.
// Esc closes it, and so does a click outside (a new comment with words typed stays: nothing typed is lost to a click).
// From 768px; narrower, the Comments sheet holds the box and the thread (CommentsPanel.jsx).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useParams } from '../audit/parts'
import { useComments } from './CommentsProvider'
import { placePopover } from './logic'
import { resolveAnchor } from './anchors'
import { DraftCard, ThreadCard } from './parts'

export const POP_W = 360
// things that open over the popover and belong to it: a click in them is not a click outside
const KEEP = '[data-cm-popover], [data-popover], [role="menu"], [role="listbox"], [data-cm-keep]'

export default function CommentPopover({ rootRef }) {
  const cm = useComments()
  const ref = useRef(null)
  const [size, setSize] = useState({ w: POP_W, h: 132 })
  const [, bump] = useState(0)
  const thread = !cm.draft && cm.activeId ? cm.here.find((t) => t.id === cm.activeId && t.status !== 'resolved') ?? null : null
  const anchor = cm.draft?.anchor ?? thread?.anchor ?? null
  // the Comments panel is open: it shows the threads itself
  const panelOpen = !!useParams().get('panel')
  const on = !!anchor && cm.wide && !panelOpen
  const live = useRef({})
  live.current = { on, thread, draft: cm.draft }
  const close = () => { cm.dirty.current = false; if (live.current.draft) cm.cancelDraft(); else cm.setActive(null) }

  // follow the anchor: every scroll (any scroller) and resize, once a frame
  useEffect(() => {
    if (!on) return undefined
    let raf = 0
    const follow = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; bump((x) => x + 1) }) }
    window.addEventListener('scroll', follow, true)
    window.addEventListener('resize', follow)
    // the page's charts and lists draw in after it loads
    const ts = [150, 500, 1300, 2500].map((ms) => setTimeout(follow, ms))
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', follow, true); window.removeEventListener('resize', follow); ts.forEach(clearTimeout) }
  }, [on])
  useEffect(() => {
    if (!on) return undefined
    const onDown = (e) => {
      const { thread: t, draft } = live.current
      if (ref.current?.contains(e.target) || e.target.closest?.(KEEP)) return
      // a thread: a click in the content is the surface's to read (another highlight opens that thread); elsewhere closes
      if (t && !rootRef.current?.contains(e.target)) cm.setActive(null)
      // a new comment that was clicked into and left empty: closed. With words typed it stays until Esc or ✕
      if (draft && !draft.live && !cm.dirty.current) cm.cancelDraft()
    }
    // Esc closes the popover and nothing under it: heard first (capture) and marked taken (preventDefault), so a dialog
    // the page sits in (the draft workspace) stays open. A menu, the delete confirmation or the @ list open on top
    // take their own Esc first.
    const onKey = (e) => {
      if (e.key === 'Escape') {
        const t = e.target
        if (document.querySelector('[data-popover]') || t.closest?.('[role="menu"]') || (t.matches?.('textarea') && ref.current?.contains(t))) return
        e.preventDefault(); close(); return
      }
      // Tab stays inside the popover once focus is in it
      if (e.key === 'Tab' && ref.current?.contains(document.activeElement)) {
        const f = [...ref.current.querySelectorAll('button:not([disabled]), textarea:not([disabled]), a[href]')].filter((n) => n.offsetParent !== null)
        const i = f.indexOf(document.activeElement)
        if (f.length && ((e.shiftKey && i <= 0) || (!e.shiftKey && i === f.length - 1))) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
        return
      }
      // from a selection, Tab moves into the box (when no toolbar is there to take it first)
      if (e.key === 'Tab' && !e.shiftKey && live.current.draft && !ref.current?.contains(document.activeElement) && !document.querySelector('[data-cm-toolbar]')) {
        const box = ref.current?.querySelector('textarea')
        if (box) { e.preventDefault(); box.focus() }
      }
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey, true) }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ref.current
    if (el && (el.offsetWidth !== size.w || el.offsetHeight !== size.h)) setSize({ w: el.offsetWidth, h: el.offsetHeight })
  })
  // opened on something outside the window (a link to a thread, a state's address): bring it into view, once
  const openKey = cm.draft ? `d:${JSON.stringify(cm.draft.anchor)}` : thread?.id ?? null
  useEffect(() => {
    if (!on || !openKey) return undefined
    const t = setTimeout(() => {
      const hit = resolveAnchor(rootRef.current, live.current.draft?.anchor ?? live.current.thread?.anchor)
      const r = hit?.rects?.[0]
      if (r && (r.bottom < 80 || r.top > window.innerHeight - 200)) (hit.range?.startContainer.parentElement ?? hit.el ?? rootRef.current.querySelector(`[data-ck="${CSS.escape(live.current.draft?.anchor.key ?? live.current.thread?.anchor.key ?? '')}"]`))?.scrollIntoView({ block: 'center' })
    }, 350)
    return () => clearTimeout(t)
  }, [on, openKey]) // eslint-disable-line react-hooks/exhaustive-deps
  // asked to take the keyboard (the Comment shortcut on a selection whose popover is already open)
  useEffect(() => { if (cm.draft?.focus && cm.draft.at) ref.current?.querySelector('textarea')?.focus({ preventScroll: true }) }, [cm.draft?.at]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!on) return null
  const hit = resolveAnchor(rootRef.current, anchor)
  const at = hit && placePopover(hit.rects, size, { w: window.innerWidth, h: window.innerHeight })
  if (!at || at.hidden) return null
  return createPortal(
    <div ref={ref} role="dialog" aria-label={cm.draft ? 'New comment' : 'Comment thread'} data-cm-popover={cm.draft ? 'draft' : 'thread'} data-thread={thread?.id} data-side={at.side} data-own-focus
      // clicked or tabbed into: it no longer goes away with the selection
      onFocusCapture={() => { if (cm.draft?.live) cm.setDraft((d) => (d ? { ...d, live: false } : d)) }}
      className="cm-popover fixed z-[72] rounded-xl border border-line bg-raised p-3" style={{ left: at.x, top: at.y, width: Math.min(POP_W, window.innerWidth - 16) }}>
      {cm.draft
        ? <DraftCard mode="pop" focus={cm.draft.focus !== false} onClose={close} onText={(t) => { cm.dirty.current = !!t.trim() }} />
        : <ThreadCard thread={thread} mode="pop" onClose={close} />}
    </div>,
    document.body,
  )
}
