import { useLayoutEffect, useRef, useState } from 'react'
import { Check, Flag, MessageSquare } from 'lucide-react'
import { AREA, PRIORITY, STATUS_LABEL, commentCount, plural } from '../../../data/geoTechAudit'
import { anchor, t3 } from './parts'
import { AreaIcon, Avatar, NewChip, TEAM } from './bits'

// The board (round 3, after the owner's Linear-style reference): To fix · In progress · For review · Fixed, each with
// its status icon and count. A card: title; area (its icon and name); a chip row (priority flag, pages, comments, New);
// the assignee on the right (a dashed slot when nobody). High cards carry a thin red top edge.
// Drag: the card lifts and tilts with a shadow, a soft slot shows where it lands, the other cards slide (FLIP).
// Keyboard: arrows move focus between cards, Shift + ←/→ moves the card a column, Enter opens it. Moves are announced.
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// a status as a small ring: To fix empty, In progress half, For review three quarters, Fixed a green check
export function StatusIcon({ status, size = 14 }) {
  if (status === 'fixed') return <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-[var(--rep-up-fg)]" style={{ width: size, height: size }}><Check size={size - 5} strokeWidth={3} className="text-[var(--color-surface)]" /></span>
  const part = { todo: 0, progress: 0.5, review: 0.75, ignored: 0 }[status] ?? 0
  const cx = size / 2, r = size / 2 - 1.25, ri = r - 2
  // the filled part as a pie slice from 12 o'clock, clockwise
  const end = 2 * Math.PI * part - Math.PI / 2
  const slice = part > 0 && `M${cx},${cx} L${cx},${cx - ri} A${ri},${ri} 0 ${part > 0.5 ? 1 : 0} 1 ${(cx + ri * Math.cos(end)).toFixed(2)},${(cx + ri * Math.sin(end)).toFixed(2)} Z`
  return (
    <svg width={size} height={size} aria-hidden className={`shrink-0 ${status === 'ignored' ? 'opacity-50' : ''}`}>
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="var(--color-stone-500)" strokeWidth="1.5" strokeDasharray={status === 'ignored' ? '2 2' : undefined} />
      {slice && <path d={slice} fill="var(--color-stone-600)" />}
    </svg>
  )
}

const chip = 'inline-flex h-6 items-center gap-1 rounded-md border border-line px-1.5 text-[12px] leading-4 tabular-nums'
// the priority as a flag chip (red High, amber Medium, grey Low)
export const FlagChip = ({ priority }) => (
  <span className={`${chip} ${PRIORITY[priority].text}`} title={`${PRIORITY[priority].label} priority`}>
    <Flag size={12} strokeWidth={2.25} style={{ color: PRIORITY[priority].dot }} fill={PRIORITY[priority].dot} aria-hidden />{PRIORITY[priority].label}
  </span>
)

export function Card({ f, status, ownerId, isNew, confirmed, onOpen, dragging, lifted, style, className = '', ...rest }) {
  const member = TEAM.find((m) => m.id === ownerId) ?? null
  const comments = commentCount(f.events)
  const ignored = status === 'ignored'
  return (
    <div {...rest} {...anchor(`card:${f.id}`)} data-card={f.id} role="button" tabIndex={0} aria-roledescription="Draggable card"
      aria-label={`${f.title}. ${PRIORITY[f.priority].label} priority. ${STATUS_LABEL[status]}.${member ? ` Assigned to ${member.name}.` : ' Unassigned.'}`}
      onClick={() => !dragging && onOpen(f.id)}
      className={`group relative flex cursor-grab select-none flex-col gap-2 overflow-hidden rounded-xl border border-line bg-surface p-3 text-left outline-none transition-[border-color,box-shadow,opacity] duration-150 hover:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus active:cursor-grabbing ${className} ${lifted ? 'rotate-[2.5deg] scale-[1.02] shadow-[0_16px_32px_rgb(0_0_0_/_0.16)]' : 'shadow-[0_1px_2px_rgb(0_0_0_/_0.04)]'} ${ignored ? 'opacity-55' : ''}`}
      style={style}>
      {f.priority === 'high' && <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-[var(--negative)]" />}
      <p className={`text-[14px] leading-5 font-medium ${ignored ? 'text-stone-500' : 'text-stone-900'}`}>{f.title}</p>
      <p className={`-mt-1 flex items-center gap-1.5 text-[12.5px] leading-4 ${t3}`}><AreaIcon id={f.area} size={16} />{AREA[f.area].short}{f.n ? <span className="tabular-nums"> · No. {f.n}</span> : null}</p>
      <div className="flex items-center gap-1.5">
        <FlagChip priority={f.priority} />
        {f.pages.length > 0 && <span className={`${chip} text-stone-600`}>{plural(f.pages.length, 'page')}</span>}
        {comments > 0 && <span className={`${chip} text-stone-600`} title={plural(comments, 'comment')}><MessageSquare size={12} aria-hidden />{comments}</span>}
        {isNew && <NewChip />}
        {ignored && <span className={`${chip} text-stone-500`}>Ignored</span>}
        {confirmed && <span className={`${chip} gta-pop border-transparent bg-[var(--rep-up-bg)] text-[var(--rep-up-fg)]`}><Check size={12} strokeWidth={2.5} aria-hidden />Confirmed</span>}
        <span className="ml-auto"><Avatar member={member} size={22} /></span>
      </div>
    </div>
  )
}

export default function Board({ cols, statusFor, ownerOf, isNew, justConfirmed, onMove, onOpen, announce }) {
  const [drag, setDrag] = useState(null) // { id, from, x, y, ox, oy, w, h, over, moved }
  const start = useRef(null)
  const root = useRef(null)
  const before = useRef(null)
  const suppress = useRef(false) // the click that ends a drag doesn't open the card
  const open = (id) => { if (!suppress.current) onOpen(id) }

  // the other cards slide into place after a move (FLIP); reduced motion: they just move
  const snapshot = () => { before.current = new Map([...root.current.querySelectorAll('[data-card]')].map((el) => [el.dataset.card, el.getBoundingClientRect()])) }
  useLayoutEffect(() => {
    if (!before.current || reduced()) { before.current = null; return }
    const prev = before.current
    before.current = null
    root.current.querySelectorAll('[data-card]').forEach((el) => {
      const was = prev.get(el.dataset.card)
      if (!was) return
      const now = el.getBoundingClientRect()
      const dx = was.left - now.left, dy = was.top - now.top
      if (!dx && !dy) return
      el.style.transition = 'none'
      el.style.transform = `translate(${dx}px, ${dy}px)`
      requestAnimationFrame(() => { el.style.transition = 'transform 320ms cubic-bezier(.34,1.3,.64,1)'; el.style.transform = '' })
    })
  })
  const move = (id, to) => { snapshot(); onMove(id, to) }

  const colAt = (x, y) => document.elementsFromPoint(x, y).find((el) => el.dataset?.col)?.dataset.col ?? null
  const onPointerDown = (e, f) => {
    if (e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    start.current = { id: f.id, from: statusFor(f) === 'ignored' ? 'todo' : statusFor(f), sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, h: r.height }
  }
  const onPointerMove = (e) => {
    const s = start.current
    if (!s) return
    if (!drag && Math.hypot(e.clientX - s.sx, e.clientY - s.sy) < 5) return
    setDrag({ ...s, x: e.clientX, y: e.clientY, over: colAt(e.clientX, e.clientY) ?? s.from, moved: true })
  }
  const onPointerUp = () => {
    const d = drag
    start.current = null
    if (!d) return
    suppress.current = true
    setTimeout(() => { setDrag(null); suppress.current = false }, 0)
    if (d.over && d.over !== d.from) move(d.id, d.over)
  }

  // keyboard: arrows move focus, Shift + ←/→ moves the card a column
  const onKey = (e, f, ci, i) => {
    const focus = (c, k) => { const list = root.current.querySelectorAll(`[data-col="${cols[c].id}"] [data-card]`); list[Math.max(0, Math.min(list.length - 1, k))]?.focus() }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(f.id); return }
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      const to = ci + (e.key === 'ArrowRight' ? 1 : -1)
      if (to < 0 || to >= cols.length) return
      move(f.id, cols[to].id)
      announce(`${f.title} moved to ${cols[to].id === 'fixed' ? 'For review: re-run to confirm' : cols[to].label}`)
      requestAnimationFrame(() => root.current.querySelector(`[data-card="${f.id}"]`)?.focus())
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); focus(ci, i + (e.key === 'ArrowDown' ? 1 : -1)) }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const c = ci + (e.key === 'ArrowRight' ? 1 : -1)
      if (c >= 0 && c < cols.length) focus(c, i)
    }
  }

  const dragged = drag && cols.flatMap((c) => c.cards).find((f) => f.id === drag.id)
  return (
    <div ref={root} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} {...anchor('board')}
      className="grid gap-3 overflow-x-auto pb-2 [grid-template-columns:repeat(4,minmax(240px,1fr))]">
      {cols.map((c, ci) => {
        const target = drag?.moved && drag.over === c.id && drag.from !== c.id
        return (
          <section key={c.id} data-col={c.id} aria-label={`${c.label}, ${plural(c.cards.length, 'finding')}`}
            className={`gta-col flex min-h-[320px] flex-col gap-2 rounded-2xl p-2 transition-colors duration-150 ${target ? 'bg-[color-mix(in_srgb,var(--ink)_6%,var(--tint))]' : 'bg-tint'}`} style={{ '--c': ci }}>
            <header className="flex h-9 items-center gap-2 px-2">
              <StatusIcon status={c.id} />
              <h3 className="text-[14px] leading-5 font-semibold text-stone-900">{c.label}</h3>
              <span className={`text-[13px] tabular-nums ${t3}`}>{c.cards.length}</span>
            </header>
            {c.cards.map((f, i) => {
              const isDragged = drag?.moved && drag.id === f.id
              return isDragged
                ? <div key={f.id} aria-hidden className="rounded-xl border border-dashed border-[var(--color-line-strong)] bg-[color-mix(in_srgb,var(--color-surface)_50%,transparent)]" style={{ height: drag.h }} />
                : <Card key={f.id} f={f} status={statusFor(f)} ownerId={ownerOf(f)} isNew={isNew(f.id)} confirmed={justConfirmed.has(f.id) || f.resolved} onOpen={open}
                  className="gta-card" style={{ '--i': i }}
                  onPointerDown={(e) => onPointerDown(e, f)} onKeyDown={(e) => onKey(e, f, ci, i)} />
            })}
            {target && <div aria-hidden className="rounded-xl bg-[color-mix(in_srgb,var(--color-surface)_60%,transparent)] ring-1 ring-inset ring-[var(--color-line-strong)]" style={{ height: drag.h }} />}
            {!c.cards.length && !target && <EmptyColumn id={c.id} />}
          </section>
        )
      })}
      {dragged && drag.moved && (
        <div aria-hidden className="pointer-events-none fixed z-50" style={{ left: drag.x - drag.ox, top: drag.y - drag.oy, width: drag.w }}>
          <Card f={dragged} status={statusFor(dragged)} ownerId={ownerOf(dragged)} isNew={isNew(dragged.id)} onOpen={() => {}} lifted dragging />
        </div>
      )}
    </div>
  )
}

// a column with nothing in it says what lands there
const EMPTY = {
  todo: ['Nothing to fix', 'Every finding is on its way.'],
  progress: ['Nothing in progress', 'Drag a card here when someone starts on it.'],
  review: ['Nothing waiting for review', 'A finding you mark fixed waits here until the next audit confirms it.'],
  fixed: ['Nothing confirmed yet', 'A re-audit that no longer finds an issue moves it here.'],
}
function EmptyColumn({ id }) {
  return (
    <div {...anchor(`column-empty:${id}`)} className="grid min-h-[168px] place-items-center rounded-xl border border-dashed border-line px-4 py-8 text-center">
      <span>
        <span className="mx-auto mb-2 grid w-fit place-items-center"><StatusIcon status={id} size={18} /></span>
        <span className="block text-[13px] leading-[18px] font-medium text-stone-700">{EMPTY[id][0]}</span>
        <span className={`mt-0.5 block text-[12px] leading-4 ${t3}`}>{EMPTY[id][1]}</span>
      </span>
    </div>
  )
}

