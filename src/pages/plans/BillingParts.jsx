import { createContext, useContext, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { PlatformIcon } from '../../components/dashboard/icons'
import { PLANS } from '../../plan/catalog.js'
import RollNumber from '../../plan/RollNumber'
import { reducedMotion } from '../../lib/motionTokens'
import { meterOf } from '../../billing/usage.js'
import { BRAND_LIMIT } from '../../billing/state.js'
import { Skeleton, StatusPill } from '../../billing/ui.jsx'
import { tierColor, tierOf, tierOn } from './checkout/PlanCard'

// The Billing page's shared pieces. Round 7 (owner, 2026-11-30: "it still looks like a template: identical white
// cards, green on everything, weak type, no visible interaction, repeated content. Rebuild all 4 tabs to a finished,
// premium standard"). The tabs live in BillingOverview, BillingUsage, BillingInvoices and BillingPayment;
// BillingTab.jsx lays them out and holds the header, the state banners and the dialogs.
//
// TYPE (owner: "Copy their exact type tokens … No new sizes or weights"). Every size is one Sentiment, Trends or Fact
// Check already uses (docs/billing-round7.md has the table):
//   T.page    the page title: 22/28 → 28/36 semibold (insights/parts.jsx PageHead; Trends' h1)
//   T.title   a section's title: 18/26 semibold (SentimentPage.jsx h2: "Over time", "Sources"); it was 15/20
//   T.col     a column's or a sub-section's title: 15/22 semibold (Sentiment COL_TITLE; also its row titles)
//   T.sub     the line under a title: 13/18 stone-600 (tool/ToolPage.jsx subtitleCls)
//   T.hero    the page's one big number: 40/44 → 64/64 semibold, -0.03em (Sentiment's score at its phone size)
//   T.kpi     a big number: 24/32 → 40/44 semibold, -0.03em (tool/KpiStrip.jsx, Fact Check)
//   T.num     a number in a row: 20/24 semibold (Sentiment's engine score)
//   T.unit    the unit or second number beside a number: 14/20 stone-500, regular (KpiStrip's unit)
//   T.label   a muted label: 13/18 stone-600 · T.cap: the label over a number, medium (Sentiment's "Sentiment score")
//   T.cell    a table value: 14/20 stone-900 · T.name: a row's name, 14/20 semibold (Trends' row values)
//   T.head    a table's header cell: 13/18 medium stone-500 (insights/parts.jsx `head`), with no band and no borders
// Key numbers are semibold (those pages' number weight) and large; labels regular and muted; units smaller and muted;
// tabular-nums on every number.
export const T = {
  page: 'text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-[28px] lg:leading-9',
  title: 'text-[18px] leading-[26px] font-semibold text-stone-900',
  col: 'text-[15px] leading-[22px] font-semibold text-stone-900',
  sub: 'mt-0.5 text-[13px] leading-[18px] text-stone-600',
  hero: 'text-[40px] leading-[44px] font-semibold tracking-[-0.03em] text-stone-900 tabular-nums lg:text-[64px] lg:leading-[64px]',
  kpi: 'text-[24px] leading-8 font-semibold tracking-[-0.03em] text-stone-900 tabular-nums lg:text-kpi',
  num: 'text-[20px] leading-6 font-semibold text-stone-900 tabular-nums',
  unit: 'text-[14px] leading-5 text-stone-500 tabular-nums',
  label: 'text-[13px] leading-[18px] text-stone-600',
  cap: 'text-[13px] leading-[18px] font-medium text-stone-600',
  cell: 'text-[14px] leading-5 text-stone-900 tabular-nums',
  name: 'text-[14px] leading-5 font-semibold text-stone-900',
  head: 'text-[13px] leading-[18px] font-medium text-stone-500',
}
// SURFACES (owner: "not every section needs the same white card. Vary weight"). Three weights:
//   HERO    the one strong surface of a tab: surface fill, hairline, a soft shadow (the Overview's plan, the card on file)
//   flush   everything else sits on the page, as on Sentiment and Trends: a title, then rows on hairlines
//   PANEL   a quiet inset (an opened row, the receipt): tint, no border
export const HERO = 'rounded-2xl border border-line bg-surface shadow-[var(--bill-hero-shadow)]'
export const PANEL = 'rounded-xl bg-tint'
export const CARD = 'rounded-2xl border border-line bg-surface' // the ended state's older cards
export const PAD = 'p-5 max-md:p-4'
// a flush table: the header row (no band, no borders: one hairline under it) and a row
export const HEAD_ROW = `hidden items-center gap-x-4 border-b border-line pb-2.5 ${T.head} md:grid`
export const ROW = 'group/row relative grid items-center gap-x-4 border-b border-[var(--div)] transition-colors duration-150 hover:bg-tint focus-within:bg-tint'

// COLOUR (owner: "Colour has meaning only").
//   Limits   the share of a limit decides (billing/usage.js limitTone, tested): under 75% neutral ink, 75% to under
//            90% amber, 90% and over red. No green meters.
//   Green    only "Paid", "Active" and a payment that went through (InvPill, the plan's status, Activity's check).
//   Amber    only a meter at 75% to under 90%, and the card-expiring note (owner, 2026-12-01).
//   Red      a failed payment, and a limit at 90% and over (the meter and its "left" count; ink below that).
//   Tiers    each plan has one muted colour (index.css --tier-*; checkout/PlanCard tierColor): chart bars, the step
//            line, plan chips, Activity's plan-change icons, the plan card's tier mark.
export const TONE = {
  ok: { bar: 'bg-ink', dot: 'bg-ink', css: 'var(--ink)', word: 'Under the limit' },
  warn: { bar: 'bg-[var(--ring-warn)]', dot: 'bg-[var(--ring-warn)]', css: 'var(--ring-warn)', word: 'Close to the limit' },
  full: { bar: 'bg-[var(--ring-full)]', dot: 'bg-[var(--ring-full)]', css: 'var(--ring-full)', word: 'At the limit' },
}
export { tierColor, tierOn }
// a tier colour as a soft fill (a chip, an icon disc) and as a past month's bar
export const tierSoft = (planId, pct = 13) => `color-mix(in srgb, ${tierColor(planId)} ${pct}%, transparent)`
export const tierPast = (planId) => `color-mix(in srgb, ${tierColor(planId)} 46%, var(--color-page))`

// MOTION (owner: "On first load only: numbers count up, meters and bars grow, hero card does a subtle settle"). `intro`
// is true only for the first tab drawn after the page loads (BillingTab); a tab opened later, or reduced motion, shows
// its final state. useOn(): false for the first frame, then true, so a fill has somewhere to start from.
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
// the page's toast (BillingTab provides it: dashboard/overlays.jsx useToast)
export const ToastCtx = createContext(() => {})
export const useBillToast = () => useContext(ToastCtx)

// A meter: a track and a fill, scaled from the left once. tone: a limit's tone (ok = ink) · color: a CSS colour in its
// place (the billing period takes the plan's tier colour). size: 'md' 6px (the main meters) · 'sm' 3px (rows, as the
// thin meters on Trends and Sentiment). The hovered meter grows a little (the parent is group/m).
export function Meter({ pct, tone = 'ok', color = null, size = 'md', delay = '0ms', className = '' }) {
  const on = useOn()
  const h = size === 'sm' ? 'h-[3px] group-hover/m:h-1' : 'h-1.5 group-hover/m:h-2'
  return (
    <span aria-hidden className={`block overflow-hidden rounded-full bg-[var(--bill-track)] transition-[height] duration-150 motion-reduce:transition-none ${h} ${className}`}>
      <span className={`bill-fill block h-full w-full rounded-full ${color ? '' : TONE[tone].bar}`} style={{ transform: `scaleX(${on ? Math.max(pct > 0 ? 0.02 : 0, Math.min(1, pct)) : 0})`, '--d': delay, background: color ?? undefined }} />
    </span>
  )
}
// The dark hover card of a meter, a row or a logo row, in the Trends tooltip's style (ChartHoverCard: a 12/16 title,
// then rows with a muted name and a semibold value). Shown by its group on hover and keyboard focus (group/m).
//   rows: [[name, value, colour?]] · note: one muted line under them
export function Tip({ title, rows = [], note = null, align = 'left', className = '' }) {
  return (
    <span role="tooltip" className={`bill-tip pointer-events-none absolute bottom-full z-30 mb-2 w-max min-w-[168px] max-w-[280px] text-left opacity-0 transition-opacity duration-150 group-hover/m:opacity-100 group-focus-visible/m:opacity-100 group-has-[:focus-visible]/m:opacity-100 ${align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'} ${className}`}>
      <span className="block text-[12px] leading-4 font-medium tabular-nums">{title}</span>
      {rows.length > 0 && (
        <span className="mt-2 flex flex-col gap-1.5">
          {rows.map(([k, v, color]) => (
            <span key={k} className="flex items-center gap-2 text-[13px] leading-[18px] font-normal">
              {color && <span aria-hidden className="h-[3px] w-2.5 shrink-0 rounded-full" style={{ background: color }} />}
              <span className="tip-muted min-w-0 flex-1">{k}</span>
              <span className="ml-4 shrink-0 font-semibold tabular-nums">{v}</span>
            </span>
          ))}
        </span>
      )}
      {note && <span className="tip-muted mt-2 block text-[12px] leading-4 font-normal">{note}</span>}
    </span>
  )
}
// a limit's hover card: used / limit / left
export const MeterTip = ({ m, align = 'left', note = null }) => (m.engines
  ? <Tip title={m.name} align={align} rows={m.engines.map((e) => [e.label, ''])} note={note ?? 'All included on your plan'} />
  : <Tip title={m.name} align={align} rows={[['Used', m.used, TONE[m.tone].css], ['Limit', m.limit], ['Left', m.left]]} note={note ?? TONE[m.tone].word} />)

// The tier mark: short bars filled up to the plan's level in its group, in the plan's tier colour (the plan card's
// own mark, small).
export function TierMark({ planId, className = '' }) {
  const plan = PLANS.find((p) => p.id === planId)
  if (!plan) return null
  const t = tierOf(plan)
  return (
    <span role="img" aria-label={`${plan.name}: plan level ${t.level} of ${t.of}`} className={`inline-flex shrink-0 items-end gap-[2px] ${className}`}>
      {Array.from({ length: t.of }, (_, i) => (
        <span key={i} className={`block w-[3px] rounded-full ${i < t.level ? '' : 'bg-[var(--color-line-strong)]'}`} style={{ height: 4 + i * 2, background: i < t.level ? tierColor(planId) : undefined }} />
      ))}
    </span>
  )
}
export const planName = (id) => PLANS.find((p) => p.id === id)?.name ?? '—'
// A plan, wherever one is named in a table or a list: the tier mark and the name on the tier's soft fill
export function PlanChip({ planId, className = '' }) {
  return (
    <span data-plan-chip={planId} className={`inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[13px] leading-[18px] font-medium text-stone-900 ${className}`} style={{ background: tierSoft(planId) }}>
      <TierMark planId={planId} />{planName(planId)}
    </span>
  )
}

// The plan's engines (owner: "Engine logos in full colour, all the same size, no white circles, same set
// everywhere"): the app's own marks (dashboard/icons.jsx), bare, one size; Perplexity is drawn there too now.
export const engineId = (e) => e.engine ?? (e.domain === 'perplexity.ai' ? 'perplexity' : null)
export function EngineLogos({ engines, size = 18, gap = 'gap-2', className = '' }) {
  return (
    <span className={`flex flex-wrap items-center ${gap} ${className}`} role="img" aria-label={engines.map((e) => e.label).join(', ')}>
      {engines.map((e) => <span key={e.label} title={e.label} className="grid shrink-0 place-items-center" style={{ width: size, height: size }}><PlatformIcon id={engineId(e)} size={size} /></span>)}
    </span>
  )
}

// An invoice's status: Paid is the app's green pill (the page's only green, with a payment's check); Failed the red
// of an error; Upcoming neutral with a hollow dot; Processing (a bank debit still clearing) neutral with a small
// spinner. Void and Refunded stay neutral.
export function InvPill({ status }) {
  if (status === 'Paid') return <StatusPill tone="active">Paid</StatusPill>
  if (status === 'Failed') return <span className="inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--rep-down-bg)] px-2.5 text-[12px] leading-4 font-medium text-negative"><span aria-hidden className="size-2 rounded-full bg-negative" />Failed</span>
  if (status === 'Processing') return <StatusPill><Loader2 size={12} aria-hidden className="animate-spin text-stone-500 motion-reduce:animate-none" />Processing</StatusPill>
  return <StatusPill>{status === 'Upcoming' && <span aria-hidden className="size-2 rounded-full border-[1.5px] border-stone-500" />}{status}</StatusPill>
}

// A state's notice (round 7: "each must look designed"): one block above the tab's content. tone: 'red' (a failed
// payment) · 'amber' (only the card expiring: owner, 2026-12-01) · 'calm' (everything else).
// icon: a lucide icon · mark: a node in its place · children: the owner's sentence, in ink · title: optional, a few
// words above it (then the sentence is muted)
export function Banner({ tone = 'calm', icon: Icon = null, mark = null, title, children, actions = null, ...rest }) {
  const look = tone === 'red' ? 'border-[var(--bill-fail-line)] bg-[var(--bill-fail-bg)]' : tone === 'amber' ? 'border-[var(--bill-warn-line)] bg-[var(--bill-warn-bg)]' : 'border-line bg-surface'
  const disc = tone === 'red' ? 'bg-[var(--rep-down-bg)] text-negative' : tone === 'amber' ? 'bg-[color-mix(in_srgb,var(--ring-warn)_16%,transparent)] text-[var(--ring-warn)]' : 'bg-tint text-stone-700'
  return (
    <section role={tone === 'red' ? 'alert' : 'status'} data-banner={tone} className={`flex flex-col gap-4 rounded-2xl border p-4 md:flex-row md:items-center md:gap-5 md:px-5 ${look}`} {...rest}>
      <div className={`flex min-w-0 flex-1 gap-3.5 ${title ? 'items-start' : 'items-center'}`}>
        <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full ${disc}`}>{mark ?? (Icon && <Icon size={17} />)}</span>
        <div className="min-w-0 flex-1">
          {title && <h2 className={T.col}>{title}</h2>}
          <div className={`text-[14px] leading-5 text-pretty tabular-nums ${title ? 'mt-0.5 text-stone-600' : 'text-stone-900'}`}>{children}</div>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 max-md:pl-[50px]">{actions}</div>}
    </section>
  )
}

// ---------------------------------------------------------------- the account's numbers, shaped for the tabs
const planOf = (id) => PLANS.find((p) => p.id === id)
// the 6 months with the plan and its limits each month; this month is read live (and, for a client, never above the limit)
export function monthsOf(b, u) {
  const hist = b.usageHistory ?? []
  return hist.map((h, i) => {
    const last = i === hist.length - 1
    const limit = last ? u.limit : planOf(h.plan)?.prompts ?? u.limit
    const live = (k) => (last ? b.usage?.[k] ?? h[k] : h[k])
    return { month: h.month, v: last ? u.used : Math.min(h.prompts, limit), limit, plan: h.plan, competitors: live('competitors'), logins: live('logins'), brands: live('brands'), last }
  })
}
// The limits: what is in use, what is left, the tone, the count in the first month ("since Jun"), each month's count
// and limit (the opened row's mini chart), one line on what counts, and where it is managed. Engines are what the plan
// includes, all of them on: an entitlement, not something that runs out, so it has logos and no tone. Brands: the
// limit is a SAMPLE (billing/state.js BRAND_LIMIT); without one the row isn't drawn.
// SAMPLE COPY (round 7, invented): the "what counts" lines.
export function limitsOf(b, u) {
  const usage = b.usage ?? {}
  const months = monthsOf(b, u)
  const first = months[0] ?? {}
  const capOf = { prompts: (m) => m.limit, competitors: (m) => planOf(m.plan)?.competitors ?? null, logins: (m) => planOf(m.plan)?.logins ?? null, brands: (m) => BRAND_LIMIT[m.plan] ?? null }
  const valOf = { prompts: (m) => m.v, competitors: (m) => m.competitors, logins: (m) => m.logins, brands: (m) => m.brands }
  const row = (key, name, used, limit, what, href, where) => ({ key, name, ...meterOf(used, limit), was: valOf[key](first), what, href, where,
    history: months.map((m) => ({ month: m.month, plan: m.plan, v: valOf[key](m), limit: capOf[key](m), last: m.last })) })
  const rows = [
    row('prompts', 'Prompts', u.used, u.limit, 'Every prompt you track counts once, across all your brands.', '/tracker', 'Prompt Hub'),
    row('competitors', 'Competitors', usage.competitors ?? 0, b.plan.competitors, 'The competitors tracked on your busiest brand.', '/brands', 'Brand Setup'),
    row('logins', 'Logins', usage.logins ?? 0, b.plan.logins, 'Each person who can sign in to this workspace counts once.', '/team', 'Team'),
  ]
  if (b.brandLimit != null) rows.push(row('brands', 'Brands', usage.brands ?? 0, b.brandLimit, 'Each brand you track counts once.', '/brands', 'Brand Setup'))
  const engines = b.plan.engines ?? []
  if (engines.length) rows.push({ key: 'engines', name: 'AI engines', used: engines.length, limit: engines.length, left: 0, pct: 1, tone: 'ok', engines, was: planOf(first.plan)?.engines?.length ?? null,
    what: 'The AI engines your prompts are checked on. All of them are included; there is nothing to use up.' })
  return rows
}
// the fullest real limit (never the engines)
export const fullest = (rows) => [...rows].filter((r) => !r.engines && r.limit).sort((a, z) => z.pct - a.pct)[0]

// the loading state: the tab's shapes, no words
export function BillingLoading({ view }) {
  const S = Skeleton
  if (view !== 'overview') return <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-6"><S className="h-7 w-40" /><S className="h-[220px] !rounded-2xl" /><S className="h-[320px] !rounded-2xl" /></div>
  return (
    <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-10">
      <div className={`${HERO} ${PAD} grid grid-cols-1 gap-6 md:grid-cols-[340px_minmax(0,1fr)] md:gap-10`}>
        <S className="aspect-[1.586] w-full !rounded-[20px]" />
        <div className="flex flex-col gap-3"><S className="h-4 w-24" /><S className="h-14 w-64" /><S className="h-5 w-40" /><S className="mt-auto h-2 w-full" /><S className="h-4 w-64" /></div>
      </div>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex flex-col gap-2"><S className="h-4 w-20" /><S className="h-8 w-16" /><S className="h-1.5 w-full" /></div>)}</div>
      <div className="flex items-end gap-5">{[40, 58, 64, 70, 82, 90].map((h, i) => <div key={i} aria-hidden className="flex h-[200px] flex-1 items-end"><div className="w-full animate-pulse rounded-t-md bg-tint motion-reduce:animate-none" style={{ height: `${h}%` }} /></div>)}</div>
    </div>
  )
}
