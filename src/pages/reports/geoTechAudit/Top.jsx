import { useRef, useState, useEffect } from 'react'
import { ArrowDownRight, ArrowUpDown, ArrowUpRight, Bell, Download, Layers, LayoutGrid, List, ListFilter, RefreshCw, Sparkles } from 'lucide-react'
import BetaTag from '../../../components/ui/BetaTag'
import Checkbox from '../../../components/ui/Checkbox'
import ActionMenu from '../../../components/audit/ActionMenu'
import { Seg, useCountUp } from '../../../components/ui/motion'
import { UnreadPill, useNotificationsEntry } from '../../../notifications/Notifications'
import { AREAS, ORDERINGS, PRIORITIES, activeFilterCount, byPriority, headlineOf, markedFixedNote, summarize } from '../../../data/geoTechAudit'
import { productName } from '../../../store/workspace'
import { linkClick } from '../../../router'
import { anchor } from './parts'
import { AreaIcon, Avatar, ChangePill, TEAM } from './bits'

// The header (round 3) copies Fact Check's hero (pages/facts/WebsiteFactsPage.jsx): the card, the 22px bold title,
// the 13.5px supporting text, the 20px headline with 600-weight values, and the big figures (38px / 600, a 13px label
// under each). The AI summary is the headline; the stats row replaces the round-2 summary, score and since cards.
const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-focus'
const card = 'rounded-xl border border-line bg-surface' // Fact Check's card
const sub = 'text-[13.5px] leading-[19px] font-normal text-stone-600' // Fact Check: supporting, 400, secondary
const val = 'font-semibold text-stone-900' // Fact Check: values, 600, primary
const btn = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[14px] font-semibold transition-colors duration-150 disabled:opacity-50 ${focus}`
const primary = `${btn} bg-ink text-on-ink hover:bg-ink-hover` // Fact Check's primary
const secondary = `${btn} border border-line bg-surface text-stone-900 hover:border-[var(--color-line-strong)]` // and secondary

function Bellish() {
  const { shown, open, toggle } = useNotificationsEntry()
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden className="hidden h-5 w-px bg-line md:block" />
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={`Notifications${shown ? `, ${shown} unread` : ''}`}
        className={`relative grid h-9 w-9 place-items-center rounded-lg text-stone-600 transition-colors duration-150 hover:bg-tint hover:text-stone-900 ${focus} ${open ? 'bg-tint text-stone-900' : ''}`}>
        <Bell size={18} aria-hidden />
        {shown > 0 && <UnreadPill n={shown} className="absolute -right-1 -top-1 ring-2 ring-[var(--color-surface)]" />}
      </button>
    </span>
  )
}

// Fact Check's figure: a large number over a small label
function Figure({ n, label, tone = 'text-stone-900', first, extra = null, id }) {
  const v = useCountUp(n, 700, first ? 0 : undefined)
  return (
    <div {...anchor(`stat:${id}`)} className="flex min-w-[64px] flex-col">
      <span className="flex items-baseline gap-2"><b className={`num text-[38px] leading-[42px] font-semibold tracking-[-0.02em] tabular-nums ${tone}`}>{v}</b>{extra}</span>
      <span className="text-[13px] leading-[18px] text-stone-600">{label}</span>
    </div>
  )
}

export function Header({ a, state, statuses, first, onRun, onRerun, pdf }) {
  const report = state === 'report'
  const head = (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2.5"><h1 className="text-[22px] leading-7 font-bold tracking-[-0.02em] text-stone-900">GEO Tech Audit</h1><BetaTag tipAlign="left" className="-translate-y-[3px]" /></div>
        <a href={`https://${a.site.domain}`} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1 rounded ${sub} hover:text-stone-900 ${focus}`}>{a.site.domain}<ArrowUpRight size={13} aria-hidden /></a>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span data-comments-slot="header" className="contents" />
        {report && <span className={`num hidden ${sub} lg:inline`}>Audited {a.date} · {a.pagesSampled} pages</span>}
        {state === 'empty' && <button type="button" onClick={onRun} className={primary}><RefreshCw size={15} aria-hidden />Run GEO Tech Audit</button>}
        {report && <button type="button" onClick={(e) => onRerun(e.currentTarget)} aria-haspopup="dialog" className={secondary}><RefreshCw size={15} aria-hidden />Re-run</button>}
        {report && <a href={pdf} onClick={linkClick(pdf)} className={secondary}><Download size={15} aria-hidden />Download PDF</a>}
        <Bellish />
      </div>
    </div>
  )
  if (!report) return <section className={`${card} p-[22px] lg:p-7`}>{head}</section>
  const s = summarize(a)
  const pc = byPriority(a.findings)
  const note = markedFixedNote(a.findings, statuses)
  const { score, change, since } = a.trend
  return (
    <section className={`${card} flex flex-col gap-5 p-[22px] lg:p-7`} {...anchor('header')}>
      {head}
      <div {...anchor('summary:ai')}>
        {/* the AI summary as the headline: Fact Check's 20px line, values in 600 primary */}
        <p className="max-w-[860px] text-[24px] leading-[32px] font-normal tracking-[-0.015em] text-stone-600 [text-wrap:pretty] lg:text-[28px] lg:leading-[36px]">
          {headlineOf(a).map((x, i) => (x.b ? <b key={i} className={`num ${val}`}>{x.t}</b> : <span key={i}>{x.t}</span>))}
        </p>
        <p {...anchor('summary:ai:line')} className="mt-2 max-w-[860px] text-[15.5px] leading-[23px] text-stone-600">{s.line}</p>
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] leading-4 text-stone-500"><Sparkles size={12} aria-hidden />Summarized by {productName()}</p>
      </div>
      <div className="flex flex-wrap items-end gap-x-9 gap-y-4 border-t border-[var(--div)] pt-5">
        {score != null && <Figure id="health" n={score} label={note ? <>Health · <span className="text-stone-500">{note}</span></> : 'Health'} first={first} extra={change != null ? <span title={`since ${since}`}><ChangePill change={change} higherIsBetter /></span> : null} />}
        {PRIORITIES.map((p) => <Figure key={p.id} id={p.id} n={pc[p.id]} label={<span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full" style={{ background: p.dot }} aria-hidden />{p.label}</span>} first={first} tone={p.id === 'high' && pc.high ? 'text-negative' : 'text-stone-900'} />)}
        {a.since && <Figure id="fixed-since" n={a.since.fixed.length} label={`Fixed since ${a.since.date}`} first={first} tone={a.since.fixed.length ? 'text-[var(--rep-up-fg)]' : 'text-stone-900'} />}
      </div>
    </section>
  )
}

// ---- the toolbar: Board · List · Review, Filter, Ordering; then the area chips
export const VIEWS = [
  { value: 'board', label: <span className="inline-flex items-center gap-1.5"><LayoutGrid size={14} aria-hidden />Board</span> },
  { value: 'list', label: <span className="inline-flex items-center gap-1.5"><List size={14} aria-hidden />List</span> },
  { value: 'review', label: <span className="inline-flex items-center gap-1.5"><Layers size={14} aria-hidden />Review</span> },
]
const toolBtn = `inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13.5px] font-medium text-stone-900 transition-colors duration-150 hover:border-[var(--color-line-strong)] ${focus}`
export function Toolbar({ view, setView, filters, setFilters, ordering, setOrdering, chips }) {
  const n = activeFilterCount(filters)
  const toggle = (key, v) => setFilters((fl) => { const s = new Set(fl[key]); s.has(v) ? s.delete(v) : s.add(v); return { ...fl, [key]: s } })
  return (
    <div className="flex flex-col gap-3" {...anchor('toolbar')}>
      <div className="flex flex-wrap items-center gap-2">
        <Seg label="View" value={view} onChange={setView} options={VIEWS} />
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
        <FilterMenu filters={filters} toggle={toggle} setFilters={setFilters} n={n} />
        <ActionMenu label={`Ordering: ${ORDERINGS.find((o) => o.id === ordering).label}`} heading="Order by" align="left" className={toolBtn}
          items={ORDERINGS.map((o) => ({ label: o.label, checked: o.id === ordering, onClick: () => setOrdering(o.id) }))}>
          <ArrowUpDown size={14} aria-hidden />Ordering<span className="font-normal text-stone-500">· {ORDERINGS.find((o) => o.id === ordering).label}</span>
        </ActionMenu>
        {n > 0 && <button type="button" onClick={() => setFilters({ areas: new Set(), priorities: new Set(), assignees: new Set(), onlyNew: false })} className={`rounded px-1 text-[13px] font-medium text-stone-600 hover:text-stone-900 ${focus}`}>Clear</button>}
      </div>
      {/* the area chips: icon, open count and the change since the audit before; a chip filters to its area */}
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by area">
        {chips.map((c) => {
          const on = filters.areas.has(c.id)
          return (
            <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle('areas', c.id)} {...anchor(`area-chip:${c.id}`)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[13px] transition-colors duration-150 ${focus} ${on ? 'border-ink bg-surface text-stone-900' : 'border-line bg-surface text-stone-700 hover:border-[var(--color-line-strong)]'}`}>
              <AreaIcon id={c.id} size={24} />
              <span className="font-medium">{c.short}</span>
              <span className="font-semibold tabular-nums text-stone-900">{c.open}</span>
              {c.change != null && c.change !== 0 && (
                <span className={`inline-flex items-center text-[12px] font-semibold tabular-nums ${c.change < 0 ? 'text-[var(--rep-up-fg)]' : 'text-[var(--rep-down-fg)]'}`} title={`${c.change < 0 ? 'Fewer' : 'More'} than the audit before`}>
                  {c.change < 0 ? <ArrowDownRight size={13} aria-hidden /> : <ArrowUpRight size={13} aria-hidden />}{Math.abs(c.change)}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function FilterMenu({ filters, toggle, setFilters, n }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const out = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  const row = 'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-stone-900 hover:bg-tint'
  const group = 'px-2 pb-1 pt-2 text-[12px] leading-4 font-medium text-stone-500'
  return (
    <div ref={wrap} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" className={toolBtn}>
        <ListFilter size={14} aria-hidden />Filter{n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[11px] font-semibold text-on-ink tabular-nums">{n}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Filter findings" className="absolute left-0 top-full z-30 mt-1 w-64 rounded-lg border border-line bg-raised p-1 shadow-md">
          <p className={group}>Area</p>
          {AREAS.map((x) => <label key={x.id} className={row}><Checkbox checked={filters.areas.has(x.id)} onChange={() => toggle('areas', x.id)} /><AreaIcon id={x.id} size={18} />{x.short}</label>)}
          <p className={group}>Priority</p>
          {PRIORITIES.map((p) => <label key={p.id} className={row}><Checkbox checked={filters.priorities.has(p.id)} onChange={() => toggle('priorities', p.id)} /><span className="h-1.5 w-1.5 rounded-full" style={{ background: p.dot }} aria-hidden />{p.label}</label>)}
          <p className={group}>Assignee</p>
          {[...TEAM, null].map((m) => <label key={m?.id ?? 'none'} className={row}><Checkbox checked={filters.assignees.has(m?.id ?? 'none')} onChange={() => toggle('assignees', m?.id ?? 'none')} /><Avatar member={m} size={18} />{m ? m.name : 'Unassigned'}</label>)}
          <div className="my-1 h-px bg-line" />
          <label className={row}><Checkbox checked={filters.onlyNew} onChange={() => setFilters((fl) => ({ ...fl, onlyNew: !fl.onlyNew }))} />New since the last audit</label>
        </div>
      )}
    </div>
  )
}

