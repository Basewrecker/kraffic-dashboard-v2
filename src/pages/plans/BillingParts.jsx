import { createContext, useContext, useEffect, useState } from 'react'
import { PlatformIcon } from '../../components/dashboard/icons'
import SiteLogo from '../../components/ui/SiteLogo'
import { cardTitle, subtitleCls } from '../../components/tool/ToolPage'
import { PLANS } from '../../plan/catalog.js'
import RollNumber from '../../plan/RollNumber'
import { reducedMotion } from '../../lib/motionTokens'
import { meterOf } from '../../billing/usage.js'
import { Skeleton, StatusPill } from '../../billing/ui.jsx'
import { tierOf } from './checkout/PlanCard'

// The Billing page's shared pieces (Billing page rebuild, owner 2026-11-29: "It reads like a placeholder: same numbers
// repeated, greys only, no interaction, inconsistent data. Rebuild all 4 tabs."). The tabs live in BillingOverview,
// BillingUsage, BillingInvoices and BillingPayment; BillingTab.jsx lays them out and holds the header and the dialogs.
//
// TYPE (owner: "reuse their exact type tokens … Don't invent new sizes"). Every size here is one the Sentiment, Trends
// and Fact Check pages already use:
//   T.page      the page title: 22/28 → 28/36 semibold (insights/parts.jsx PageHead: Fact Check; Trends' h1)
//   T.sub       its subtitle: 13/18 → 14/20 stone-600 (PageHead)
//   T.title     a card's title: 15/20 semibold (tool/ToolPage.jsx cardTitle: Fact Check's "Facts", "Accuracy by engine")
//   T.titleSub  the line under it: 13/18 stone-600 (ToolPage subtitleCls)
//   T.kpi       the page's big numbers: 24/32 → 40/44 semibold, -0.03em (tool/KpiStrip.jsx: Fact Check's KPI strip)
//   T.num       a number inside a card: 20/24 semibold (SentimentPage.jsx, the engine score)
//   T.unit      the regular word beside a number: 14/20 stone-500 (KpiStrip's unit)
//   T.label     a muted label: 13/18 stone-600 (KpiStrip's meta; Fact Check's row meta)
//   T.cell      a table value: 14/20 stone-900 (Fact Check's source table) · T.name: a row's name, 14/20 medium
//   the table header and rows are insights/parts.jsx `head` and `rowCls` themselves (imported where a table is drawn)
// Numbers are semibold (those pages' number weight), labels regular and muted, tabular-nums everywhere.
export const T = {
  page: 'text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-[28px] lg:leading-9',
  sub: 'text-[13px] leading-[18px] text-stone-600 lg:text-[14px] lg:leading-5',
  title: cardTitle,
  titleSub: subtitleCls,
  kpi: 'text-[24px] leading-8 font-semibold tracking-[-0.03em] text-stone-900 tabular-nums lg:text-kpi',
  num: 'text-[20px] leading-6 font-semibold text-stone-900 tabular-nums',
  unit: 'text-[14px] leading-5 text-stone-500 tabular-nums',
  label: 'text-[13px] leading-[18px] text-stone-600',
  cell: 'text-[14px] leading-5 text-stone-900 tabular-nums',
  name: 'text-[14px] leading-5 font-medium text-stone-900',
}
// surfaces: the Fact Check card (rounded-2xl, hairline, surface; 20px inside)
export const CARD = 'rounded-2xl border border-line bg-surface'
export const PAD = 'p-5 max-md:p-4'

// COLOUR (owner: "Colour with meaning only: use the app's existing semantic tokens"). The share of a limit decides it
// (billing/usage.js limitTone, tested): under 75% green, 75% to under 90% amber, 90% and over red. The tokens are the
// app's own: the Connected green (--connected, --connected-bg, --connected-ink), the usage ring's amber and red
// (--ring-warn, --ring-full), --negative for a failed payment. Everything else stays ink and grey.
export const TONE = {
  ok: { bar: 'bg-[var(--connected)]', dot: 'bg-[var(--connected)]', css: 'var(--connected)', word: 'Under the limit' },
  warn: { bar: 'bg-[var(--ring-warn)]', dot: 'bg-[var(--ring-warn)]', css: 'var(--ring-warn)', word: 'Close to the limit' },
  full: { bar: 'bg-[var(--ring-full)]', dot: 'bg-[var(--ring-full)]', css: 'var(--ring-full)', word: 'At the limit' },
}

// MOTION (owner: "once, on first load only: numbers count up, meters and bars fill"). `intro` is true only for the
// first tab drawn after the page loads (BillingTab); a tab opened later, or reduced motion, shows its final state.
// useOn(): false for the first frame, then true, so a fill has somewhere to start from.
export const IntroCtx = createContext(false)
export function useOn() {
  const intro = useContext(IntroCtx)
  const [on, setOn] = useState(() => !intro || reducedMotion())
  useEffect(() => {
    if (on) return undefined
    let r2
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setOn(true)) })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return on
}
// the entry stagger (60ms apart), only on the first load
export function useEnter() {
  const intro = useContext(IntroCtx)
  return (i) => (intro ? { className: 'enter', style: { '--i': i } } : {})
}
// a number that counts up once (700ms), landing on the exact value (cents included)
export function Count({ value, format, className = '' }) {
  const on = useOn()
  return <RollNumber value={on ? value : 0} duration={700} format={format} className={className} />
}

// A meter: a 6px track and a fill in the limit's tone, scaled from the left once. `tone` null: ink (not a limit, e.g.
// the billing period). thick: the hovered row's meter grows 2px (the parent sets group/m).
export function Meter({ pct, tone = 'ok', delay = '0ms', className = '' }) {
  const on = useOn()
  return (
    <span aria-hidden className={`block h-1.5 overflow-hidden rounded-full bg-[var(--bill-track)] transition-[height] duration-150 group-hover/m:h-2 group-focus-visible/m:h-2 motion-reduce:transition-none ${className}`}>
      <span className={`bill-fill block h-full w-full rounded-full ${tone ? TONE[tone].bar : 'bg-ink'}`} style={{ transform: `scaleX(${on ? Math.max(pct > 0 ? 0.02 : 0, Math.min(1, pct)) : 0})`, '--d': delay }} />
    </span>
  )
}
// the dark tip of a meter: used / limit / left, one row each (hover and keyboard focus; the parent is group/m)
export function MeterTip({ m, align = 'left' }) {
  const rows = m.engines ? [['On your plan', m.engines.map((e) => e.label).join(', ')]] : [['Used', m.used], ['Limit', m.limit], ['Left', m.left]]
  return (
    <span role="tooltip" className={`tip-dark pointer-events-none absolute bottom-full z-30 mb-2 ${m.engines ? 'w-56' : 'w-40'} text-left opacity-0 transition-opacity duration-150 group-hover/m:opacity-100 group-focus-visible/m:opacity-100 ${align === 'right' ? 'right-0' : 'left-0'}`}>
      <span className="flex items-center gap-2 font-medium">{!m.engines && <span aria-hidden className={`size-2 rounded-full ${TONE[m.tone].dot}`} />}{m.name}</span>
      {rows.map(([k, v]) => (
        <span key={k} className={`mt-1 flex justify-between gap-4 tabular-nums ${m.engines ? 'flex-col !gap-0.5' : ''}`}><span className="tip-muted">{k}</span><span className={m.engines ? '' : 'font-semibold'}>{v}</span></span>
      ))}
      {!m.engines && <span className="tip-muted mt-1.5 block">{TONE[m.tone].word}{m.where ? ` · open ${m.where}` : ''}</span>}
    </span>
  )
}

// The plan-change marker (owner: "the plan tier colour from the Done-screen plan card for plan changes"). That card is
// tone-on-tone ink with a grey tier mark and no hue of its own, so the marker is the card's ink and the tier mark
// itself: short bars filled up to the plan's level in its group. No colour is invented for it.
export function TierMark({ planId, onInk = false, className = '' }) {
  const plan = PLANS.find((p) => p.id === planId)
  if (!plan) return null
  const t = tierOf(plan)
  return (
    <span role="img" aria-label={`${plan.name}: plan level ${t.level} of ${t.of}`} title={`Plan level ${t.level} of ${t.of}`} className={`inline-flex shrink-0 items-end gap-[2px] ${className}`}>
      {Array.from({ length: t.of }, (_, i) => (
        <span key={i} className={`block w-[3px] rounded-full ${i < t.level ? (onInk ? 'bg-[var(--on-ink)]' : 'bg-ink') : onInk ? 'bg-[color-mix(in_srgb,var(--on-ink)_30%,transparent)]' : 'bg-[var(--color-line-strong)]'}`} style={{ height: 4 + i * 2 }} />
      ))}
    </span>
  )
}
export const planName = (id) => PLANS.find((p) => p.id === id)?.name ?? '—'

// the plan's engines in their own logo colours (icons.jsx; Perplexity by its site logo, as on the Plans page)
export function EngineLogos({ engines, size = 16, className = '' }) {
  return (
    <span className={`flex flex-wrap items-center gap-1.5 ${className}`} role="img" aria-label={engines.map((e) => e.label).join(', ')}>
      {engines.map((e) => (
        <span key={e.label} title={e.label} className="grid shrink-0 place-items-center" style={{ width: size, height: size }}>
          {e.engine ? <PlatformIcon id={e.engine} size={size} /> : <SiteLogo domain={e.domain} name={e.label} className="size-full rounded" initialClass="text-[9px]" />}
        </span>
      ))}
    </span>
  )
}

// An invoice's status (owner: "Status pills coloured (Paid / Upcoming / Failed)"): Paid is the app's green pill, Failed
// the red of an error, Upcoming a neutral pill with a hollow dot (amber is kept for limits at 75–90%, so it isn't
// used here). Void and Refunded stay neutral.
export function InvPill({ status }) {
  if (status === 'Paid') return <StatusPill tone="active">Paid</StatusPill>
  if (status === 'Failed') return <span className="inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--rep-down-bg)] px-2.5 text-[12px] leading-4 font-medium text-negative"><span aria-hidden className="size-2 rounded-full bg-negative" />Failed</span>
  return <StatusPill>{status === 'Upcoming' && <span aria-hidden className="size-2 rounded-full border-[1.5px] border-stone-500" />}{status}</StatusPill>
}

// ---------------------------------------------------------------- the account's numbers, shaped for the tabs
const limitOf = (planId) => PLANS.find((p) => p.id === planId)?.prompts ?? null
// the 6 months of prompts with the plan and its limit each month; this month is read live (and, for a client, never
// above the limit)
export function monthsOf(b, u) {
  const hist = b.usageHistory ?? []
  return hist.map((h, i) => {
    const last = i === hist.length - 1
    const limit = last ? u.limit : limitOf(h.plan) ?? u.limit
    return { month: h.month, v: last ? u.used : Math.min(h.prompts, limit), limit, plan: h.plan, competitors: last ? b.usage?.competitors ?? h.competitors : h.competitors, logins: last ? b.usage?.logins ?? h.logins : h.logins, last }
  })
}
// The limits (owner: "prompts, competitors, logins, brands and engines"), each with what is in use, what is left, its
// tone, the count in the first month of the history ("since Jun") and where it is managed. Engines are what the plan
// includes, all of them on: an entitlement, not something that runs out, so it has logos and no tone. Brands: the
// limit is a SAMPLE (billing/state.js BRAND_LIMIT); without one the meter isn't drawn.
export function limitsOf(b, u) {
  const usage = b.usage ?? {}
  const first = (b.usageHistory ?? [])[0] ?? {}
  const firstPlan = PLANS.find((p) => p.id === first.plan)
  const row = (key, name, used, limit, was, href, where) => ({ key, name, ...meterOf(used, limit), was, href, where })
  const rows = [
    row('prompts', 'Prompts', u.used, u.limit, first.prompts, '/tracker', 'Prompt Hub'),
    row('competitors', 'Competitors', usage.competitors ?? 0, b.plan.competitors, first.competitors, '/brands', 'Brand Setup'),
    row('logins', 'Logins', usage.logins ?? 0, b.plan.logins, first.logins, '/team', 'Team'),
  ]
  if (b.brandLimit != null) rows.push(row('brands', 'Brands', usage.brands ?? 0, b.brandLimit, first.brands, '/brands', 'Brand Setup'))
  const engines = b.plan.engines ?? []
  if (engines.length) rows.push({ key: 'engines', name: 'AI engines', used: engines.length, limit: engines.length, left: 0, pct: 1, tone: 'ok', engines, was: firstPlan?.engines?.length ?? null })
  return rows
}
// the fullest real limit (never the engines), for the upgrade note
export const fullest = (rows) => [...rows].filter((r) => !r.engines && r.limit).sort((a, z) => z.pct - a.pct)[0]

// the loading state: the tab's shapes, no words
export function BillingLoading({ view }) {
  const S = Skeleton
  if (view !== 'overview') return <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-3 md:gap-4"><S className="h-[220px] !rounded-2xl" /><S className="h-[320px] !rounded-2xl" /></div>
  return (
    <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-3 md:gap-4">
      <div className={`${CARD} ${PAD} grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]`}>
        <S className="aspect-[1.586] w-full !rounded-[20px]" />
        <div className="flex flex-col gap-3"><S className="h-4 w-24" /><S className="h-11 w-56" /><S className="h-5 w-40" /><S className="mt-auto h-2 w-full" /><S className="h-4 w-64" /></div>
      </div>
      <div className={`${CARD} ${PAD} grid grid-cols-2 gap-4 md:grid-cols-5`}>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex flex-col gap-2"><S className="h-4 w-20" /><S className="h-6 w-16" /><S className="h-1.5 w-full" /></div>)}</div>
      <div className={`${CARD} ${PAD} flex items-end gap-5`}>{[40, 58, 64, 70, 82, 90].map((h, i) => <div key={i} aria-hidden className="flex h-[240px] flex-1 items-end"><div className="w-full animate-pulse rounded-t-md bg-tint motion-reduce:animate-none" style={{ height: `${h}%` }} /></div>)}</div>
    </div>
  )
}
