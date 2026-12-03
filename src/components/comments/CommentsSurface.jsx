// The commentable content and its margin.
// Wide (≥1280px), once the page has an open thread or a draft: a 272px margin on the right; each card at its anchor's
// top, pushed down (or, above the active card, up) so none overlap; the active card moves 12px left with a stronger edge.
// Narrower: no margin; highlights stay, and a tap opens the thread in the panel (a bottom sheet on phones).
// Text: a soft highlight (the CSS Custom Highlight API: nothing in the page's DOM changes), stronger when active.
// Cells and chart points: a ring and a small marker. Resolved threads: none of these.
// Select text, or point at a cell / chart point: the selection toolbar (SelectionToolbar.jsx: Copy or Bold / Italic /
// Link, Comment, Ask AI).
// aside: a page that has its own right column (the content draft's checks) passes it here; on wide screens the column
// then switches between it and the comments (cm.side), instead of a margin being added.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, MessageSquare } from 'lucide-react'
import { useComments } from './CommentsProvider'
import { layoutCards } from './logic'
import { inRects, pointTarget, resolveAnchor } from './anchors'
import { DraftCard, ThreadCard } from './parts'
import SelectionToolbar from './SelectionToolbar'

const DRAFT = '__draft'
const MARGIN = 272
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export default function CommentsSurface({ children, className = '', contentClassName = '', aside: pageAside = null, columns = null, gap = 24, rootKey = 'page' }) {
  const cm = useComments()
  const wrap = useRef(null)
  const root = useRef(null)
  const aside = useRef(null)
  const cards = useRef({})
  const ranges = useRef({})
  const [geo, setGeo] = useState({}) // id → { top (from the margin's top), rects (in the root), kind } | null (not on the page)
  const [heights, setHeights] = useState({})
  const [tick, setTick] = useState(0)
  const open = cm.here.filter((t) => t.status !== 'resolved')
  const own = !!pageAside
  const showMargin = own ? cm.wide && cm.side === 'comments' : cm.wide && (open.length > 0 || !!cm.draft)
  const items = [...open.map((t) => ({ id: t.id, anchor: t.anchor })), ...(cm.draft ? [{ id: DRAFT, anchor: cm.draft.anchor }] : [])]
  const activeId = cm.draft ? DRAFT : cm.activeId
  cm.surface.current = root.current

  // where every anchor is now; the highlights follow
  const measure = useCallback(() => {
    const r = root.current
    if (!r) return
    const rb = r.getBoundingClientRect()
    const top0 = (aside.current ?? r).getBoundingClientRect().top
    const next = {}
    ranges.current = {}
    for (const it of items) {
      const hit = resolveAnchor(r, it.anchor)
      if (!hit) { next[it.id] = null; continue }
      if (hit.range) ranges.current[it.id] = hit.range
      next[it.id] = { kind: it.anchor.kind, top: Math.round(hit.box.top - top0), rects: hit.rects.map((x) => ({ x: Math.round(x.left - rb.left), y: Math.round(x.top - rb.top), w: Math.round(x.width), h: Math.round(x.height) })) }
    }
    setGeo((g) => (same(g, next) ? g : next))
    paint(ranges.current, activeId)
  }, [JSON.stringify(items), activeId, showMargin]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => { measure() }, [measure, tick])
  useEffect(() => {
    const r = root.current
    if (!r) return undefined
    const ro = new ResizeObserver(() => setTick((t) => t + 1))
    ro.observe(r)
    const onResize = () => setTick((t) => t + 1)
    window.addEventListener('resize', onResize)
    r.addEventListener('scroll', onResize, true)
    // charts and lists draw in after mount
    const ts = [120, 450, 1200, 2400].map((ms) => setTimeout(onResize, ms))
    return () => { ro.disconnect(); window.removeEventListener('resize', onResize); r.removeEventListener('scroll', onResize, true); ts.forEach(clearTimeout) }
  }, [])
  useEffect(() => () => { try { window.CSS?.highlights?.delete('cm'); window.CSS?.highlights?.delete('cm-active') } catch { /* no highlight API */ } }, [])
  // the cards' heights, for the layout
  useLayoutEffect(() => {
    const h = {}
    for (const [id, el] of Object.entries(cards.current)) if (el) h[id] = el.offsetHeight
    setHeights((x) => (same(x, h) ? x : h))
  })

  // a click on a highlight, a ring or a marker opens its thread; a click elsewhere in the content closes the active one
  const onClick = (e) => {
    if (!window.getSelection()?.isCollapsed) return
    const el = pointTarget(root.current, e.target)
    const key = el?.getAttribute('data-ck')
    let hit = key ? open.find((t) => t.anchor.key === key && t.anchor.kind !== 'text') : null
    if (!hit) hit = open.find((t) => ranges.current[t.id] && inRects([...ranges.current[t.id].getClientRects()], e.clientX, e.clientY))
    if (hit) { if (cm.wide) { cm.setActive(hit.id); if (cm.side) cm.setSide('comments') } else cm.openPanel(hit.id) }
    else if (cm.activeId && cm.wide) cm.setActive(null)
  }

  const laid = layoutCards(items.filter((it) => geo[it.id]).map((it) => ({ id: it.id, top: geo[it.id].top, height: heights[it.id] ?? 96 })), { activeId })
  const bottom = Math.max(0, ...Object.entries(laid).map(([id, top]) => top + (heights[id] ?? 96)))
  return (
    <div ref={wrap} className={`flex flex-col gap-3 ${className}`}>
      <VersionNote />
      <div data-cm-margin={(showMargin && !own) || undefined} className={own ? 'grid items-start max-lg:!grid-cols-1' : showMargin ? 'grid items-start gap-6' : ''}
        style={own ? { gridTemplateColumns: columns ?? `minmax(0,1fr) ${MARGIN}px`, columnGap: gap, rowGap: 40 } : showMargin ? { gridTemplateColumns: `minmax(0,1fr) ${MARGIN}px` } : undefined}>
        <div ref={root} data-cm-root data-ck={rootKey} data-ck-kind="text" className={`relative min-w-0 ${contentClassName}`} onClick={onClick}>
          {children}
          <Marks geo={geo} open={open} activeId={activeId} onOpen={(id) => { if (cm.wide) { cm.setActive(id); if (cm.side) cm.setSide('comments') } else cm.openPanel(id) }} />
        </div>
        {own && !showMargin && pageAside}
        {showMargin && (
          <aside ref={aside} aria-label="Comments" className="relative min-w-0" style={{ minHeight: bottom }}>
            {items.map((it) => {
              if (!geo[it.id]) return null
              const t = open.find((x) => x.id === it.id)
              const active = it.id === activeId
              return (
                <div key={it.id} ref={(el) => { cards.current[it.id] = el }} data-thread={it.id}
                  onClick={() => t && !active && cm.setActive(it.id)}
                  onKeyDown={(e) => { if (e.key === 'Escape' && active && t && !e.defaultPrevented) cm.setActive(null) }}
                  className={`cm-card absolute left-0 right-0 rounded-xl border bg-raised p-3 ${active ? 'cm-card-active' : 'cursor-pointer'}`}
                  style={{ top: laid[it.id] ?? geo[it.id].top }}>
                  {it.id === DRAFT ? <DraftCard /> : <ThreadCard thread={t} active={active} />}
                </div>
              )
            })}
          </aside>
        )}
      </div>
      <SelectionToolbar rootRef={root} />
    </div>
  )
}

// the highlight API: one highlight for the open threads, a stronger one for the active thread (and the draft)
function paint(ranges, activeId) {
  const H = window.Highlight
  if (!H || !window.CSS?.highlights) return
  const rest = Object.entries(ranges).filter(([id]) => id !== activeId).map(([, r]) => r)
  const act = ranges[activeId] ? [ranges[activeId]] : []
  window.CSS.highlights.set('cm', new H(...rest))
  window.CSS.highlights.set('cm-active', new H(...act))
}

// rings and markers on commented cells and chart points
function Marks({ geo, open, activeId, onOpen }) {
  const ids = [...open.map((t) => t.id), ...(geo.__draft ? ['__draft'] : [])]
  return (
    <div className="pointer-events-none absolute -inset-3 z-[5] overflow-hidden" data-cm-ignore>
      {ids.map((id) => {
        const g = geo[id]
        if (!g || g.kind === 'text') return null
        const r = g.rects[0]
        const active = id === activeId
        const pt = g.kind === 'chart-point'
        const pad = pt ? 0 : 3
        const n = open.find((t) => t.id === id)?.comments.length ?? 0
        return (
          <div key={id}>
            <span className={`cm-ring absolute ${pt ? 'rounded-full' : 'rounded-[10px]'} ${active ? 'cm-ring-active' : ''}`}
              style={{ left: r.x - pad + 12, top: r.y - pad + 12, width: r.w + pad * 2, height: r.h + pad * 2 }} />
            {id !== '__draft' && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(id) }} aria-label={`Open the comment on this ${pt ? 'point' : 'cell'}`} title={`${n} ${n === 1 ? 'comment' : 'comments'}`}
                className={`cm-mark pointer-events-auto absolute grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 outline-none focus-visible:ring-2 focus-visible:ring-focus ${active ? 'cm-mark-active' : ''}`}
                style={{ left: r.x + r.w + 6, top: r.y + 2 }}>
                <MessageSquare size={10} strokeWidth={2.25} aria-hidden />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

// "This report was re-run …": on the latest version, a line when comments sit on an older one; on an older version, the note.
// The link opens that version when the page can (cm.openVersion); when it can't, it opens the panel, which lists them.
function VersionNote() {
  const cm = useComments()
  const v = cm.view
  const link = 'inline-flex items-center gap-1 rounded font-medium text-stone-900 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus'
  if (v.viewingOld) {
    return (
      <p role="status" data-cm-ignore className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-tint px-3 py-2 text-[13px] leading-[18px] text-stone-700">
        <MessageSquare size={14} className="shrink-0 text-stone-500" aria-hidden />
        <span>{v.note}</span>
        {cm.openVersion && <button type="button" onClick={() => cm.openVersion(v.latest.id)} className={link}>Open the {v.latest.label} version<ArrowRight size={13} aria-hidden /></button>}
      </p>
    )
  }
  if (!v.elsewhere.length) return null
  const e = v.elsewhere[0]
  return (
    <p role="status" data-cm-ignore className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-tint px-3 py-2 text-[13px] leading-[18px] text-stone-700">
      <MessageSquare size={14} className="shrink-0 text-stone-500" aria-hidden />
      <span>This report was re-run on {v.latest.label}. <span className="tabular-nums">{e.count}</span> open {e.count === 1 ? 'comment stays' : 'comments stay'} on the {e.label} version.</span>
      {/* a page with no way to open an older version: the panel lists those threads, to reply to and resolve */}
      {cm.openVersion
        ? <button type="button" onClick={() => cm.openVersion(e.version)} className={link}>Open that version<ArrowRight size={13} aria-hidden /></button>
        : <button type="button" onClick={() => cm.openPanel()} className={link}>See them in Comments<ArrowRight size={13} aria-hidden /></button>}
    </p>
  )
}
