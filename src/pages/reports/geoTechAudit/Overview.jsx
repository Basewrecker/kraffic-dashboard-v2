import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpDown, Check, Sparkles } from 'lucide-react'
import Card from '../../../components/dashboard/Card'
import { useCountUp } from '../../../components/ui/motion'
import { AREA, PRIORITIES, areaRows, markedFixedNote, priorityCounts, sortAreas, statusOf, summarize } from '../../../data/geoTechAudit'
import { productName } from '../../../store/workspace'
import { PriorityPill, affectedLabel, anchor, t2, t3 } from './parts'
import { AreaDot, AreaIcon, ChangePill, Ring, Sparkline } from './bits'
import FindingVisual from './Previews'

// The report's top: the AI summary, the hero (health score · severity · since last audit), Fix first, the areas'
// sparkline table, and the areas-only side nav. Sentiment's type: section titles 18/600, big numbers 26–32/600,
// labels regular and muted.
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const h2 = 'text-[18px] leading-[26px] font-semibold text-stone-900' // Sentiment's section title
const big = 'font-semibold tracking-[-0.02em] tabular-nums text-stone-900' // Sentiment's big numbers
const bigLg = `text-[26px] leading-[30px] lg:text-[32px] lg:leading-[36px] ${big}`

// a line that writes itself in once (first load only); reduced motion: all at once
function useTyped(text, on) {
  const [n, setN] = useState(on && !reduced() ? 0 : text.length)
  useEffect(() => {
    if (n >= text.length) return undefined
    const t = setTimeout(() => setN((x) => Math.min(text.length, x + 2)), 22)
    return () => clearTimeout(t)
  }, [n, text])
  return text.slice(0, n)
}

// ---- 1. AI summary
export function AiSummary({ a, first }) {
  const s = summarize(a)
  const typed = useTyped(s.headline, first)
  const [more, setMore] = useState(false)
  const shown = more ? s.points : s.points.slice(0, 3)
  return (
    <Card {...anchor('summary:ai')} className="gta-rise p-5 max-md:p-4 lg:p-6" style={{ '--i': 0 }}>
      <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-[26px] lg:leading-8" aria-label={s.headline}>
        <span aria-hidden>{typed}</span>{typed.length < s.headline.length && <span aria-hidden className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[2px] bg-ink" />}
      </h2>
      <p {...anchor('summary:ai:line')} className={`mt-1.5 max-w-[80ch] text-[15px] leading-[22px] ${t2}`}>{s.line}</p>
      <ul className="mt-4 flex flex-col gap-2 border-t border-[var(--div)] pt-4">
        {shown.map((p) => (
          <li key={p.id} {...anchor(`summary:point:${p.id}`)} className="flex gap-2.5 text-[14px] leading-[22px] text-stone-700">
            <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-stone-400" />{p.text}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {s.points.length > 3 ? (
          <button type="button" onClick={() => setMore((x) => !x)} aria-expanded={more}
            className="rounded text-[13px] leading-[18px] font-medium text-stone-700 outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">
            {more ? 'Show less' : `+ ${s.points.length - 3} more`}
          </button>
        ) : <span />}
        <span className={`inline-flex items-center gap-1.5 text-[12px] leading-4 ${t3}`}><Sparkles size={12} aria-hidden />Summarized by {productName()}</span>
      </div>
    </Card>
  )
}

// ---- 2. Hero: score, severity, since last audit
function Count({ value, first, className }) {
  const v = useCountUp(value, 700, first ? 0 : undefined)
  return <span className={className}>{v}</span>
}
export function Hero({ a, statuses, first }) {
  const pc = priorityCounts(a.findings, statuses)
  const open = pc.high + pc.medium + pc.low
  const { score, change, since } = a.trend
  const fixedNote = markedFixedNote(a.findings, statuses)
  const [bar, setBar] = useState(!first || reduced())
  useEffect(() => { const t = requestAnimationFrame(() => setBar(true)); return () => cancelAnimationFrame(t) }, [])
  return (
    <Card id="summary" className="gta-rise scroll-mt-20 overflow-hidden lg:scroll-mt-6" style={{ '--i': 1 }}>
      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col gap-6 p-5 max-md:p-4 sm:flex-row sm:items-center lg:p-6">
          {score != null && (
            <div {...anchor('summary:score')} className="flex items-center gap-4">
              <Ring value={score} label={`Health score ${score} of 100`}>
                <span className="text-center"><Count value={score} first={first} className={`block text-[32px] leading-9 ${big}`} /><span className={`block text-[12px] leading-4 ${t3}`}>of 100</span></span>
              </Ring>
              <div>
                <p className="text-[14px] leading-5 font-medium text-stone-900">Health score</p>
                {change != null && <p className="mt-1 flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-600"><ChangePill change={change} higherIsBetter /><span>since {since}</span></p>}
                {fixedNote && <p {...anchor('summary:score:marked-fixed')} className={`mt-1.5 text-[12px] leading-4 ${t3}`}>{fixedNote}</p>}
              </div>
            </div>
          )}
          <div {...anchor('summary:priority')} className="min-w-0 flex-1 sm:border-l sm:border-[var(--div)] sm:pl-6">
            <p className={`text-[13px] leading-[18px] ${t2}`}>{open} open {open === 1 ? 'finding' : 'findings'}</p>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
              {PRIORITIES.map((p) => (
                <li key={p.id} className="flex flex-col">
                  <Count value={pc[p.id]} first={first} className={bigLg} />
                  <span className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-600"><span className="h-1.5 w-1.5 rounded-full" style={{ background: p.dot }} aria-hidden />{p.label}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[var(--data-track)]" role="img" aria-label={PRIORITIES.map((p) => `${p.label} ${pc[p.id]}`).join(', ')}>
              {PRIORITIES.map((p) => pc[p.id] > 0 && <span key={p.id} className="gta-fill h-full" style={{ width: bar ? `${(pc[p.id] / Math.max(1, open)) * 100}%` : 0, background: p.dot }} />)}
            </div>
          </div>
        </div>
        {a.since && (
          <div className="border-t border-line bg-[var(--subtle-bg)] p-5 max-md:p-4 lg:border-l lg:border-t-0 lg:p-6">
            <p className="text-[14px] leading-5 font-medium text-stone-900">Since last audit <span className={`font-normal ${t3}`}>· {a.since.date}</span></p>
            <ul className="mt-3 grid grid-cols-3 gap-4">
              {[['new', 'New', a.since.added.length], ['fixed', 'Fixed', a.since.fixed.length], ['open', 'Still open', a.since.stillOpen.length]].map(([k, l, n]) => (
                <li key={k} {...anchor(`since:${k}`)} className="flex flex-col">
                  <Count value={n} first={first} className={`${bigLg} ${k === 'fixed' && n ? '!text-[var(--rep-up-fg)]' : ''}`} />
                  <span className={`mt-0.5 text-[13px] leading-[18px] ${t2}`}>{l}</span>
                </li>
              ))}
            </ul>
            {a.since.fixed.length > 0 && (
              <ul className="mt-4 flex flex-col gap-1">
                {a.since.fixed.map((f) => <li key={f.id} className={`flex items-center gap-2 text-[13px] leading-[18px] ${t2}`}><Check size={13} className="shrink-0 text-[var(--rep-up-fg)]" aria-hidden /><span className="truncate">{f.title}</span></li>)}
              </ul>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

// ---- Fix first: the High findings as rich cards with their mini preview
export function FixFirst({ a, statuses, go }) {
  const list = a.findings.filter((f) => f.priority === 'high')
  if (!list.length) return null
  return (
    <section aria-labelledby="fix-first-h">
      <h2 id="fix-first-h" className={h2}>Fix first</h2>
      <p className={`text-[14px] leading-5 ${t2}`}>The High findings. Each card opens its finding.</p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {list.map((f, i) => {
          const st = statusOf(f, statuses)
          return (
            <button key={f.id} type="button" {...anchor(`summary:fix-first:${f.id}`)} onClick={() => go(`finding-${f.id}`, f.id)}
              className="gta-rise group flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-5 text-left outline-none transition-colors duration-150 hover:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus max-md:p-4" style={{ '--i': 3 + i }}>
              <span className="flex items-center gap-2">
                <PriorityPill priority={f.priority} verify={f.verify} />
                <span className={`text-[13px] leading-[18px] tabular-nums ${t3}`}>No. {f.n} · {AREA[f.area].short} · {affectedLabel(f)}</span>
                {st !== 'open' && <span className="ml-auto inline-flex items-center gap-1 text-[13px] leading-[18px] text-[var(--rep-up-fg)]">{st === 'fixed' && <Check size={13} aria-hidden />}{st === 'fixed' ? 'Fixed' : 'Ignored'}</span>}
              </span>
              <span className={`mt-3 text-[16px] leading-6 font-semibold ${st === 'open' ? 'text-stone-900' : t3}`}>{f.title}</span>
              <span className="pointer-events-none mt-3 block"><FindingVisual f={f} mini /></span>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13px] leading-[18px] font-medium text-stone-700 group-hover:text-stone-900">Go to finding<ArrowDown size={13} aria-hidden /></span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ---- 3. Areas: the sparkline table (sortable by change and by open count; a row jumps to its section)
export function AreaTable({ a, statuses, go }) {
  const [sort, setSort] = useState({ key: 'order', dir: 'desc' })
  const rows = sortAreas(areaRows(a.findings, a.history, statuses), sort.key, sort.dir)
  const by = (key) => setSort((s) => (s.key !== key ? { key, dir: key === 'change' ? 'asc' : 'desc' } : { key, dir: s.dir === 'desc' ? 'asc' : 'desc' }))
  const head = (key, text) => (
    <button type="button" onClick={() => by(key)} aria-label={`Sort by ${text.toLowerCase()}`}
      className={`inline-flex items-center gap-1 rounded text-[13px] leading-[18px] font-medium outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus ${sort.key === key ? 'text-stone-900' : t3}`}>
      {text}<ArrowUpDown size={12} aria-hidden />
    </button>
  )
  const cols = 'grid-cols-[32px_minmax(0,1fr)_auto] md:grid-cols-[32px_minmax(0,1fr)_112px_88px_56px]'
  return (
    <section aria-labelledby="areas-h">
      <h2 id="areas-h" className={h2}>Areas</h2>
      <p className={`text-[14px] leading-5 ${t2}`}>Findings per area across the last {a.history.length > 1 ? `${a.history.length} audits` : 'audit'}.</p>
      <Card className="mt-3 overflow-hidden">
        <div className={`hidden h-10 items-center gap-x-4 border-b border-line bg-tint px-5 md:grid ${cols}`}>
          <span /><span className={`text-[13px] font-medium ${t3}`}>Area</span><span className={`text-[13px] font-medium ${t3}`}>Trend</span>
          <span className="flex justify-end">{head('change', 'Change')}</span><span className="flex justify-end">{head('open', 'Open')}</span>
        </div>
        <ul className="divide-y divide-[var(--div)]">
          {rows.map((r, i) => (
            <li key={r.id} {...anchor(`area-row:${r.id}`)}>
              <button type="button" onClick={() => go(`area-${r.id}`)}
                className={`grid w-full items-center gap-x-4 px-5 py-3 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:bg-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus max-md:px-4 ${cols}`}>
                <AreaIcon id={r.id} />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] leading-5 font-medium text-stone-900">{r.heading}</span>
                  <span className={`block truncate text-[13px] leading-[18px] ${t3}`}>{r.about}</span>
                </span>
                <span className="hidden md:block"><Sparkline values={r.series} i={i} label={`${r.short}: ${r.series.join(', ')} findings, oldest first`} /></span>
                <span className="hidden justify-end md:flex"><ChangePill change={r.change} /></span>
                <span className="flex items-center justify-end gap-3">
                  <span className="md:hidden"><ChangePill change={r.change} /></span>
                  <span className={`text-[22px] leading-7 ${big}`}>{r.open}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}

// ---- the side nav (lg+): areas only (icon, colour dot, open count), a highlight that slides to the one on screen
// stackArea (review mode): the nav follows the card in front instead of the scroll position
export function AreaNav({ a, statuses, go, stackArea = null }) {
  const items = a.areas.map((g) => ({ id: `area-${g.id}`, area: g.id, label: g.short, n: g.findings.filter((f) => statusOf(f, statuses) === 'open').length }))
  const [cur, setCur] = useState(items[0].id)
  const refs = useRef({})
  const [pill, setPill] = useState(null)
  useEffect(() => {
    const on = () => {
      const line = window.innerHeight * 0.3
      let best = items[0].id
      for (const it of items) { const el = document.getElementById(it.id); if (el && el.getBoundingClientRect().top <= line) best = it.id }
      setCur(best)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [items.map((x) => x.id).join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = stackArea ? `area-${stackArea}` : cur
  useLayoutEffect(() => { const el = refs.current[shown]; if (el) setPill({ y: el.offsetTop, h: el.offsetHeight }) }, [shown])
  return (
    <nav aria-label="Areas" className="sticky top-6">
      <ul className="relative flex flex-col gap-0.5">
        {pill && <span aria-hidden className="gta-slide absolute inset-x-0 top-0 rounded-md bg-tint" style={{ transform: `translateY(${pill.y}px)`, height: pill.h }} />}
        {items.map((it) => (
          <li key={it.id} ref={(el) => (refs.current[it.id] = el)} className="relative">
            <button type="button" onClick={() => go(it.id)} aria-current={shown === it.id ? 'location' : undefined}
              className={`flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-[14px] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-focus ${shown === it.id ? 'font-medium text-stone-900' : 'text-stone-600 hover:text-stone-900'}`}>
              <AreaIcon id={it.area} size={22} />
              <span className="min-w-0 flex-1 truncate">{it.label}</span>
              <AreaDot id={it.area} />
              {it.n != null && <span className={`w-5 text-right text-[13px] tabular-nums ${t3}`}>{it.n}</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

