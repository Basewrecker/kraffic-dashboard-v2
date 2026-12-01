import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Bar, BarChart as RBarChart, CartesianGrid, Cell, LabelList, Line, LineChart as RLineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, usePlotArea, useXAxisScale, useYAxisScale } from 'recharts'
import { useIsMobile } from '../../hooks/useMedia'
import { BarChart3, Check, ChevronDown, LineChart, TrendingUp } from 'lucide-react'
import Card from './Card'
import { chart } from '../../theme/chart'
import { defaultRange, getHistory, historyManyPreview, historyRanges } from '../../data/mock'
import { historyMany } from '../../data/historyMany'
import { brandName } from '../../utils/brand'
import { BRIDGE_DASH, drawnRivals, groupedBarSize, historyInsight, lonePoints as lonePointsOf, MAX_RIVALS, pickRival, picksFrom, seriesStyle, tooltipTone } from '../../utils/historyChart' // as the app: seriesStyle, tooltipTone (hover focus)
import Segmented from './Segmented'
import Switch from '../ui/Switch'
import SiteLogo from '../ui/SiteLogo'
import { useBrandView } from '../../hooks/useBrandView'
import Insight, { hlOpacity, useExplain } from '../ui/Insight'
import { sourceLine } from './insights'
import { useTracking } from '../../store/trackingSettings'
import { aiModeSplit, engineGaps, engineName, engineScale, hasResult, setupPreview } from '../../data/brandViews'
import NoResult from '../ui/NoResult'
import HistoryHoverCard from './HistoryHoverCard'
import { useCardInsight } from './cardInsights'
import { useBrandColors } from '../../hooks/useBrandColors' // one colour per brand, the same as Share of voice

// colours follow the slots, set once per render by the card: the focal brand ("Viewing as") is ink; the 3 competitors
// drawn are slots 0–2 (by share, or as picked in "All N brands"). Trend and Share views: indigo, red,
// green. Growth view: the graphite steps c1–c3, since red there means a drop. Never more than 3 colours + ink.
let FOCAL = { key: null }
let SLOT = {} // series key → 0 | 1 | 2
const slotOf = (s) => SLOT[s.key] ?? 2
const color = (s) => (s.key === FOCAL.key ? chart.you : chart[`c${slotOf(s) + 1}`])
// the Overview's Trend and Share views (lines, bars, chips, tooltips) take each brand's palette colour by rank
// (utils/brandColors.js rankColors, the map Share of voice uses, the account's brand included); Growth keeps the graphite steps, and
// Reports (a dataset) the slot colours
let BRANDC = {} // series key → CSS colour, set per render
// app (owner, 2026-11-15): the brand viewed is ink; competitors indigo, red, green by share rank (line-1…3); a 4th and
// later competitor the neutral greys (data-c1…c4)
const lineColor = (s) => BRANDC[s.key] ?? (s.key === FOCAL.key ? chart.lineYou : slotOf(s) < 3 ? chart[`line${slotOf(s) + 1}`] : chart[`c${((slotOf(s) - 3) % 4) + 1}`])
const barColor = (s) => ({ fill: lineColor(s), opacity: 1 })
const ANIM = { animationDuration: 500, animationEasing: 'ease-out' }
// the unit of the values: '%' (share, the Overview) or a count (Reports: prompts named, prompts they win), set per render
let UNIT = { pct: true, one: 'point', many: 'points' }
const val = (v) => (v == null ? '—' : UNIT.pct ? `${v}%` : `${v}`) // no value (no result): "—", never "null%"
const units = (n) => `${n} ${Math.abs(n) === 1 ? UNIT.one : UNIT.many}`

// no fontFamily: ticks inherit --font-sans so they follow the font switcher
const tick = { fontSize: 13, fontWeight: 400, fill: 'var(--color-stone-500)', className: 'num' }

// ---- ALL view state lives in one object, mirrored to the URL so the view is shareable and survives refresh:
//      ?compare=off&hide=ordinary&period=monthly&chart=line&range=last-6m
const DEFAULT_VIEW = { compare: true, hidden: [], granularity: 'weekly', chart: 'line', range: defaultRange.weekly, picks: null }
// ?brands=a,b,c: the competitors on the chart, in slot order (none: the top 3 by share). An older link's ?swap=<key>
// still opens with that brand in the 3rd slot.
function readView(historySeries) {
  const q = new URLSearchParams(window.location.search)
  const granularity = ['daily', 'monthly'].includes(q.get('period')) ? q.get('period') : 'weekly'
  const range = historyRanges[granularity].some((r) => r.id === q.get('range')) ? q.get('range') : defaultRange[granularity]
  const hidden = (q.get('hide') ?? '').split(',').filter((k) => historySeries.some((c) => c.key === k))
  return {
    compare: q.get('compare') !== 'off',
    hidden,
    granularity,
    chart: ['line', 'bar', 'growth'].includes(q.get('chart')) ? q.get('chart') : DEFAULT_VIEW.chart,
    range,
    picks: q.get('brands') ? q.get('brands').split(',').filter((k) => historySeries.some((c) => c.key === k))
      : historySeries.some((c) => c.key === q.get('swap')) ? { swap: q.get('swap') } : null,
  }
}
function writeView(v) {
  const q = new URLSearchParams(window.location.search)
  const set = (k, val, def) => (val === def ? q.delete(k) : q.set(k, val))
  set('compare', v.compare ? 'on' : 'off', 'on')
  set('hide', v.hidden.join(','), '')
  set('period', v.granularity, DEFAULT_VIEW.granularity)
  set('chart', v.chart, DEFAULT_VIEW.chart)
  set('range', v.range, defaultRange[v.granularity])
  q.delete('swap')
  set('brands', Array.isArray(v.picks) ? v.picks.join(',') : '', '')
  const qs = q.toString()
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`)
}

// the range as a menu (the Brands menu's look): the neutral row tint on hover / focus and a check on the one picked,
// never the browser's own select colours (it showed a red fill). Esc, a click outside or Tab closes it; ↑↓ move.
function RangeSelect({ granularity, value, onChange }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const btn = useRef(null)
  const menu = useRef(null)
  const opts = historyRanges[granularity]
  const current = opts.find((r) => r.id === value) ?? opts[0]
  const ITEM = '[role=menuitemradio]'
  useEffect(() => {
    if (!open) return undefined
    ;(menu.current?.querySelector(`${ITEM}[aria-checked=true]`) ?? menu.current?.querySelector(ITEM))?.focus()
    const out = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', out)
    return () => document.removeEventListener('mousedown', out)
  }, [open])
  const onKey = (e) => {
    const els = [...(menu.current?.querySelectorAll(ITEM) ?? [])]
    const i = els.indexOf(document.activeElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus() }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }
  const pick = (id) => { setOpen(false); btn.current?.focus(); if (id !== value) onChange(id) }
  return (
    <div ref={wrap} className="relative shrink-0" onKeyDown={open ? onKey : undefined}>
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Time range: ${current?.label}`} onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-raised pl-3.5 pr-3 text-small font-medium text-stone-600 outline-none transition-colors duration-150 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">
        {current?.label}
        <ChevronDown size={13} className={`text-stone-500 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div ref={menu} role="menu" aria-label="Time range"
          className="absolute right-0 top-full z-30 mt-1 w-44 rounded-lg border border-line bg-raised p-1 shadow-md motion-safe:animate-[fade-in_120ms_ease-out]">
          {opts.map((r) => {
            const on = r.id === current?.id
            return (
              <button key={r.id} type="button" role="menuitemradio" aria-checked={on} onClick={() => pick(r.id)}
                className={`flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] leading-[18px] outline-none hover:bg-tint focus-visible:bg-tint ${on ? 'font-medium text-stone-900' : 'text-stone-600'}`}>
                <span className="min-w-0 flex-1">{r.label}</span>
                <Check size={14} strokeWidth={2.5} className={`shrink-0 text-ink ${on ? '' : 'invisible'}`} aria-hidden />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// line-mode legend checkbox: filled + check when on, colored outline when off
function LegendBox({ color: c, checked }) {
  return (
    <span
      aria-hidden
      className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] transition-[background-color,box-shadow] duration-150 ease-out"
      style={checked ? { background: c } : { boxShadow: `inset 0 0 0 1.5px ${c}` }}
    >
      {/* white in light; near-black in dark, where the ink box is near-white */}
      {checked && <Check size={12} strokeWidth={3} style={{ color: 'var(--line-check)' }} />}
    </span>
  )
}

const fmtDelta = (d) => (d == null ? '—' : d > 0 ? `+${d}` : d < 0 ? `−${Math.abs(d)}` : '0') // a gap is "—", never 0
// app (owner, 2026-11-07; 2026-11-15: 150ms ease-out): GA4-style focus on hover: the lines, dots and bars ease to their focus look;
// with prefers-reduced-motion they switch at once
const FOCUS_FX = 'motion-safe:[&_.recharts-line-curve]:transition-[stroke-opacity,stroke-width] motion-safe:[&_.recharts-line-curve]:duration-150 motion-safe:[&_.recharts-line-curve]:ease-out motion-safe:[&_.recharts-line-dots_g]:transition-opacity motion-safe:[&_.recharts-line-dots_g]:duration-150 motion-safe:[&_.recharts-line-dots_g]:ease-out motion-safe:[&_.recharts-bar-rectangle_path]:transition-[fill-opacity] motion-safe:[&_.recharts-bar-rectangle_path]:duration-150 motion-safe:[&_.recharts-bar-rectangle_path]:ease-out'
const listNames = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

// The hover card's title: the period, then the day it was scanned. Weekly "Week of Oct 26 · synced Wed Oct 28" (the
// week's Monday, then the scan's day); daily "Wed Oct 28"; monthly the month as the axis prints it. Data with no dates
// (Reports' datasets): the axis label.
const UTC = { timeZone: 'UTC' }
export function hoverTitle(p, granularity) {
  if (!p) return ''
  const so = p.current ? ' · so far' : ''
  if (!p.iso || granularity === 'monthly') return `${p.date}${so}`
  const d = new Date(`${String(p.iso).slice(0, 10)}T12:00:00Z`)
  const day = `${d.toLocaleDateString('en-US', { weekday: 'short', ...UTC })} ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...UTC })}`
  if (granularity === 'daily') return `${day}${so}`
  const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return `Week of ${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...UTC })} · synced ${day}${so}`
}

// app (owner, 2026-11-07): GA4-style focus on hover: `focus` (a series key or null); the focused brand's row white, the
// others muted; no focus: the brand viewed leads. The shared dark hover card (HistoryHoverCard), every brand on the
// chart, highest value first (no value last, as "—")
function HistoryTooltip({ active, payload, series, compare, unit, granularity, lone = {}, focus = null, onFocusBrand }) {
  if (!active || !payload?.length) return null
  const p = payload[0]?.payload
  const YOU = FOCAL.key
  const v = (s) => p?.[s.key]
  const rows = [...series].sort((a, b) => (v(b) ?? -Infinity) - (v(a) ?? -Infinity) || (b.key === YOU) - (a.key === YOU)).map((s) => ({
    key: s.key, color: lineColor(s), ink: s.key === YOU, domain: UNIT.pct ? s.label : null, name: brandName(s.label), value: val(v(s)),
    focus: tooltipTone(s.key, focus) === 'focus', lead: s.key === YOU,
  }))
  const notes = [
    // why a brand with a single point has no earlier ones
    ...series.filter((s) => lone[s.key] && lone[s.key].date === p?.date).map((s) => lone[s.key].why),
    // the engines left out of this period (they didn't run)
    ...(p?.notRun?.length > 0 ? [`${listNames(p.notRun.map(engineName))} didn’t run`] : []),
  ]
  return <HistoryHoverCard title={hoverTitle(p, granularity)} rows={rows} notes={notes} onFocusRow={onFocusBrand}
    footer={!compare && p?.delta != null ? { label: `vs last ${unit}`, change: p.delta } : null} />
}

function Stat({ label, children }) {
  return (
    <div>
      <div className="text-[13px] leading-[18px] text-stone-600">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1.5 text-[22px] leading-7 font-semibold text-stone-900 tabular-nums">{children}</div>
    </div>
  )
}

// growth label above each bar / point ("+3", "−1"); negative in --negative
function GrowthLabel({ x, y, width = 0, value }) {
  if (value == null) return null
  return (
    <text x={x + width / 2} y={y - 10} textAnchor="middle" fontSize={12} fontWeight={500} className="num" fill={value < 0 ? 'var(--color-negative)' : 'var(--color-stone-600)'}>
      {fmtDelta(value)}
    </text>
  )
}

const signClass = (d) => (d < 0 ? 'text-negative' : 'text-stone-900')

// Growth hover card: the change per brand with its "64% → 66%" (a period with no result on either side: "—")
function GrowthTooltip({ active, payload, series, granularity, focus = null, onFocusBrand }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const YOU = FOCAL.key
  const rows = series.map((s) => ({
    key: s.key, color: color(s), ink: s.key === YOU, domain: UNIT.pct ? s.label : null, name: brandName(s.label), lead: s.key === YOU,
    focus: tooltipTone(s.key, focus) === 'focus', change: p[s.key] ?? null,
    value: p[s.key] == null ? '—' : `${val(p.prevs[s.key])} → ${val(p.values[s.key])}`,
  }))
  return <HistoryHoverCard title={hoverTitle(p.values, granularity)} rows={rows} onFocusRow={onFocusBrand} />
}

// Growth bar: positive → rounded top; negative → rounded bottom (and red for "you"); zero → 2px stub on the zero line.
// solid on both sides of the scoring marker
function GrowthBar({ x, y, width, height, value, fill, fillOpacity, you }) {
  if (value == null || !(width > 0)) return null
  // a 0-value bar has height 0 and sits exactly on the zero line
  if (value === 0) return <rect x={x} y={y - 1} width={width} height={2} fill={chart.c3} />
  const top = Math.min(y, y + height), h = Math.abs(height)
  const r = Math.min(6, width / 2, h)
  const neg = value < 0
  const d = neg
    ? `M${x},${top} H${x + width} V${top + h - r} A${r},${r} 0 0 1 ${x + width - r},${top + h} H${x + r} A${r},${r} 0 0 1 ${x},${top + h - r} Z`
    : `M${x},${top + h} V${top + r} A${r},${r} 0 0 1 ${x + r},${top} H${x + width - r} A${r},${r} 0 0 1 ${x + width},${top + r} V${top + h} Z`
  const c = neg && you ? 'var(--color-negative)' : fill
  return <path d={d} fill={c} fillOpacity={neg && you ? 0.85 * fillOpacity : fillOpacity} />
}

// value label on a growth bar: above positive, below negative
function GrowthValueLabel({ x, y, width = 0, height = 0, value }) {
  if (value == null) return null
  const top = Math.min(y, y + height), bottom = Math.max(y, y + height)
  return (
    <text x={x + width / 2} y={value < 0 ? bottom + 15 : top - 7} textAnchor="middle" fontSize={12} fontWeight={500} className="num" fill={value < 0 ? 'var(--color-negative)' : 'var(--color-stone-900)'}>
      {fmtDelta(value)}
    </text>
  )
}

// share value inside the top of a "you" bar (Bar view)
// one sync date: every bar's value above it
function TopValueLabel({ x, y, width = 0, value }) {
  if (value == null) return null
  return (
    <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={12} fontWeight={500} className="num" fill="var(--color-stone-700)">
      {val(value)}
    </text>
  )
}

// the legend chips show every name in full (no ellipsis). Wider screens: 14px labels; if they don't fit on one
// line, 13px; then 13px with tighter padding and gaps (1280 with 4 brands); if they still don't, the row wraps to a second line (the chart takes the height that's left). Measured
// from off-screen copies at both sizes, again on resize and once the web fonts load. Phones: the chips scroll
// sideways, with a soft fade on the side(s) that have more. The "All N brands" menu stays at the end either way.
const CHIP_GAP = { md: 16, sm: 12, xs: 6 }
function ChipRow({ mobile, items, chip, menu, measureKey }) {
  const box = useRef(null)
  const probe = useRef(null)
  const menuRef = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  // the brand + its 3 competitors always show, whole: 14px; else 13px; else wrapped onto a second line. "+N more"
  // sits right after them.
  const [fit, setFit] = useState({ size: 'md', wrap: false })
  useLayoutEffect(() => {
    const el = box.current
    if (mobile || !el) return
    const measure = () => {
      if (!probe.current) return
      const widths = (size) => [...probe.current.querySelectorAll(`[data-probe="${size}"]`)].map((n) => n.getBoundingClientRect().width)
      const span = (w, size) => w.reduce((a, b) => a + b, 0) + CHIP_GAP[size] * Math.max(0, w.length - 1)
      const md = widths('md')
      const sm = widths('sm')
      const xs = widths('xs')
      const more = menuRef.current ? menuRef.current.getBoundingClientRect().width + CHIP_GAP.sm : 0
      const avail = el.clientWidth - more
      // whole names always: 14px, else 13px, else the row wraps to a second line (never cut)
      const next = span(md, 'md') <= avail ? { size: 'md', wrap: false }
        : span(sm, 'sm') <= avail ? { size: 'sm', wrap: false }
          : span(xs, 'xs') <= avail ? { size: 'xs', wrap: false }
            : { size: 'sm', wrap: true }
      setFit((f) => (f.size === next.size && f.wrap === next.wrap ? f : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [mobile, measureKey, items.length])
  useLayoutEffect(() => {
    const el = box.current
    if (!mobile || !el) return
    const read = () => {
      const next = { left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 }
      setEdges((e) => (e.left === next.left && e.right === next.right ? e : next))
    }
    read()
    el.addEventListener('scroll', read, { passive: true })
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => { el.removeEventListener('scroll', read); ro.disconnect() }
  }, [mobile])
  const fade = mobile && (edges.left || edges.right)
    ? `linear-gradient(to right, ${edges.left ? 'transparent' : '#000'}, #000 24px, #000 calc(100% - 24px), ${edges.right ? 'transparent' : '#000'})`
    : undefined
  const small = mobile ? false : fit.size === 'xs' ? 'xs' : fit.size !== 'md'
  return (
    <div ref={box} style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
      className={`relative flex min-h-9 min-w-0 flex-1 items-center ${small === 'xs' ? 'gap-x-1.5' : small ? 'gap-x-3' : 'gap-x-4'} ${mobile ? 'overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : fit.wrap ? 'flex-wrap gap-y-1' : ''}`}>
      {items.map((s) => chip(s, small))}
      {menu && <span ref={menuRef} className="inline-flex shrink-0">{menu}</span>}
      {/* off-screen copies at both sizes, for the widths; clipped, so they never widen the page */}
      {!mobile && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div ref={probe} inert="" className="invisible absolute left-0 top-0 flex w-max whitespace-nowrap">
            {items.map((s) => <span key={`md-${s.key}`} data-probe="md" className="inline-flex">{chip(s, false, true)}</span>)}
            {items.map((s) => <span key={`sm-${s.key}`} data-probe="sm" className="inline-flex">{chip(s, true, true)}</span>)}
            {items.map((s) => <span key={`xs-${s.key}`} data-probe="xs" className="inline-flex">{chip(s, 'xs', true)}</span>)}
          </div>
        </div>
      )}
    </div>
  )
}

// "Brands ▾" (a header control, after the range): every brand (logo, name, latest share) as a checklist of what's on
// the chart. At most 4: the brand (always on, locked) + 3 competitors. Checking a 4th competitor swaps out the last one,
// with a short note saying so.
function BrandsMenu({ brands, focalKey, drawn, onPick }) {
  const [open, setOpen] = useState(false)
  // a phone's header wraps, so the button can sit anywhere: the list opens toward the side with room, kept 16px inside
  const [place, setPlace] = useState({ left: false, shift: 0 })
  const [note, setNote] = useState('')
  const wrap = useRef(null)
  const btn = useRef(null)
  const menu = useRef(null)
  const ITEM = '[role=menuitemcheckbox]'
  useLayoutEffect(() => {
    if (!open || !menu.current || !btn.current) return
    const b = btn.current.getBoundingClientRect(), w = menu.current.offsetWidth
    if (b.right - w >= 16) setPlace({ left: false, shift: 0 })
    else setPlace({ left: true, shift: Math.min(0, window.innerWidth - 16 - (b.left + w)) })
  }, [open])
  useEffect(() => {
    if (!open) { setNote(''); return }
    menu.current?.querySelector(`${ITEM}:not([aria-disabled=true])`)?.focus()
    const out = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', out)
    return () => document.removeEventListener('mousedown', out)
  }, [open])
  const onKey = (e) => {
    const els = [...(menu.current?.querySelectorAll(ITEM) ?? [])]
    const i = els.indexOf(document.activeElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus() }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }
  const name = (k) => brandName(brands.find((b) => b.key === k)?.label ?? k)
  const pick = (key) => {
    const r = pickRival(drawn, key)
    if (r.drawn === drawn) { setNote('At least one competitor stays on the chart'); return }
    onPick(r.drawn)
    setNote(r.out ? `Showing ${name(key)} instead of ${name(r.out)}. Up to 4 brands at a time.` : '')
  }
  return (
    <div ref={wrap} className="relative shrink-0" onKeyDown={open ? onKey : undefined}>
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        aria-label={`Brands: ${brands.length} brands, pick up to 4 for the chart`}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-raised pl-3.5 pr-3 text-small font-medium text-stone-600 outline-none transition-colors duration-150 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">
        Brands
        <ChevronDown size={13} className={`text-stone-500 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div ref={menu} role="menu" aria-label="Brands on the chart" style={place.shift ? { transform: `translateX(${place.shift}px)` } : undefined}
          className={`absolute ${place.left ? 'left-0' : 'right-0'} top-full z-30 mt-1 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-line bg-raised p-1 shadow-md motion-safe:animate-[fade-in_120ms_ease-out]`}>
          <div className="px-2 pb-1 pt-1.5 text-[12px] leading-4 text-stone-500">Up to 4 on the chart</div>
          {brands.map((b) => {
            const you = b.key === focalKey
            const on = you || drawn.includes(b.key)
            return (
              <button key={b.key} type="button" role="menuitemcheckbox" aria-checked={on} aria-disabled={you || undefined}
                onClick={() => !you && pick(b.key)} title={brandName(b.label)}
                className={`flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] leading-[18px] outline-none focus-visible:bg-tint ${you ? 'cursor-default' : 'hover:bg-tint'} ${on ? 'text-stone-900' : 'text-stone-600'}`}>
                <span aria-hidden className={`grid h-4 w-4 shrink-0 place-items-center rounded-[4px] ${on ? (you ? 'bg-stone-400' : 'bg-ink') : ''}`}
                  style={on ? undefined : { boxShadow: 'inset 0 0 0 1.5px var(--color-stone-500)' }}>
                  {on && <Check size={12} strokeWidth={3} style={{ color: 'var(--line-check)' }} />}
                </span>
                <SiteLogo domain={b.label} name={brandName(b.label)} className="h-5 w-5 shrink-0 rounded" initialClass="text-[10px]" />
                <span className={`min-w-0 flex-1 truncate ${on ? 'font-medium' : ''}`}>{brandName(b.label)}{you && <span className="font-normal text-stone-500"> · you</span>}</span>
                <span className="num shrink-0 pl-2 text-stone-500">{val(b.share)}</span>
              </button>
            )
          })}
          <div aria-live="polite" className={note ? 'mx-1 mt-1 border-t border-line px-1 pb-1 pt-2 text-[12px] leading-4 text-stone-600' : 'sr-only'}>{note}</div>
        </div>
      )}
    </div>
  )
}

// "Scoring updated Oct 21": a dashed line on the x axis where the scoring changed, its label in the plot's top margin
// (left of the line near the right edge). `at` is in point-index units (3.29 = between the 4th and 5th dates).
// hovering the line or its label opens the explanation (onHover gets its position, or null)
// a 12px label's width (Manrope, tabular figures), close enough to decide whether two labels collide
const labelW = (text) => Math.ceil(text.length * 6.6) + 4
// line false (the Overview, as the app #216): the label alone marks the day, with no dashed line down the plot
function ScoringMarker({ at, dates, label, onHover, avoidAt = null, avoidLabel = '', line = true }) {
  const scale = useXAxisScale()
  const plot = usePlotArea()
  if (at == null || !scale || !plot) return null
  const i = Math.floor(at)
  const x0 = scale(dates[i], { position: 'middle' })
  const x1 = scale(dates[i + 1], { position: 'middle' })
  if (x0 == null) return null
  // at the last point (a change after the latest scan): at the plot's right edge
  const x = x1 == null ? plot.x + plot.width - 1 : x0 + (x1 - x0) * (at - i)
  const right = x > plot.x + plot.width * 0.6
  // another marker's label close by (the scoring change next to a setup change): this one keeps its line and
  // tooltip, without a label on top of the other
  const otherX = avoidAt == null ? null : (() => {
    const j = Math.floor(avoidAt)
    const a0 = scale(dates[j], { position: 'middle' })
    const a1 = scale(dates[j + 1], { position: 'middle' })
    return a0 == null ? null : a1 == null ? plot.x + plot.width - 1 : a0 + (a1 - a0) * (avoidAt - j)
  })()
  // both labels always show; when they'd touch (their spans, each drawn toward the plot's middle), this one's label
  // sits a line higher (stacked), at every width
  const span = (cx, text) => { const w = labelW(text); return cx > plot.x + plot.width * 0.6 ? [cx - 6 - w, cx - 6] : [cx + 6, cx + 6 + w] }
  const stacked = otherX != null && (() => { const [a0, a1] = span(x, label), [b0, b1] = span(otherX, avoidLabel || label); return a0 < b1 + 12 && b0 < a1 + 12 })()
  const labelY = plot.y - 8 - (stacked ? 18 : 0) // 18: a 12px label's full box, so stacked labels never touch
  const enter = () => onHover?.({ x, y: plot.y, right, kind: 'scoring' })
  const leave = () => onHover?.(null)
  return (
    <g>
      {line && <line className="pointer-events-none" x1={x} x2={x} y1={labelY + 4} y2={plot.y + plot.height} stroke="var(--color-stone-400)" strokeWidth={1} strokeDasharray="3 3" />}
      <text className="pointer-events-none num" x={right ? x - 6 : x + 6} y={labelY} textAnchor={right ? 'end' : 'start'} fontSize={12} fill="var(--color-stone-500)">{label}</text>
      {/* hover targets: a strip along the line and the label */}
      {line && <rect x={x - 6} y={plot.y - 4} width={12} height={plot.height + 4} fill="transparent" style={{ pointerEvents: 'all' }} onMouseEnter={enter} onMouseLeave={leave} />}
      <rect x={right ? x - labelW(label) - 6 : x} y={labelY - 14} width={labelW(label) + 6} height={18} fill="transparent" style={{ pointerEvents: 'all' }} onMouseEnter={enter} onMouseLeave={leave} />
    </g>
  )
}

// compact (Reports): the labels at the right of the plot (each line's latest value, Avg, Best), placed with the chart's
// own y scale, so they sit exactly on their line; labels that would overlap are stacked 4px apart
function GutterLabels({ items }) {
  const y = useYAxisScale()
  const plot = usePlotArea()
  if (!y || !plot) return null
  const LH = 12, GAP = 4
  const placed = items.filter((i) => i.v != null).map((i) => ({ ...i, y: y(i.v) })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < placed.length; k++) if (placed[k].y - placed[k - 1].y < LH + GAP) placed[k].y = placed[k - 1].y + LH + GAP
  const over = placed.length ? placed.at(-1).y - (plot.y + plot.height + 4) : 0
  if (over > 0) placed.forEach((p) => { p.y -= over })
  return (
    <g className="pointer-events-none">
      {placed.map((p) => <text key={p.key} x={plot.x + plot.width + 8} y={p.y + 4} fontSize={12} fontWeight={p.weight ?? 400} fill={p.color ?? 'var(--color-stone-600)'} className="num">{p.text}</text>)}
    </g>
  )
}

// app (owner, 2026-11-15): the Overview's Trend view: every line ends with a dot and its brand name and latest value
// beside it ("EcoKind 29%") in the line's colour, at its last real point; labels ending at the same week that would
// overlap are nudged apart vertically. Hovering a label focuses its brand.
const endTextW = (text) => Math.ceil(text.length * 7.3) + 4 // a 13px label's width, close enough for the gutter
function EndLabels({ items, dates }) {
  const x = useXAxisScale()
  const y = useYAxisScale()
  const plot = usePlotArea()
  if (!x || !y || !plot) return null
  const LH = 16
  const placed = items.map((i) => ({ ...i, x: x(dates[i.at], { position: 'middle' }), y: y(i.v) })).filter((i) => i.x != null && i.y != null)
  const groups = new Map()
  for (const p of placed) groups.set(p.at, [...(groups.get(p.at) ?? []), p])
  for (const g of groups.values()) {
    g.sort((a, b) => a.y - b.y)
    const ys = g.map((p) => p.y)
    g.forEach((p, k) => { p.ty = k === 0 ? ys[0] : Math.max(ys[k], g[k - 1].ty + LH) })
    // pushed below the plot: the last label goes back to the plot's bottom, and only the labels it then touches move up
    const floor = plot.y + plot.height
    for (let k = g.length - 1; k >= 0; k--) {
      const max = k === g.length - 1 ? floor : g[k + 1].ty - LH
      if (g[k].ty > max) g[k].ty = max
    }
  }
  return (
    <g>
      {placed.map((p) => (
        <g key={p.key} opacity={p.opacity} className="motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out" onMouseEnter={p.onEnter} onMouseLeave={p.onLeave}>
          <circle cx={p.x} cy={p.y} r={p.you ? 4 : 3.5} fill={p.color} stroke="var(--color-surface)" strokeWidth={2} />
          {/* a label nudged off its point: a hairline from the point to it */}
          {Math.abs(p.ty - p.y) > 1 && <path d={`M${p.x + 5},${p.y} L${Math.max(p.x + 9, plot.x + plot.width + 6) - 3},${p.ty}`} stroke={p.color} strokeWidth={1} fill="none" />}
          <text x={Math.max(p.x + 9, plot.x + plot.width + 6)} y={p.ty + 4.5} fontSize={13} fontWeight={p.you ? 600 : 500} fill={p.color} className="num" style={{ cursor: 'default' }}>{p.text}</text>
        </g>
      ))}
    </g>
  )
}
// app (owner, 2026-11-15): one engine picked with no result since some week: the lines end at their last real point and
// the empty stretch after it says so, quietly, inside the chart
function GapNote({ from, dates, text }) {
  const x = useXAxisScale()
  const plot = usePlotArea()
  if (!x || !plot || from == null) return null
  const x0 = x(dates[from], { position: 'middle' })
  if (x0 == null) return null
  const right = plot.x + plot.width
  const w = endTextW(text)
  const cx = right - x0 > w + 24 ? (x0 + right) / 2 : right - w / 2
  return <text className="pointer-events-none" x={cx} y={plot.y + plot.height - 12} textAnchor="middle" fontSize={13} fill="var(--color-stone-500)">{text}</text>
}

// the plot's width in px, for the bar sizes (groupedBarSize)
function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// Props (all optional; the Overview passes none): Reports reuse the card for one metric of one report.
//   dataset   { focal, series, weekly, monthly, unit?: 'count', one?, many? }: the data, in historyMany's shape
//   syncUrl   false: the view lives in the card only (the report's URL has its own period)
//   initial   the view it opens on ({ compare, chart, granularity, range, picks })
//   bare      no card chrome (it sits under the report's KPI tabs); title / subtitle: the heading
//   plotClass the plot's height; note: the line under a single sync
// compact (Reports): no title / subtitle (the KPI tab above says them); the toggle, chips and controls on one row; the
// best value as a dashed line; 4 round y ticks fitted to the data
// 4 round ticks fitted to the values with ~15% headroom (compact; the Overview keeps its own axis)
export function fit4(values) {
  const lo0 = Math.min(...values), hi0 = Math.max(...values)
  const pad = Math.max((hi0 - lo0) * 0.15, 1)
  const lo = Math.max(0, lo0 - pad), hi = hi0 + pad
  const p = 10 ** Math.floor(Math.log10(Math.max((hi - lo) / 3, 0.1)))
  for (const m of [1, 2, 2.5, 5, 10, 20]) {
    const step = m * p
    // the values are counts (prompts): whole-number steps only (12.5 / 17.5 also lost their first digit to the axis)
    if (!Number.isInteger(step)) continue
    const bottom = Math.floor(lo / step) * step
    if (bottom + 3 * step >= hi) return { domain: [bottom, bottom + 3 * step], ticks: [0, 1, 2, 3].map((i) => Math.round((bottom + i * step) * 100) / 100) }
  }
  return { domain: [0, hi], ticks: [0, hi / 3, (2 * hi) / 3, hi].map(Math.round) }
}

// rivals (Benchmarking): the competitors to draw, all of them (the top three by share in indigo, red and green, the rest
// grey); the page's own header picks them and the range, so the card's Brands and range menus are left out
export default function VisibilityHistory({ dataset: given = null, syncUrl = true, initial = null, bare = false, title = 'Visibility history', subtitle = null, plotClass = null, note = null, compact = false, rivals = null } = {}) {
  const mobile = useIsMobile()
  // the hover card follows the pointer with a short spring; with reduced motion it jumps
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const view0 = useBrandView()
  // ?history=many: the 6-competitor preview brand (data/historyMany.js) in place of the dashboard's brand, this card only
  const dataset = given ?? (historyManyPreview ? historyMany : null)
  UNIT = dataset?.unit === 'count' ? { pct: false, one: dataset.one ?? 'prompt', many: dataset.many ?? 'prompts' } : { pct: true, one: 'point', many: 'points' }
  const { focal, isOwnBrand, engine } = dataset ? { focal: dataset.focal, isOwnBrand: true, engine: 'all' } : view0
  const historySeries = useMemo(() => (dataset ? dataset.series : getHistory().series), [dataset])
  FOCAL = { key: focal.key }
  const brandColors = useBrandColors(engine)
  // every brand its palette colour by rank, the same map as Share of voice (owner, 2026-11-03)
  // as the app (owner, 2026-11-15): the chart's own colours again, ink and the three chart colours by share rank
  // (brandColors stays read so the hook order doesn't change)
  BRANDC = {}
  void brandColors
  const YOU = focal.key
  const [view, setView] = useState(() => (syncUrl ? readView(historySeries) : { ...DEFAULT_VIEW, ...initial }))
  // app (owner, 2026-11-07): GA4-style focus on hover: the brand hovered (its line, legend chip or tooltip row) or
  // focused from the keyboard (its chip); null: none
  const [focusBrand, setFocusBrand] = useState(null)
  const [markerTip, setMarkerTip] = useState(null) // the scoring marker's explanation, while hovered
  useEffect(() => { if (syncUrl) writeView(view) }, [view, syncUrl])

  // competitors by share (highest first); the top 3 are drawn unless others were picked in "All N brands"
  const ranked = historySeries.filter((s) => s.key !== YOU).sort((a, b) => b.share - a.share)
  const rankedKeys = ranked.map((s) => s.key)
  const drawn = rivals ? rankedKeys.filter((k) => rivals.includes(k)) : view.picks?.swap ? drawnRivals(rankedKeys, view.picks.swap).drawn : picksFrom(rankedKeys, view.picks, MAX_RIVALS)
  const notDrawn = rankedKeys.filter((k) => !drawn.includes(k))
  const byKey = (k) => historySeries.find((s) => s.key === k)
  const COMPETITORS = drawn.map(byKey) // the competitors on the chart (and in the legend), in slot order
  // colour slots by share rank among the brands drawn (picked ones included)
  SLOT = Object.fromEntries([...drawn].sort((a, b) => rankedKeys.indexOf(a) - rankedKeys.indexOf(b)).map((k, i) => [k, i]))

  // the chart reads ONLY this. Brands not picked are left out like hidden ones.
  // engine filter: every series is that engine's share
  const h = useMemo(
    () => getHistory({ ...view, hidden: [...view.hidden, ...notDrawn], focal: YOU, dataset, scale: engine === 'all' ? null : engineScale(engine), gaps: dataset ? [] : engineGaps(engine), scoring: dataset ? null : aiModeSplit(engine)?.scoring ?? null, setup: dataset ? setupPreview(dataset.weekly, dataset.monthly) : setupPreview() }),
    [view, notDrawn.join(','), YOU, engine, dataset], // eslint-disable-line react-hooks/exhaustive-deps
  )
  // switching brand: the new focal brand is never hidden; nothing left to compare → Compare off
  useEffect(() => {
    setView((v) => {
      const hidden = v.hidden.filter((k) => k !== YOU)
      if (hidden.length && COMPETITORS.every((c) => hidden.includes(c.key))) return { ...v, hidden: [], compare: false }
      return hidden.length === v.hidden.length ? v : { ...v, hidden }
    })
  }, [YOU]) // eslint-disable-line react-hooks/exhaustive-deps
  const { points, series, stats, youHidden, scoring, bridges = [] } = h // bridges over missing periods
  const vals = points.flatMap((p) => series.map((x) => p[x.key])).filter((v) => v != null)
  // compact (Reports): a share is always 0–100%; a count is fitted to its values, its top a round number just above the largest
  // app (owner, 2026-11-15): the Overview's Trend view fits its axis to the data (4 gridlines, the top one just above
  // the highest value); bars keep the full scale
  const { domain, ticks } = compact && vals.length ? (UNIT.pct ? { domain: [0, 100], ticks: [0, 25, 50, 75, 100] } : fit4(vals)) : !compact && view.chart === 'line' && points.length > 1 && vals.length && !(UNIT.pct && fit4(vals).domain[1] > 100) ? fit4(vals) : h // mock: not the app's fitted axis when it would pass 100% (the app draws a 0–150 percent axis there; listed as an app fault)
  // one sync date in range: nothing to draw a line between, so bars (one group, a value on every bar, the brands in
  // their line colours); Trend and Growth come back from the second date
  const single = points.length === 1
  // no point in range (no sync yet, or every day at 0%, which the history leaves out): an empty state, no axes
  const empty = points.length === 0
  const chartType = single ? 'bar' : view.chart
  const barFill = (s) => (single ? { fill: lineColor(s), opacity: 1 } : barColor(s))

  const update = (patch) => setView((v) => ({ ...v, ...patch }))
  const setGranularity = (granularity) => update({ granularity, range: defaultRange[granularity] })
  const setCompare = (compare) =>
    // turning Compare back on after every competitor was hidden brings them back
    setView((v) => (compare && COMPETITORS.every((c) => v.hidden.includes(c.key)) ? { ...v, compare, hidden: [] } : { ...v, compare }))
  const toggleHidden = (key) =>
    setView((v) => {
      const hidden = v.hidden.includes(key) ? v.hidden.filter((k) => k !== key) : [...v.hidden, key]
      // something must stay on the chart: the last visible series can't be hidden
      if ([YOU, ...drawn].every((k) => hidden.includes(k))) return v
      // only the brand left = nothing to compare → switch Compare off (the brand alone, with its summary)
      if (COMPETITORS.every((c) => hidden.includes(c.key))) return { ...v, hidden: [], compare: false }
      return { ...v, hidden }
    })
  // "All N brands" → the competitors on the chart (a newly picked one shows, even if it was hidden before)
  const setPicks = (next) => setView((v) => ({
    ...v,
    picks: next.join(',') === rankedKeys.slice(0, MAX_RIVALS).join(',') ? null : next,
    hidden: v.hidden.filter((k) => k === YOU || (next.includes(k) && drawn.includes(k))),
  }))

  const compare = view.compare
  const isGrowth = chartType === 'growth'
  // the change view with fewer than 2 periods to compare: a note instead of a lone bar
  const noChange = isGrowth && !empty && (h.growth?.points?.length ?? 0) < 2
  const showGrowthLabels = !compare && view.granularity === 'monthly' && chartType === 'line'
  const last = points.length - 1
  const isLine = chartType === 'line'
  // hovering a pill: line mode drops the others to 25%, bar/growth keep 30%
  // explain mode ("Why?"): the series the insight is about stay, the rest dim
  const explain = useExplain(`${chartType}|${view.granularity}|${view.range}|${view.compare}|${engine}|${YOU}|${drawn.join(',')}`)
  // app (owner, 2026-11-07): GA4-style focus on hover: the focused brand full colour and 1px wider, the others at 20%
  // (a brand hidden while focused drops the focus)
  const focus = focusBrand != null && series.some((s) => s.key === focusBrand) ? focusBrand : null
  const dim = (key) => seriesStyle(key, focus).opacity * (hlOpacity(explain, `series:${key}`) ?? 1)
  const widen = (key) => seriesStyle(key, focus).widthDelta
  // points scored before the scoring change are drawn like every other point (solid, full colour); the marker
  // alone shows where the scoring changed
  const g = h.growth
  // brands with a single point in range: that point is drawn with its value, the tooltip says why it's alone
  const lonePoints = lonePointsOf(points, series, stats.unit, (s) => brandName(s.label))
  const [plotRef, plotWidth] = useWidth()
  const scoringAt = scoring?.at ?? null
  const dates = points.map((p) => p.date)

  // ---- shared plot furniture; returned as a keyed array so Recharts sees direct children
  const furniture = ({ yDomain, yTicks, yFormat, tooltip, cursor, xPadding, interval }) => [
    <CartesianGrid key="grid" vertical={false} stroke={chart.track} strokeWidth={1} />,
    // phones: at most 4 date labels, a 28px Y axis
    <XAxis key="x" dataKey="date" height={26} tickMargin={10} tickLine={false} axisLine={false} tick={tick} padding={xPadding} interval={interval ?? (mobile ? Math.max(0, Math.ceil(points.length / 4) - 1) : 'preserveEnd')} />,
    <YAxis key="y" width={mobile ? 30 : 36} tickMargin={mobile ? 4 : 8} domain={yDomain} ticks={yTicks} tickFormatter={yFormat} allowDataOverflow tickLine={false} axisLine={false} tick={tick} />,
    // filterNull off: a period with no result (null on every series) still gets its tooltip, reading "—"
    <Tooltip key="tip" cursor={cursor} content={tooltip} filterNull={false} offset={16} allowEscapeViewBox={{ x: false, y: true }} wrapperStyle={{ zIndex: 20, outline: 'none' }} isAnimationActive={!reduced} animationDuration={260} animationEasing="cubic-bezier(0.34, 1.3, 0.64, 1)" {...(markerTip ? { active: false } : {})} />,
    scoringAt != null && <ScoringMarker key="scoring" at={scoringAt} dates={dates} label={mobile ? scoring.label.replace('Scoring updated', 'Scoring') : scoring.label} onHover={setMarkerTip} line={compact} />,
    // a Brand Setup change (it applies from the next scan; earlier points stay as they were scored)
    h.setupChange && <ScoringMarker key="setup" at={h.setupChange.at ?? dates.length - 1} dates={dates} label={mobile ? h.setupChange.label.replace('Setup changed', 'Setup') : h.setupChange.label} onHover={(t) => setMarkerTip(t && { ...t, kind: 'setup' })} line={compact} avoidAt={scoringAt} avoidLabel={scoring ? (mobile ? scoring.label.replace('Scoring updated', 'Scoring') : scoring.label) : ''} />,
  ].filter(Boolean)
  // Line view: label inside the plot, right-aligned above the line. Bar/Growth: the last column reaches the right edge,
  // so the label sits just outside the plot at the end of the line (a right gutter is reserved for it).
  const avgLine = (y, text, outside = false) => (
    <ReferenceLine key="avg" y={y} stroke={chart.c3} strokeWidth={1} strokeDasharray="4 4"
      label={compact ? undefined : { value: text, position: outside ? 'right' : 'insideBottomRight', offset: outside ? 8 : 6, fontSize: 12, fill: 'var(--color-stone-600)', className: 'num' }} />
  )
  // compact: the best value as a dashed reference line, like Avg ("Best 111 · this week")
  // only when the best was in an earlier week; when the latest is the best, its end label says "· best" instead
  const bestNow = stats.best != null && (stats.best === stats.current || stats.bestLabel?.startsWith('this'))
  const bestLine = (y) => (y == null || bestNow ? null : <ReferenceLine key="best" y={y} stroke={chart.c2} strokeWidth={1} strokeDasharray="2 4" />)
  const bestText = stats.best == null || bestNow ? null : `Best ${val(stats.best)} · ${stats.bestLabel?.replace(/^\(|\)$/g, '').replace(/, 2026$/, '')}`
  const refLabels = () => [
    ...(!compare ? [{ key: 'avg', v: stats.average, text: `Avg ${val(stats.average)}` }] : []),
    ...(!compare && bestText ? [{ key: 'best', v: stats.best, text: bestText }] : []),
  ]
  const AVG_GUTTER = compact ? 112 : 84
  const shareTooltip = <HistoryTooltip series={series} compare={compare} unit={stats.unit} granularity={view.granularity} lone={lonePoints} focus={focus} onFocusBrand={setFocusBrand} />
  // the same margins in every view, so Trend, Share and Growth draw the same plot height; the top margin holds the
  // value labels above a first sync's bars / growth bars and the scoring marker's label
  // room for two stacked marker labels when the scoring and setup changes sit close together
  const margin = { top: scoring && h.setupChange ? 42 : 24, right: compact ? 112 : 8, bottom: 0, left: 0 }
  // lines lying on top of each other (within 1 point at every point, so only one would show): each one in the
  // group redrawn on top in turn-taking dashes (its colour, then the next one's), so every colour shows
  const overlaps = (() => {
    const close = (x, y) => (x == null && y == null) || (x != null && y != null && Math.abs(x - y) <= 1)
    const same = (a, b) => points.every((p) => close(p[a.key], p[b.key])) && points.some((p) => p[a.key] != null)
    const seen = new Set()
    const out = []
    for (const s of series) {
      if (seen.has(s.key)) continue
      const group = series.filter((o) => !seen.has(o.key) && (o === s || same(s, o)))
      group.forEach((o) => seen.add(o.key))
      if (group.length > 1) group.forEach((o, k) => out.push({ s: o, k, n: group.length }))
    }
    return out
  })()

  // insight: one plain line about the end of the range: who leads and the focal brand's share (its move when the
  // period before was counted the same way). The brands on the chart only; no methodology (that's in the scoring
  // marker's tooltip). "Finance of America leads at 60% this month, ahead of Reverse at 28%."
  const tracking = useTracking()
  const insight = (() => {
    // a scoring change (or the AI Mode split) between the last two points: the period before was counted another way,
    // so the line states where things are and compares nothing across it (the marker's tooltip says so)
    const last = points[points.length - 1]
    const crossed = last && scoringAt != null && scoringAt > points.length - 2
    const end = crossed ? { ...last, deltas: {}, prevs: {}, delta: null } : last
    if (given) {
      // Reports: a number with one line (prompts missing, prompts they win): the sentence names the number, not the
      // brand, and says nothing about who leads
      if (!end || end[YOU] == null) return null
      const single = historySeries.length < 2
      const name = single && title ? title : focal.name
      const d = end.deltas?.[YOU]
      const move = d == null ? `is at ${val(end[YOU])}` : d > 0 ? `rose ${units(d)}` : d < 0 ? `fell ${units(-d)}` : 'held steady'
      const when = d == null ? '' : ` this ${stats.unit}`
      const top = (p, get) => historySeries.filter((x) => get(p, x) != null).sort((a, b) => get(p, b) - get(p, a))[0]
      const leader = single ? null : top(end, (p, x) => p[x.key])
      const before = end.prevs ? top(end, (p, x) => p.prevs[x.key]) : null
      const leads = leader && (before && before.key === leader.key ? 'still leads' : before ? 'now leads' : 'leads')
      const text = !leader ? `${name} ${move}${when}.`
        : leader.key === YOU ? `${name} ${move}${when} and ${leads}.`
          : `${name} ${move}${when}. ${brandName(leader.label)} ${leads}.`
      const calc = [
        `${name}: ${d == null ? '' : `${val(end.prevs[YOU])} → `}${val(end[YOU])} (${end.date})`,
        leader && leader.key !== YOU ? `${brandName(leader.label)}: ${val(end[leader.key])}, the highest${UNIT.pct ? ' share' : ''}` : null,
      ].filter(Boolean).join('. ')
      return { text, evidence: { keys: [`series:${YOU}`, ...(leader && leader.key !== YOU ? [`series:${leader.key}`] : [])], calc: `${calc}.`, source: tracking?.schedule?.lastSync ? sourceLine(tracking) : null } } // with no last sync on record (the app's Reports): no source line
    }
    const r = historyInsight({ end, series, youKey: YOU, name: focal.name, unit: stats.unit, nameOf: (x) => brandName(x.label) })
    if (!r) return null
    const d = end.deltas?.[YOU]
    const calc = [
      `${focal.name}: ${d == null ? '' : `${end.prevs[YOU]}% → `}${end[YOU]}% (${end.date})`,
      r.other ? `${brandName(r.other.label)}: ${end[r.other.key]}%` : null,
    ].filter(Boolean).join('. ')
    return { text: r.text, evidence: { keys: [`series:${YOU}`, ...(r.other ? [`series:${r.other.key}`] : [])], calc: `${calc}.`, source: sourceLine(tracking) } }
  })()

  // the Overview's own card (not a report's): its line is in the Insights panel too, with the brand's share and move
  useCardInsight('history', !given && !bare && insight ? { name: 'Visibility history', anchor: 'history', text: insight.text, detail: insight.evidence?.calc, metric: UNIT.pct && stats.current != null ? { value: stats.current, change: stats.change } : null } : null)

  // ---- one real Recharts chart per type
  const renderChart = () => {
    if (chartType === 'line') {
      // compact: weekly syncs are straight segments; monthly a monotone curve through every point
      // app (owner, 2026-11-15): the Overview a monotone curve that never rises above or dips below its own points
      const curve = compact ? (view.granularity === 'monthly' ? 'monotoneX' : 'linear') : 'monotoneX'
      // app (owner, 2026-11-15): each line's last real point (its end dot and label); the brand viewed 2.5px on top,
      // competitors 1.5px; the right margin holds the end labels
      const lastRealOf = (s) => { for (let i = points.length - 1; i >= 0; i--) if (points[i][s.key] != null) return i; return -1 }
      const ends = compact ? [] : series.map((s) => ({ s, at: lastRealOf(s) })).filter((e) => e.at >= 0)
      // as the app (#216): the value alone (the legend chips above carry the names)
      const endText = (s, at) => val(points[at][s.key])
      const lineMargin = compact ? margin : { ...margin, right: Math.min(240, Math.max(24, ...ends.map((e) => endTextW(endText(e.s, e.at)) + 16))) }
      const widthOf = (s) => (compact || s.key === YOU ? 2.5 : 1.5) + widen(s.key)
      // one engine picked with no result since some week: the empty stretch after the last real point says so
      const lastAll = ends.length ? Math.max(...ends.map((e) => e.at)) : -1
      const fmtDay = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
      const gapNote = !compact && engine !== 'all' && lastAll >= 0 && lastAll < last ? `No ${engineName(engine)} scan since ${fmtDay(points[lastAll].iso ?? points[lastAll].date)}` : null
      // trend: lines only (no fills). All lines 2.5px, round caps, full opacity; a dot on the last point only (and on a
      // brand's only point). Solid on both sides of a scoring change
      return (
        <RLineChart data={points} margin={lineMargin}>
          {furniture({ yDomain: domain, yTicks: ticks, tooltip: shareTooltip, cursor: { stroke: chart.c3, strokeWidth: 1, strokeOpacity: compact ? 1 : 0.7 }, xPadding: { left: 16, right: 16 } })}
          {/* no dashed Avg line on the Overview (as the app, #216); Reports keep theirs */}
          {compact && !compare && avgLine(stats.average, `Avg ${val(stats.average)}`)}
          {compact && !compare && bestLine(stats.best)}
          {compact && (
            <GutterLabels items={[
              ...series.map((s) => {
                const lastV = [...points].reverse().find((p) => p[s.key] != null)?.[s.key]
                return { key: `end-${s.key}`, v: lastV, text: `${val(lastV)}${s.key === YOU && bestNow && !compare ? ' · best' : ''}`, color: lineColor(s), weight: s.key === YOU ? 600 : 500 }
              }),
              ...refLabels(),
            ]} />
          )}
          {/* a missing period between two with values: a segment joins the two sides; never past a line's last real
              point. As the app (owner, 2026-11-30): dashed everywhere (Reports and the Overview), in the line's own
              colour and width: a real missing week or month is bridged, never left as a gap (the missing period still
              reads "—" in the tooltip). Two neighbouring points are always joined by the brand's own line; which pairs
              are bridged comes from one rule, lineParts (utils/historyChart.js) */}
          {bridges.filter((g) => series.some((s) => s.key === g.series)).map((g) => {
            const s = series.find((x) => x.key === g.series)
            return <Line key={g.key} type="linear" dataKey={g.key} connectNulls stroke={lineColor(s)} strokeOpacity={dim(s.key)} strokeWidth={compact ? 1.5 : widthOf(s)} strokeDasharray={BRIDGE_DASH} strokeLinecap="round"
              dot={false} activeDot={false} legendType="none" tooltipType="none" isAnimationActive={false} />
          })}
          {[...series].reverse().map((s) => {
            const you = s.key === YOU
            const c = lineColor(s)
            // a brand with a single point in range gets that point drawn, with its value above it
            const lone = lonePoints[s.key]
            // compact (Reports): a 3px dot on every sync; the Overview: the last point (and a lone point) only
            const dot = (p) => (compact
              ? (p.value != null ? <circle key={`d${p.index}`} cx={p.cx} cy={p.cy} r={3} fill={c} opacity={dim(s.key)} /> : <g key={`d${p.index}`} />)
              // as the app (owner, 2026-11-30): a brand's only point in range is drawn as a dot (a line's last point is
              // its end dot, EndLabels); a point between missing periods sits on its dashed bridges, so needs none
              : p.value != null && p.index !== lastRealOf(s) && p.index === lone?.index
                ? <g key={`d${p.index}`} opacity={dim(s.key)}>
                    <circle cx={p.cx} cy={p.cy} r={4} fill={c} stroke="var(--color-surface)" strokeWidth={2} />
                  </g>
                : <g key={`d${p.index}`} />)
            return (
              <Line key={s.key} type={curve} dataKey={s.key} name={s.label} stroke={c} strokeOpacity={dim(s.key)} strokeWidth={widthOf(s)} strokeLinecap="round"
                dot={dot} activeDot={compact ? { r: 5, fill: c, stroke: 'var(--color-surface)', strokeWidth: 2 } : { r: 4.5, fill: 'var(--color-surface)', stroke: c, strokeWidth: 2 }} {...ANIM}>
                {you && showGrowthLabels && <LabelList dataKey="delta" content={GrowthLabel} />}
              </Line>
            )
          })}
          {/* lines on top of each other: each one drawn again on top in turn-taking dashes, so every colour shows */}
          {overlaps.map(({ s, k, n }) => (
            // keyed on the lines and the data, so it mounts again after them: the chart stacks lines in mount order
            <Line key={`${s.key}~over~${series.map((x) => x.key).join(',')}`} type={curve} dataKey={s.key} stroke={lineColor(s)} strokeOpacity={dim(s.key)} strokeWidth={widthOf(s)}
              strokeDasharray={`0 ${8 * k} 8 ${8 * (n - 1 - k)}`}
              dot={false} activeDot={false} legendType="none" tooltipType="none" isAnimationActive={false} />
          ))}
          {/* app (owner, 2026-11-07): GA4-style focus on hover: a wider invisible stroke over each line, so pointing at a
              line focuses its brand (keyed like the dashes above, so they mount after them and stay on top) */}
          {series.map((s) => (
            <Line key={`${s.key}~hit~${series.map((x) => x.key).join(',')}`} type={curve} dataKey={s.key} stroke="transparent" strokeWidth={12} style={{ pointerEvents: 'stroke' }}
              onMouseEnter={() => setFocusBrand(s.key)} onMouseLeave={() => setFocusBrand(null)}
              dot={false} activeDot={false} legendType="none" tooltipType="none" isAnimationActive={false} />
          ))}
          {gapNote && <GapNote from={lastAll} dates={dates} text={gapNote} />}
          {!compact && (
            <EndLabels dates={dates} items={[...ends].sort((a, b) => (a.s.key === YOU) - (b.s.key === YOU)).map(({ s, at }) => ({
              key: s.key, at, v: points[at][s.key], text: endText(s, at), color: lineColor(s), you: s.key === YOU, opacity: dim(s.key),
              onEnter: () => setFocusBrand(s.key), onLeave: () => setFocusBrand(null),
            }))} />
          )}
        </RLineChart>
      )
    }
    if (chartType === 'bar') {
      // share per period: grouped bars (Compare on) / one bar (off), at most 4 per date. Each bar at most 20px wide
      // (phones 10), with at least a third of every date's slot left empty, so the dates read as groups. Values only in
      // the hover tooltip (a first sync's single group keeps its values above the bars).
      const plotW = Math.max(0, plotWidth - (mobile ? 30 : 36) - (compare || !compact ? margin.right : AVG_GUTTER))
      const barSize = groupedBarSize({ width: plotW, groups: points.length, bars: series.length, cap: single ? 44 : mobile ? 10 : 20, gap: 2 })
      return (
        <RBarChart data={points} barSize={barSize} barGap={2} margin={{ ...margin, right: compare || !compact ? margin.right : AVG_GUTTER }}>
          {furniture({ yDomain: domain, yTicks: ticks, tooltip: shareTooltip, cursor: { fill: chart.track, fillOpacity: 0.6, radius: 6 } })}
          {compact && !compare && !single && avgLine(stats.average, `Avg ${val(stats.average)}`, true)}
          {compact && !compare && !single && bestLine(stats.best)}
          {compact && !single && <GutterLabels items={refLabels()} />}
          {series.map((s) => {
            const c = barFill(s)
            return (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={c.fill} fillOpacity={dim(s.key) * c.opacity} onMouseEnter={() => setFocusBrand(s.key)} onMouseLeave={() => setFocusBrand(null)} radius={[Math.min(4, barSize / 2), Math.min(4, barSize / 2), 0, 0]}
                animationDuration={200} animationEasing="ease-out">
                {single && <LabelList dataKey={s.key} content={TopValueLabel} />}
              </Bar>
            )
          })}
        </RBarChart>
      )
    }
    // growth per period: change vs previous period, on a round symmetric axis (−20, −10, 0, +10, +20)
    const avgText = `Avg ${g.average > 0 ? '+' : g.average < 0 ? '−' : ''}${Math.abs(g.average)}`
    const gPlotW = Math.max(0, plotWidth - (mobile ? 30 : 36) - (compact ? AVG_GUTTER : margin.right))
    const gBar = groupedBarSize({ width: gPlotW, groups: g.points.length, bars: series.length, cap: mobile ? 10 : 20, gap: 3 })
    return (
      <RBarChart data={g.points} barSize={gBar} barGap={3} margin={{ ...margin, right: compact ? AVG_GUTTER : margin.right }}>
        {furniture({ yDomain: g.domain, yTicks: g.ticks, yFormat: fmtDelta, tooltip: <GrowthTooltip series={series} granularity={view.granularity} focus={focus} onFocusBrand={setFocusBrand} />, cursor: { fill: chart.track, fillOpacity: 0.6, radius: 6 } })}
        <ReferenceLine key="zero" y={0} stroke="var(--color-stone-600)" strokeOpacity={0.4} strokeWidth={1} />
        {compact && !youHidden && avgLine(g.average, avgText, true)}
        {compact && !youHidden && <GutterLabels items={[{ key: 'avg', v: g.average, text: avgText }]} />}
        {series.map((s) => {
          const you = s.key === YOU
          return (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={color(s)} fillOpacity={dim(s.key)} onMouseEnter={() => setFocusBrand(s.key)} onMouseLeave={() => setFocusBrand(null)} {...ANIM}
              shape={(props) => <GrowthBar {...props} value={props.payload[s.key]} you={you} fill={color(s)} fillOpacity={dim(s.key)} />}>
              {you && <LabelList dataKey={s.key} content={GrowthValueLabel} />}
            </Bar>
          )
        })}
      </RBarChart>
    )
  }

  // a series' mark: the line checkbox, or the bar / dot swatch (filled when shown, outlined when hidden)
  const marker = (s, shown) => (isLine
    ? <LegendBox color={lineColor(s)} checked={shown} />
    : <span className="h-2 w-2 shrink-0 rounded-full" style={chartType === 'bar'
      ? (shown ? { background: barFill(s).fill, opacity: barFill(s).opacity } : { boxShadow: `inset 0 0 0 1.5px ${barFill(s).fill}`, opacity: barFill(s).opacity })
      : (shown ? { background: color(s) } : { boxShadow: `inset 0 0 0 1.5px ${color(s)}` })} />)
  // one legend chip = a show/hide toggle for that series; the full name always (small: the 13px step, ChipRow).
  // probe: an off-screen copy, only measured
  const chip = (s, small = false, probe = false) => {
    const shown = !view.hidden.includes(s.key)
    const lastOne = shown && series.length === 1 // the last visible series can't be hidden
    if (probe) {
      return (
        <span key={s.key} className={`inline-flex h-8 shrink-0 items-center ${small === 'xs' ? 'gap-1.5 px-1' : `gap-2 ${isLine ? 'px-2' : 'px-3'}`} whitespace-nowrap font-medium ${small ? 'text-[13px] leading-[18px]' : 'text-[14px] leading-5'}`}>
          {marker(s, shown)}{brandName(s.label)}
        </span>
      )
    }
    return (
              <button
                key={s.key}
                type="button"
                aria-pressed={shown}
                tabIndex={compare ? 0 : -1}
                onClick={() => toggleHidden(s.key)}
                onMouseEnter={() => shown && setFocusBrand(s.key)}
                onMouseLeave={() => setFocusBrand(null)}
                onFocus={() => shown && setFocusBrand(s.key)}
                onBlur={() => setFocusBrand(null)}
                className={isLine
                  ? `inline-flex h-8 min-w-0 shrink-0 items-center whitespace-nowrap rounded-md ${small === 'xs' ? 'gap-1.5 px-1' : 'gap-2 px-2'} ${small ? 'text-[13px] leading-[18px]' : 'text-[14px] leading-5'} outline-none transition-colors duration-150 hover:bg-[var(--tint)] focus-visible:ring-2 focus-visible:ring-focus ${
                    shown ? 'font-medium text-stone-900' : 'font-normal text-stone-600'
                  }`
                  : `inline-flex h-8 min-w-0 shrink-0 items-center whitespace-nowrap rounded-full ${small === 'xs' ? 'gap-1.5 px-2' : 'gap-2 px-3'} ${small ? 'text-[13px] leading-[18px]' : 'text-[14px] leading-5'} outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus ${
                    shown ? 'bg-tint font-medium text-stone-900' : 'bg-transparent font-medium text-stone-600/60 hover:text-stone-600'
                  }`}
                title={lastOne ? `${brandName(s.label)} · at least one brand stays on the chart` : shown ? `Hide ${brandName(s.label)}` : `Show ${brandName(s.label)}`}
              >
                {marker(s, shown)}
                <span>{brandName(s.label)}</span>
              </button>
    )
  }

  // legend = filter: the Compare toggle and the brand chips (compact: on the controls' row). Top-aligned: when the chips
  // wrap to a second line, Compare stays on the first
  const legend = (
    <div className={`flex min-h-9 min-w-0 items-start ${compact ? 'flex-1' : 'mt-3'}`}>
      <span className="flex h-9 shrink-0 items-center"><Switch checked={compare} onChange={setCompare} className="shrink-0">Compare</Switch></span>
      <span className="mx-3 mt-2 h-5 w-px shrink-0 bg-stone-200" aria-hidden />
      {compare ? (
        <ChipRow mobile={mobile} measureKey={`${chartType}|${drawn.join(',')}|${view.hidden.join(',')}`} items={[byKey(YOU), ...COMPETITORS]} chip={chip} />
      ) : (
        <span className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap px-1 text-[14px] leading-5 font-medium text-stone-900">
          <LegendBox color={byKey(YOU) ? lineColor(byKey(YOU)) : chart.lineYou} checked /> {focal.name}
        </span>
      )}
    </div>
  )

  return (
    // the same card for every brand (its height doesn't follow the row's other card)
    <Card ref={explain.cardRef} id={bare ? undefined : 'history'} bare={bare} className={bare ? 'flex min-w-0 flex-col' : 'flex h-full min-w-0 scroll-mt-6 flex-col px-5 pt-5'}>
      <div className={`flex flex-wrap justify-between gap-x-6 gap-y-3 ${compact ? 'items-center' : 'items-start'}`}>
        {compact ? legend : <div className="min-w-0">
          <h2 className="whitespace-nowrap text-title font-semibold text-stone-900">{title}</h2>
          <p className="mt-0.5 text-[13px] leading-[18px] font-normal text-stone-600">{subtitle ?? <>{isOwnBrand
            ? (!compare ? 'Your share of prompts over time' : youHidden ? 'Competitors’ share of prompts' : 'Your share of prompts vs competitors')
            : (!compare ? `${focal.name}’s share over time` : youHidden ? 'Other brands’ share of prompts' : `${focal.name} vs other brands`)}
            {engine !== 'all' && ` · ${engineName(engine)}`}
            {/* the engines left out of the latest period */}
            {points.at(-1)?.notRun?.length > 0 && ` · ${listNames(points.at(-1).notRun.map(engineName))} didn’t run this ${stats.unit}`}
          </>}</p>
        </div>}
        {/* as the app (#216): one line: period, range, chart type, Brands (it wraps under the title on a narrow card) */}
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Period" value={view.granularity} onChange={setGranularity} options={[...(dataset ? [] : [{ value: 'daily', label: 'Daily' }]), { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} />
          {!rivals && <RangeSelect granularity={view.granularity} value={view.range} onChange={(range) => update({ range })} />}
          <Segmented
            label="Chart type"
            value={chartType}
            onChange={(chart) => update({ chart })}
            options={[
              ...(single ? [] : [{ value: 'line', label: 'Trend', icon: LineChart }]),
              { value: 'bar', label: 'Share per period', icon: BarChart3 },
              ...(single ? [] : [{ value: 'growth', label: 'Growth per period', icon: TrendingUp }]),
            ]}
          />
          {/* Brands: always there with a competitor to pick (compact, Reports: only when some aren't drawn) */}
          {!rivals && compare && (compact ? notDrawn.length > 0 : ranked.length > 0) && <BrandsMenu brands={[byKey(YOU), ...ranked]} focalKey={YOU} drawn={drawn} onPick={setPicks} />}
        </div>
      </div>

      {/* legend = filter. At most 4 brands: the brand + 3 competitors; "Brands" in the header picks which (checking a
          4th competitor swaps out the last one). names stay whole, the row wraps rather than cutting them */}
      {!compact && legend}

      {/* summary strip slides in when Compare is off (compact, Reports: the KPI tab above says these) */}
      {!compact && <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${compare ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`} aria-hidden={compare}>
        <div className="overflow-hidden">
          <div className="flex flex-wrap gap-x-8 gap-y-2 pt-3">
            {/* the engine shown had no result in the latest scan: "—" muted with the ⓘ (and no Change) */}
            <Stat label="Current">{stats.current != null ? val(stats.current) : !dataset && !hasResult(engine) ? <NoResult engine={engine} /> : '—'}</Stat>
            <Stat label="Change">
              {stats.change != null && (
                <>
                  <span className={stats.change < 0 ? 'text-negative' : 'text-ink'}>{stats.change < 0 ? '▼' : '▲'}</span>
                  <span>{Math.abs(stats.change)}</span>
                  <span className="text-[13px] font-normal text-stone-600">vs last {stats.unit}</span>
                </>
              )}
            </Stat>
            {isGrowth ? (
              <Stat label="Avg growth">
                <span className={g.average < 0 ? 'text-negative' : undefined}>{g.average > 0 ? '+' : g.average < 0 ? '−' : ''}{Math.abs(g.average)}</span>
                <span className="text-[13px] font-normal text-stone-600">/ {stats.unit}</span>
              </Stat>
            ) : (
              <Stat label="Best">
                {stats.best == null ? '—' : <>{val(stats.best)} <span className="text-[13px] font-normal text-stone-600">{stats.bestLabel?.startsWith('this') ? `· ${stats.bestLabel}` : `(${stats.bestLabel})`}</span></>}
              </Stat>
            )}
          </div>
        </div>
      </div>}

      {/* the same box in every chart type, so switching type never moves anything */}
      {/* phones 180px; desktop at least 240px (200px on screens 800px tall or less, owner 2026-11-03: the next
          row peeks above the fold), and the chart takes whatever height the row gives the card (the insight stays at
          the bottom), so the cards in a row end level with no gap under either */}
      <div ref={plotRef} onMouseLeave={() => setFocusBrand(null)} className={`relative mt-3 ${FOCUS_FX} ${plotClass ?? 'h-[180px] min-h-0 lg:h-auto lg:min-h-[240px] lg:[@media(max-height:800px)]:min-h-[200px] lg:flex-1'}`}>
        {empty || noChange ? (
          <div className="grid h-full place-items-center rounded-lg bg-tint/50 px-4 text-center text-[13px] leading-[18px] text-stone-500">
            {empty ? 'No visibility on record for this range yet.' : 'Not enough history to show change yet'}
          </div>
        ) : (
          <ResponsiveContainer key={`${chartType}-${view.granularity}-${view.compare}`} width="100%" height="100%">
            {renderChart()}
          </ResponsiveContainer>
        )}
        {/* the scoring marker's explanation, while its line or label is hovered */}
        {markerTip && (markerTip.kind === 'setup' ? h.setupChange : scoring) && !noChange && (
          <div role="tooltip" style={markerTip.right ? { right: `calc(100% - ${markerTip.x - 8}px)`, top: markerTip.y + 4 } : { left: markerTip.x + 8, top: markerTip.y + 4 }}
            className="tip-dark pointer-events-none absolute z-10 w-[260px] font-normal">
            <div className="mb-1 font-semibold">{markerTip.kind === 'setup' ? h.setupChange?.label : scoring?.label}</div>
            <div className="tip-muted">{markerTip.kind === 'setup'
              ? 'Competitors, domain or brand profile changed in Brand Setup. Earlier points stay as they were scored; the new setup counts from the next scan.'
              : scoring?.tip ?? 'Points before this line were counted the old way, so changes across it aren’t compared. Competitors the old way miscounted are hidden there.'}</div>
          </div>
        )}
      </div>
      {single && <p className="mt-1 text-[12px] leading-4 text-stone-500">{note ?? 'Showing your first sync. Trend lines appear after the next sync.'}</p>}
      {/* less history than the range picked: what there is, and where it starts */}
      {!single && !empty && h.since && <p className="mt-1 text-[12px] leading-4 text-stone-500 tabular-nums">{h.since}</p>}
      {/* a range with very few scans in it (as the app): say so, the lines are short for that reason */}
      {!single && !empty && !h.since && !compact && points.length <= 3 && <p className="mt-1 text-[12px] leading-4 text-stone-500 tabular-nums">Only {points.length} scans in this range</p>}

      {/* 16px between the dates and the insight's divider; the insight wraps, never cut off */}
      {insight && <div className="mt-auto pb-3 pt-4"><Insight explain={explain} {...insight} wrap /></div>}
    </Card>
  )
}
