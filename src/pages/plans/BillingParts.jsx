import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { trackedPrompts } from '../../data/mock'
import { PLANS } from '../../plan/catalog.js'
import { ringTone } from '../../plan/plan.js'
import RollNumber from '../../plan/RollNumber'
import { daysUntil, monthName, money, period, shortDate } from '../../billing/format.js'
import { priceOf } from '../../billing/state.js'
import { cumulative, monthDelta, planSince, topicCounts, topicSplit } from '../../billing/usage.js'
import { B, Btn, InlineError, Pending, Skeleton, SubStatus, TextLink } from '../../billing/ui.jsx'

// The Billing tab's Walbox-round pieces (owner, 2026-11-28: "the Walbox Subscriptions screen, in our design system"):
// the KPI strip (one card in three, a faint area behind each number), "Your plan in use" (the big number, the topic
// split and the last 6 months against the plan's limit) and the invoice table. BillingTab.jsx lays them out per sub-tab.

export const card = 'rounded-2xl border border-line bg-surface p-5 md:p-6'
export const title = 'text-[15px] leading-[22px] font-semibold text-stone-900'
export const label = 'text-[13px] leading-[18px] font-medium text-stone-500'
// the delay a fill waits for: the block's place in the entry order (60ms apart, see .enter) plus its own rise
export const after = (i) => `${i * 60 + 260}ms`

const TONE_BG = { ok: 'bg-ink', warn: 'bg-[var(--ring-warn)]', full: 'bg-[var(--ring-full)]' }
const SEG = ['bg-[var(--bill-seg-1)]', 'bg-[var(--bill-seg-2)]', 'bg-[var(--bill-seg-3)]', 'bg-[var(--bill-seg-4)]', 'bg-[var(--bill-seg-5)]']
const limitOf = (planId) => PLANS.find((p) => p.id === planId)?.prompts ?? null

// the 6 months of prompts with the plan's limit each month; this month is read live (and, for a client, never above
// the limit)
export function monthsOf(b, u) {
  const hist = b.usageHistory ?? []
  return hist.map((h, i) => {
    const last = i === hist.length - 1
    const limit = last ? u.limit : limitOf(h.plan) ?? u.limit
    return { month: h.month, v: last ? u.used : Math.min(h.prompts, limit), limit, plan: h.plan, competitors: h.competitors, logins: h.logins }
  })
}

// ---------------------------------------------------------------- the faint area behind a KPI's number
// A stretched SVG (the hairline stays crisp: non-scaling stroke); the area is a flat, very faint fill, never a gradient.
// step: a staircase (a price that changes on a date), else straight segments. Draws in left to right (clip-path).
function AreaSpark({ values, step = false, delay }) {
  if (values.length < 2) return null
  const max = Math.max(...values), min = Math.min(...values) * (step ? 0.6 : 0.7)
  const y = (v) => 40 - ((v - min) / (max - min || 1)) * 30 - 4
  const xs = values.map((_, i) => (i / (values.length - 1)) * 100)
  let d = `M0 ${y(values[0])}`
  values.forEach((v, i) => { if (!i) return; d += step ? ` L${xs[i]} ${y(values[i - 1])} L${xs[i]} ${y(v)}` : ` L${xs[i]} ${y(v)}` })
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden className="spark-draw pointer-events-none absolute inset-x-0 bottom-0 h-[34%] w-full" style={{ '--d': delay }}>
      <path d={`${d} L100 40 L0 40 Z`} fill="var(--bill-area)" />
      <path d={d} fill="none" stroke="var(--bill-area-line)" strokeWidth="1.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

// a small chip in a KPI's corner (Walbox's "+6.4%"): neutral, a tone dot when a usage threshold is passed
const Chip = ({ children, tone = null }) => (
  <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] leading-4 font-medium text-stone-700 tabular-nums">
    {tone && tone !== 'ok' && <span aria-hidden className={`size-1.5 rounded-full ${TONE_BG[tone]}`} />}
    {children}
  </span>
)

function Kpi({ name, chip, value, unit, sub, spark }) {
  return (
    <div className="relative min-h-[152px] overflow-hidden px-5 pb-14 pt-4 md:px-6 md:pt-5">
      {spark}
      <div className="relative">
        <div className="flex min-h-6 items-center justify-between gap-3"><p className={label}>{name}</p>{chip}</div>
        <p className="mt-2 flex items-baseline gap-1 whitespace-nowrap">
          <span className="text-[32px] leading-10 font-bold tracking-[-0.03em] text-stone-900 tabular-nums">{value}</span>
          {unit && <span className="text-[15px] leading-[22px] text-stone-500 tabular-nums">{unit}</span>}
        </p>
        <p className="mt-1 text-[13px] leading-[18px] text-stone-600 tabular-nums">{sub}</p>
      </div>
    </div>
  )
}

// The KPI strip: Plan · Prompts used · Next payment, one card split in three (stacked on phones). Every number is the
// sample data's: "since Aug 27" is the upgrade in the activity, "+13 this month" is Nov against Oct, "in 30 days" is
// Nov 27 → Dec 27.
export function KpiStrip({ b, c, u, on }) {
  const months = monthsOf(b, u)
  const delta = monthDelta(b.usageHistory ?? [], 'prompts', u.used)
  const since = planSince(b.activity ?? [], b.plan.name)
  const paid = [...b.invoices].reverse().filter((i) => i.status === 'Paid').map((i) => i.amount)
  const tone = ringTone(u.pct)
  const pct = Math.round(Math.min(1, u.used / u.limit) * 100)
  const cardWords = c.member ? 'Card on file' : c.state === 'ok' && !c.none && !c.paused && c.card ? `${c.card.brand} ·· ${c.card.last4}` : null

  let next
  if (b.status === 'pastdue') {
    next = { name: 'Pay by', chip: <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] leading-4 font-medium text-stone-700"><span aria-hidden className="size-1.5 rounded-full bg-negative" />Overdue</span>,
      value: shortDate(b.graceEnd), sub: <Pending n="decision 11"><B>{b.daysLeft}</B> {b.daysLeft === 1 ? 'day' : 'days'} left · <B>{money(b.due.amount)}</B> due</Pending> }
  } else if (b.status === 'cancelling') {
    next = { name: 'Next payment', value: 'None', sub: <>Your plan ends <B>{shortDate(b.paidThrough)}</B></> }
  } else {
    const amount = b.scheduled ? priceOf(b.scheduled.plan.id) : b.price
    const days = daysUntil(b.renews)
    next = { name: 'Next payment', chip: <Chip>{b.scheduled ? <Pending n="decision 9">{money(amount)}</Pending> : money(amount)}</Chip>, value: shortDate(b.renews),
      sub: <>in <B>{days}</B> {days === 1 ? 'day' : 'days'}{b.scheduled ? <> · for {b.scheduled.plan.name}</> : cardWords ? <> · {cardWords}</> : c.state === 'loading' ? <> · <span aria-hidden className="inline-block h-3.5 w-16 animate-pulse rounded bg-tint align-middle motion-reduce:animate-none" /></> : null}</> }
  }
  return (
    <section aria-label="Plan summary" className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
      <Kpi name="Plan" chip={<SubStatus b={b} />}
        value={<Pending n="decision 6">{money(b.price)}</Pending>} unit="/mo"
        sub={since ? <>{b.plan.name} since <B>{shortDate(since)}</B></> : b.plan.name}
        spark={<AreaSpark values={paid} step delay={after(1)} />} />
      <Kpi name="Prompts used" chip={<Chip tone={tone}>{pct}%</Chip>}
        value={<RollNumber value={on ? u.used : 0} duration={900} />} unit={`/ ${u.limit}`}
        sub={delta === 0 ? 'No change this month' : <><B>{delta > 0 ? '+' : '−'}{Math.abs(delta)}</B> this month</>}
        spark={<AreaSpark values={months.map((m) => m.v)} delay={after(1)} />} />
      <Kpi {...next} spark={<AreaSpark values={cumulative(paid)} delay={after(1)} />} />
    </section>
  )
}

// ---------------------------------------------------------------- Your plan in use
// the topic split: one bar in graphite steps (ink = the biggest topic, "Other" lightest), 2px apart
function SegBar({ split, on, delay }) {
  return (
    <div aria-hidden className="flex h-2.5 w-full gap-[3px] overflow-hidden rounded-full">
      {split.map((t, i) => (
        <span key={t.label} className={`bill-fill h-full rounded-[3px] first:rounded-l-full last:rounded-r-full ${SEG[i]}`}
          style={{ flexGrow: t.count, flexBasis: 0, transform: `scaleX(${on ? 1 : 0})`, '--d': `calc(${delay} + ${i * 70}ms)` }} />
      ))}
    </div>
  )
}
// one column under the bar: the share big, "%" regular, the topic, the count. "Other" names its topics in the dark tip
function SplitCol({ t, i }) {
  return (
    <li className="min-w-0 border-line sm:border-l sm:pl-4 sm:first:border-l-0 sm:first:pl-0">
      <p className="flex items-baseline gap-0.5 tabular-nums"><span className="text-[28px] leading-8 font-bold tracking-[-0.03em] text-stone-900">{t.pct}</span><span className="text-[14px] leading-5 text-stone-500">%</span></p>
      <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[13px] leading-[18px] text-stone-700">
        <span aria-hidden className={`size-2 shrink-0 rounded-full ${SEG[i]}`} />
        {t.other ? (
          <span tabIndex={0} className="group/oth relative truncate rounded outline-none focus-visible:ring-2 focus-visible:ring-focus">
            Other<span className="text-stone-500"> · {t.topics.length}</span>
            <span role="tooltip" className="tip-dark pointer-events-none absolute bottom-full left-0 z-30 mb-2 w-max opacity-0 transition-opacity duration-150 group-hover/oth:opacity-100 group-focus-visible/oth:opacity-100">{t.topics.join(', ')}</span>
          </span>
        ) : <span className="truncate">{t.label}</span>}
      </p>
      <p className="mt-0.5 text-[12px] leading-4 text-stone-500 tabular-nums">{t.count} prompts</p>
    </li>
  )
}

// The last 6 months as bars (past months graphite, this month ink, amber or red by the usage thresholds) with the
// plan's limit as a dashed step line over them (Visibility's 100 until the Aug 27 upgrade, then 200).
function UsageChart({ months, delay }) {
  const top = Math.max(...months.map((m) => Math.max(m.v, m.limit))) * 1.12
  const n = months.length
  const yOf = (v) => 100 - (v / top) * 100
  let d = ''
  months.forEach((m, i) => { const x0 = (i / n) * 100, x1 = ((i + 1) / n) * 100; d += `${i ? ' L' : 'M'}${x0} ${yOf(m.limit)} L${x1} ${yOf(m.limit)}` })
  const now = months.at(-1)
  return (
    <div>
      <div className="relative h-[200px] md:h-[216px]">
        {/* the baseline */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-line" />
        {/* the limit line sits behind the bars' values (each value has the card colour behind it, so the line breaks around it) */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="bill-limit-draw pointer-events-none absolute inset-0 size-full overflow-visible" style={{ '--d': `calc(${delay} + 300ms)` }}>
          <path d={d} fill="none" stroke="var(--bill-limit)" strokeWidth="1.25" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="absolute inset-0 grid items-end gap-3 sm:gap-4" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label="Prompts tracked by month">
          {months.map((m, i) => {
            const last = i === n - 1
            const tone = ringTone(m.v / m.limit)
            const h = (m.v / top) * 100
            return (
              <li key={m.month} className="group/bar relative flex h-full flex-col items-center justify-end" aria-label={`${monthName(m.month)}: ${m.v} of ${m.limit} prompts`}>
                <span className={`relative mb-1 rounded bg-surface px-1 text-[12px] leading-4 tabular-nums ${last ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>{m.v}</span>
                <span className="flex w-full max-w-[44px] justify-center" style={{ height: `${h}%` }}>
                  <span className={`bar-rise block size-full rounded-t-md transition-colors duration-150 ${last ? TONE_BG[tone] : 'bg-[var(--bill-bar)] group-hover/bar:bg-[var(--bill-bar-hover)]'}`} style={{ '--i': i, '--d': delay }} />
                </span>
              </li>
            )
          })}
        </ol>
        <span aria-hidden className="absolute right-0 -translate-y-full pb-1 text-[11px] leading-4 text-stone-500 tabular-nums" style={{ top: `${yOf(now.limit)}%` }}>Limit {now.limit}</span>
      </div>
      <p aria-hidden className="mt-2 grid gap-3 text-center text-[12px] leading-4 text-stone-500 sm:gap-4" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {months.map((m, i) => <span key={m.month} className={i === n - 1 ? 'font-medium text-stone-900' : ''}>{monthName(m.month).slice(0, 3)}</span>)}
      </p>
    </div>
  )
}

export function UsageHero({ b, u, on, nudge = null }) {
  const split = topicSplit(trackedPrompts.map((p) => p.category), { total: u.used })
  const topics = new Set(trackedPrompts.map((p) => p.category)).size
  const months = monthsOf(b, u)
  const delta = monthDelta(b.usageHistory ?? [], 'prompts', u.used)
  const left = Math.max(0, u.limit - u.used)
  return (
    <section aria-labelledby="bill-inuse" className={`${card} !p-0`}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="p-5 md:p-8">
          <h2 id="bill-inuse" className={title}>Your plan in use</h2>
          <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums">{u.used} prompts across {topics} topics · counted across all your brands</p>
          <p className={`${label} mt-7`}>Prompts tracked</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <RollNumber value={on ? u.used : 0} duration={900} className="text-[56px] leading-[56px] font-bold tracking-[-0.04em] text-stone-900 md:text-display" />
            {delta !== 0 && <Chip>{delta > 0 ? '↗' : '↘'} {Math.abs(delta)}</Chip>}
          </div>
          <p className="mt-2 text-[14px] leading-5 text-stone-600 tabular-nums">of <B>{u.limit}</B> in your {b.plan.name} plan · {left === 0 ? 'none left' : <><B>{left}</B> left</>}</p>
          <div className="mt-7"><SegBar split={split} on={on} delay={after(2)} /></div>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-5 sm:gap-x-0" aria-label="Prompts by topic">
            {split.map((t, i) => <SplitCol key={t.label} t={t} i={i} />)}
          </ul>
        </div>
        <div className="flex flex-col border-t border-line p-5 md:p-8 lg:border-l lg:border-t-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className={title}>Last 6 months</h3>
            <p className="flex items-center gap-4 text-[12px] leading-4 text-stone-500">
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm bg-[var(--bill-bar)]" />Prompts tracked</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className="w-3 border-t border-dashed border-[var(--bill-limit)]" />Plan limit</span>
            </p>
          </div>
          <div className="mt-auto pt-8"><UsageChart months={months} delay={after(2)} /></div>
        </div>
      </div>
      {nudge && <div className="border-t border-line px-5 py-4 md:px-8">{nudge}</div>}
    </section>
  )
}

// ---------------------------------------------------------------- the invoice table (Walbox's table style)
// Status: a dot and the word. Paid graphite, Overdue red (an error), Void and Refunded a hollow dot. Never green.
function StatusDot({ s }) {
  const dot = s === 'Overdue' ? 'bg-negative' : s === 'Paid' ? 'bg-[var(--data-c1)]' : 'border-[1.5px] border-stone-400'
  return <span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] leading-[18px] text-stone-700"><span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />{s}</span>
}
function DownloadBtn({ inv, onFail }) {
  const [busy, setBusy] = useState(false)
  const fail = new URLSearchParams(window.location.search).get('dl') === 'fail'
  // shown on the row's hover and keyboard focus, always on touch screens; stays while it works
  return (
    <button type="button" aria-label={`Download invoice ${inv.number} (PDF)`} disabled={busy}
      onClick={() => { setBusy(true); setTimeout(() => { setBusy(false); if (fail) onFail() }, 800) }}
      className={`grid size-8 shrink-0 place-items-center rounded-md text-stone-600 outline-none transition-[opacity,background-color] duration-150 hover:bg-tint hover:text-stone-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-focus group-hover/inv:opacity-100 group-focus-within/inv:opacity-100 touch:opacity-100 ${busy ? 'opacity-100' : 'opacity-50'}`}>
      {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Download size={16} aria-hidden />}
    </button>
  )
}
const COLS = 'md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,0.9fr)_56px]'
const head = 'flex h-10 items-center border-l border-line px-4 first:border-l-0 first:pl-0'
export function InvoiceTable({ b, off, limit = null, heading = 'Recent invoices' }) {
  const params = useParams()
  const [all, setAll] = useState(false)
  const [failed, setFailed] = useState(params.get('dl') === 'fail' ? b.invoices[1]?.number ?? b.invoices[0]?.number : null)
  const [paying, setPaying] = useState(false)
  const err = params.get('invoices') === 'error'
  const pay = () => { setPaying(true); setTimeout(() => navigate(`/plans/pay?kind=invoice&plan=${b.plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  const cap = limit ?? (all ? Infinity : 8)
  const rows = b.invoices.slice(0, cap)
  const more = limit != null ? b.invoices.length > limit : b.invoices.length > 8
  return (
    <section aria-labelledby="bill-inv" className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-baseline justify-between gap-3 px-5 pb-4 pt-5 md:px-6">
        <h2 id="bill-inv" className={title}>{heading}</h2>
        {!err && b.invoices.length > 0 && (limit != null
          ? <TextLink onClick={() => setParams({ view: 'invoices' })}>All {b.invoices.length} invoices</TextLink>
          : <span className="text-[13px] leading-[18px] text-stone-500 tabular-nums">{b.invoices.length} in all · PDF</span>)}
      </div>
      {err ? <InlineError className="px-5 pb-5 md:px-6" onRetry={() => setParams({ invoices: null })}>Invoices couldn’t be loaded.</InlineError>
        : !b.invoices.length ? (
          <div className="mx-5 mb-5 rounded-xl border border-dashed border-[var(--color-line-strong)] px-5 py-8 md:mx-6">
            <p className="text-[15px] leading-[22px] font-semibold text-stone-900">No invoices yet</p>
            {b.status !== 'ended' && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">Your first invoice shows here after your first payment.</p>}
          </div>
        ) : (
          <div role="table" aria-label={heading}>
            <div role="row" className={`hidden border-y border-line bg-[var(--bill-head)] px-6 text-[13px] leading-[18px] text-stone-500 md:grid ${COLS}`}>
              <span role="columnheader" className={head}>Month</span>
              <span role="columnheader" className={head}>Period</span>
              <span role="columnheader" className={head}>Invoice</span>
              <span role="columnheader" className={`${head} justify-end pr-4`}>Amount</span>
              <span role="columnheader" className={head}>Status</span>
              <span role="columnheader" className={head}><span className="sr-only">Download</span></span>
            </div>
            <div className="max-md:border-t max-md:border-line">
              {rows.map((inv) => (
                <div key={inv.number} role="row" className={`group/inv border-b border-[var(--div)] px-5 transition-colors duration-150 last:border-b-0 hover:bg-[var(--color-nav-hover)] md:px-6`}>
                  <div className={`grid grid-cols-[minmax(0,1fr)_auto_40px] items-center gap-x-3 py-3 md:h-[52px] md:gap-x-0 md:py-0 ${COLS}`}>
                    <span role="cell" className="min-w-0 md:pr-4">
                      <span className="block text-[14px] leading-5 font-medium text-stone-900">{monthName(inv.date)} {inv.date.slice(0, 4)}</span>
                      <span className="block text-[12px] leading-4 text-stone-500 tabular-nums md:hidden">{period(inv.from, inv.to)}</span>
                    </span>
                    <span role="cell" className="hidden px-4 text-[13px] leading-[18px] text-stone-600 tabular-nums md:block">{period(inv.from, inv.to)}</span>
                    <span role="cell" className="hidden px-4 text-[13px] leading-[18px] text-stone-500 tabular-nums md:block">{inv.number}</span>
                    <span role="cell" className="flex flex-col items-end gap-1 md:block md:px-4 md:text-right">
                      <span className={`text-[14px] leading-5 font-semibold text-stone-900 tabular-nums ${inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''}`}>{money(inv.amount)}</span>
                      <span className="md:hidden"><StatusDot s={inv.status} /></span>
                    </span>
                    <span role="cell" className="hidden px-4 md:block"><StatusDot s={inv.status} /></span>
                    <span role="cell" className="flex justify-end">
                      {inv.status === 'Overdue'
                        ? <Btn look="line" size="sm" off={off} disabled={b.seller === 'paused'} busy={paying} busyLabel="…" onClick={pay}>Pay</Btn>
                        : <DownloadBtn inv={inv} onFail={() => setFailed(inv.number)} />}
                    </span>
                  </div>
                  {failed === inv.number && <InlineError className="pb-3" onRetry={() => setFailed(null)}>Couldn’t download the invoice.</InlineError>}
                </div>
              ))}
            </div>
            {limit == null && more && <div className="border-t border-line px-5 py-3 md:px-6"><TextLink aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${b.invoices.length}`}</TextLink></div>}
          </div>
        )}
    </section>
  )
}

// ---------------------------------------------------------------- the Usage tab's detail
// Every topic with its prompts, biggest first: a share bar each (ink on the graphite track)
export function TopicList({ u, on }) {
  const list = topicCounts(trackedPrompts.map((p) => p.category), u.used)
  const max = Math.max(...list.map((t) => t.count), 1)
  return (
    <section aria-labelledby="bill-topics" className={`${card} h-full`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="bill-topics" className={title}>Prompts by topic</h2>
        <span className="text-[13px] leading-[18px] text-stone-500 tabular-nums">{list.length} topics</span>
      </div>
      <ol className="mt-4 flex flex-col">
        {list.map((t, i) => (
          <li key={t.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3rem_2.5rem] items-center gap-3 border-b border-[var(--div)] py-2.5 last:border-b-0">
            <span className="truncate text-[14px] leading-5 text-stone-900">{t.label}</span>
            <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-[var(--bill-track)]">
              <span className="bill-fill block h-full rounded-full bg-ink" style={{ width: `${(t.count / max) * 100}%`, transform: `scaleX(${on ? 1 : 0})`, '--d': `calc(${after(2)} + ${i * 40}ms)` }} />
            </span>
            <span className="text-right text-[14px] leading-5 font-semibold text-stone-900 tabular-nums">{t.count}</span>
            <span className="text-right text-[13px] leading-[18px] text-stone-500 tabular-nums">{t.pct}%</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

// month by month, newest first: the plan, prompts against its limit (a small bar), competitors, logins
export function MonthTable({ b, u }) {
  const months = [...monthsOf(b, u)].reverse()
  const name = (id) => PLANS.find((p) => p.id === id)?.name ?? '—'
  return (
    <section aria-labelledby="bill-months" className="h-full overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="px-5 pb-4 pt-5 md:px-6"><h2 id="bill-months" className={title}>Month by month</h2></div>
      <div role="table" aria-labelledby="bill-months">
        <div role="row" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_6.5rem_4rem] border-y border-line bg-[var(--bill-head)] px-5 text-[13px] leading-[18px] text-stone-500 md:px-6">
          <span role="columnheader" className={head}>Month</span>
          <span role="columnheader" className={head}>Prompts</span>
          <span role="columnheader" className={`${head} justify-end pr-0 max-sm:hidden`}>Competitors</span>
          <span role="columnheader" className={`${head} justify-end pr-0 max-sm:hidden`}>Logins</span>
        </div>
        {months.map((m, i) => {
          const tone = ringTone(m.v / m.limit)
          return (
            <div key={m.month} role="row" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_6.5rem_4rem] items-center border-b border-[var(--div)] px-5 py-2.5 last:border-b-0 md:px-6">
              <span role="cell" className="min-w-0">
                <span className="block whitespace-nowrap text-[14px] leading-5 font-medium text-stone-900">{monthName(m.month).slice(0, 3)} {m.month.slice(0, 4)}{i === 0 && <span className="font-normal text-stone-500"> · now</span>}</span>
                <span className="block text-[12px] leading-4 text-stone-500">{name(m.plan)}</span>
              </span>
              <span role="cell" className="flex items-center gap-3 px-4">
                <span className="w-[4.5rem] shrink-0 text-[13px] leading-[18px] text-stone-600 tabular-nums"><B>{m.v}</B> / {m.limit}</span>
                <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bill-track)]"><span className={`block h-full rounded-full ${i === 0 ? TONE_BG[tone] : 'bg-[var(--data-c1)]'}`} style={{ width: `${Math.min(1, m.v / m.limit) * 100}%` }} /></span>
              </span>
              <span role="cell" className="text-right text-[14px] leading-5 text-stone-900 tabular-nums max-sm:hidden">{i === 0 ? b.usage?.competitors ?? m.competitors : m.competitors}</span>
              <span role="cell" className="text-right text-[14px] leading-5 text-stone-900 tabular-nums max-sm:hidden">{i === 0 ? b.usage?.logins ?? m.logins : m.logins}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// the loading state of the Overview: the strip, the hero's two halves, the table's rows; no words
export function OverviewLoading() {
  const S = Skeleton
  return (
    <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
        {[0, 1, 2].map((i) => <div key={i} className="flex min-h-[140px] flex-col gap-3 p-5 md:p-6"><S className="h-4 w-24" /><S className="h-9 w-32" /><S className="h-4 w-28" /></div>)}
      </div>
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-2">
        <div className="flex flex-col gap-3 p-5 md:p-8"><S className="h-5 w-36" /><S className="mt-6 h-16 w-40" /><S className="h-4 w-52" /><S className="mt-6 h-2.5 w-full" /><div className="mt-3 grid grid-cols-5 gap-4">{[0, 1, 2, 3, 4].map((i) => <S key={i} className="h-16" />)}</div></div>
        <div className="flex items-end gap-4 border-t border-line p-5 md:p-8 lg:border-l lg:border-t-0">{[40, 58, 64, 70, 82, 90].map((h, i) => <div key={i} aria-hidden className="h-[200px] flex-1"><div className="mt-auto animate-pulse rounded-t-md bg-tint motion-reduce:animate-none" style={{ height: `${h}%`, marginTop: `${100 - h}%` }} /></div>)}</div>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 md:p-6"><S className="h-5 w-32" />{[0, 1, 2, 3].map((i) => <S key={i} className="h-10" />)}</div>
    </div>
  )
}
