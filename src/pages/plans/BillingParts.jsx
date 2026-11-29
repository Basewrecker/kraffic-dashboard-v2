import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { trackedPrompts } from '../../data/mock'
import { PLANS } from '../../plan/catalog.js'
import { ringTone } from '../../plan/plan.js'
import RollNumber from '../../plan/RollNumber'
import { addMonths, daysUntil, monthName, money, period, shortDate } from '../../billing/format.js'
import { priceOf } from '../../billing/state.js'
import { monthDelta, planSince, topicCounts, topicSplit } from '../../billing/usage.js'
import { Btn, InlineError, Pending, Skeleton, SubStatus, TextLink } from '../../billing/ui.jsx'

// The Billing tab's Overview pieces. Billing trim, round 4 (owner, 2026-11-29: "trim to the KPI strip, Your plan in
// use, the 6-month chart and the invoice list … simple, like Semrush, Grok/X. Clean beats full."): the KPI strip (one
// card in three, each with one quiet picture), "Your plan in use" (the big number, the topic bar and its breakdown),
// the last 6 months against the plan's limit, and the invoice table. BillingTab.jsx lays them out per sub-tab.
// Type: labels and headings medium, values regular (one weight change). Motion: one short move each, after the
// card's entry; reduced motion shows the final state.

export const card = 'rounded-2xl border border-line bg-surface p-6 md:p-8'
export const title = 'text-[15px] leading-[22px] font-medium text-stone-900'
export const label = 'text-[13px] leading-[18px] font-medium text-stone-500'
// the delay a fill waits for: the block's place in the entry order (60ms apart, see .enter) plus its own rise
export const after = (i) => `${i * 60 + 260}ms`
// a value inside a sentence: ink, regular weight (labels carry the weight, values don't)
const V = ({ children }) => <span className="text-stone-900 tabular-nums">{children}</span>

const TONE_BG = { ok: 'bg-ink', warn: 'bg-[var(--ring-warn)]', full: 'bg-[var(--ring-full)]' }
const SEG = ['bg-[var(--bill-seg-1)]', 'bg-[var(--bill-seg-2)]', 'bg-[var(--bill-seg-3)]', 'bg-[var(--bill-seg-4)]', 'bg-[var(--bill-seg-5)]']
const limitOf = (planId) => PLANS.find((p) => p.id === planId)?.prompts ?? null
const mon = (iso) => monthName(iso).slice(0, 3)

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

// ---------------------------------------------------------------- the KPI strip's pictures
// Plan: one column per month (the 6 months of usage history, plus the scheduled plan's first month, dashed). The line
// sits at each month's price; a change is a riser at the start of its month with its date under it on the axis.
// Static (round 4): no draw, no pop.
function PlanSteps({ b }) {
  const hist = b.usageHistory ?? []
  if (!hist.length) return null
  const cols = hist.map((h) => ({ month: h.month, plan: h.plan, price: priceOf(h.plan) ?? 0 }))
  if (b.scheduled) cols.push({ month: `${b.scheduled.starts.slice(0, 7)}-01`, plan: b.scheduled.plan.id, price: priceOf(b.scheduled.plan.id) ?? 0, future: true, on: b.scheduled.starts })
  const n = cols.length
  const ps = cols.map((c) => c.price)
  const hi = Math.max(...ps), lo = Math.min(...ps)
  const y = (v) => (hi === lo ? 55 : 30 + (1 - (v - lo) / (hi - lo)) * 50) // % from the top: the higher price higher up
  const x = (i) => (i / n) * 100
  const changes = cols.map((c, i) => (i && c.plan !== cols[i - 1].plan ? i : null)).filter((i) => i != null)
  const dateOf = (i) => cols[i].on ?? planSince(b.activity ?? [], PLANS.find((p) => p.id === cols[i].plan)?.name) ?? cols[i].month
  const real = cols.filter((c) => !c.future).length
  const path = (from, to) => { let d = `M${x(from)} ${y(cols[from].price)}`; for (let i = from; i < to; i++) { if (i > from) d += ` L${x(i)} ${y(cols[i].price)}`; d += ` L${x(i + 1)} ${y(cols[i].price)}` } return d }
  const runs = []
  cols.forEach((c, i) => { const r = runs.at(-1); if (r && r.plan === c.plan && r.future === Boolean(c.future)) r.to = i + 1; else runs.push({ plan: c.plan, from: i, to: i + 1, future: Boolean(c.future), price: c.price }) })
  return (
    <div role="img" aria-label={cols.map((c) => `${mon(c.month)} ${PLANS.find((p) => p.id === c.plan)?.name}`).join(', ')}>
      <div className="relative h-12">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
          <path d={path(0, real)} fill="none" stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {real < n && <path d={`M${x(real)} ${y(cols[real - 1].price)} L${x(real)} ${y(cols[real].price)} L100 ${y(cols[real].price)}`} fill="none" stroke="var(--bill-limit)" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {changes.map((i) => (
          <span key={i} aria-hidden className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-ink bg-surface" style={{ left: `${x(i)}%`, top: `${y(cols[i].price)}%` }} />
        ))}
        {runs.map((r) => (
          <span key={`${r.plan}-${r.from}`} aria-hidden className={`absolute -translate-y-full whitespace-nowrap pb-1 text-[11px] leading-4 ${r.to === real && !r.future ? 'text-stone-900' : 'text-stone-500'} ${r.to === n ? 'right-0 text-right' : ''}`}
            style={{ ...(r.to === n ? {} : { left: `calc(${x(r.from)}% + 2px)` }), top: `${y(r.price)}%` }}>
            {PLANS.find((p) => p.id === r.plan)?.name}
          </span>
        ))}
      </div>
      <p aria-hidden className="mt-1.5 grid text-[11px] leading-4 text-stone-500 tabular-nums" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {cols.map((c, i) => <span key={c.month} className={changes.includes(i) ? 'text-stone-900' : ''}>{changes.includes(i) ? shortDate(dateOf(i)) : mon(c.month)}</span>)}
      </p>
    </div>
  )
}

// Prompts used: one thin meter (ink; amber from 80%, red when full), what's left and the limit under it. The month by
// month view is the chart below, so the strip doesn't repeat it.
function PromptMeter({ u, on, delay }) {
  const shown = Math.min(u.used, u.limit)
  const tone = ringTone(u.limit ? shown / u.limit : 0)
  const left = Math.max(0, u.limit - shown)
  return (
    <div role="img" aria-label={`${shown} of ${u.limit} prompts, ${left} left`}>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-[var(--bill-track)]">
        <div className={`bt-reveal h-full rounded-full ${TONE_BG[tone]}`} data-on={on ? '' : undefined} style={{ width: `${u.limit ? (shown / u.limit) * 100 : 0}%`, '--d': delay }} />
      </div>
      <p aria-hidden className="mt-2 flex justify-between text-[12px] leading-4 text-stone-500 tabular-nums">
        <span>{left === 0 ? 'None left' : `${left} left`}</span><span>Limit {u.limit}</span>
      </p>
    </div>
  )
}

// Next payment: how far through the stretch of days we are, as a ring (the arc is the days gone, the days left in its
// middle), the stretch's name and its two dates beside it
function PeriodRing({ from, to, on, delay, words }) {
  const total = Math.max(1, daysUntil(to, from))
  const left = Math.max(0, Math.min(total, daysUntil(to)))
  const day = Math.min(total, total - left + 1)
  const pct = Math.max(0.025, day / total)
  const R = 27, C = 2 * Math.PI * R
  return (
    <div className="flex items-center gap-4" role="img" aria-label={`${words}: day ${day} of ${total}, ${left} days left`}>
      <span className="relative grid size-16 shrink-0 place-items-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={R} fill="none" stroke="var(--bill-track)" strokeWidth="4" />
          <circle cx="32" cy="32" r={R} fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" strokeDasharray={C}
            className="bt-ring" style={{ strokeDashoffset: on ? C * (1 - pct) : C, '--d': delay }} />
        </svg>
        <span aria-hidden className="relative flex flex-col items-center leading-none">
          <span className="text-[17px] leading-5 text-stone-900 tabular-nums">{left}</span>
          <span className="text-[10px] leading-3 text-stone-500">{left === 1 ? 'day' : 'days'}</span>
        </span>
      </span>
      <span aria-hidden className="min-w-0 text-[13px] leading-[18px] text-stone-600 tabular-nums">
        <span className="block text-stone-500">{words}</span>
        <span className="block">Day <V>{day}</V> of {total}</span>
        <span className="block text-[12px] leading-4 text-stone-500">{shortDate(from)} → {shortDate(to)}</span>
      </span>
    </div>
  )
}

// a small chip in a KPI's corner: neutral, a tone dot when a usage threshold is passed
const Chip = ({ children, tone = null }) => (
  <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] leading-4 text-stone-700 tabular-nums">
    {tone && tone !== 'ok' && <span aria-hidden className={`size-1.5 rounded-full ${TONE_BG[tone]}`} />}
    {children}
  </span>
)

function Kpi({ name, chip, value, unit, sub, visual }) {
  return (
    <div className="flex min-h-[184px] flex-col p-6">
      <div className="flex min-h-6 items-center justify-between gap-3"><p className={label}>{name}</p>{chip}</div>
      <p className="mt-3 flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[32px] leading-10 font-normal tracking-[-0.02em] text-stone-900 tabular-nums">{value}</span>
        {unit && <span className="text-[14px] leading-5 text-stone-500 tabular-nums">{unit}</span>}
      </p>
      <p className="mt-1 text-[13px] leading-[18px] text-stone-500 tabular-nums">{sub}</p>
      <div className="mt-auto pt-6">{visual}</div>
    </div>
  )
}

// The KPI strip: Plan · Prompts used · Next payment, one card split in three (stacked on phones). Every number is the
// sample data's: "since Aug 27" is the upgrade in the activity, "+13 this month" is Nov against Oct, the ring is
// Nov 27 → Dec 27. The price and the prompts roll once (500ms) when the strip is in.
export function KpiStrip({ b, c, u, on }) {
  const delta = monthDelta(b.usageHistory ?? [], 'prompts', u.used)
  const since = planSince(b.activity ?? [], b.plan.name)
  const tone = ringTone(u.pct)
  const pct = Math.round(Math.min(1, u.used / u.limit) * 100)
  const cardWords = c.member ? 'Card on file' : c.state === 'ok' && !c.none && !c.paused && c.card ? `${c.card.brand} ·· ${c.card.last4}` : null
  const d = after(1)

  let next
  if (b.status === 'pastdue') {
    next = { name: 'Pay by', chip: <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] leading-4 text-stone-700"><span aria-hidden className="size-1.5 rounded-full bg-negative" />Overdue</span>,
      value: shortDate(b.graceEnd), sub: <Pending n="decision 11"><V>{money(b.due.amount)}</V> due · overdue since {shortDate(b.failedOn)}</Pending>,
      visual: <PeriodRing from={b.failedOn} to={b.graceEnd} on={on} delay={d} words="Time to pay" /> }
  } else if (b.status === 'cancelling') {
    next = { name: 'Next payment', value: 'None', sub: <>Your plan ends <V>{shortDate(b.paidThrough)}</V></>,
      visual: <PeriodRing from={addMonths(b.paidThrough, -1)} to={b.paidThrough} on={on} delay={d} words="Last period" /> }
  } else {
    const amount = b.scheduled ? priceOf(b.scheduled.plan.id) : b.price
    next = { name: 'Next payment', chip: <Chip>{b.scheduled ? <Pending n="decision 9">{money(amount)}</Pending> : money(amount)}</Chip>, value: shortDate(b.renews),
      sub: b.scheduled ? <>for {b.scheduled.plan.name} · no charge today</> : cardWords ? cardWords : c.state === 'loading' ? <span aria-hidden className="inline-block h-3.5 w-16 animate-pulse rounded bg-tint align-middle motion-reduce:animate-none" /> : 'Charged every month',
      visual: <PeriodRing from={addMonths(b.renews, -1)} to={b.renews} on={on} delay={d} words="This period" /> }
  }
  return (
    <section aria-label="Plan summary" className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
      <Kpi name="Plan" chip={<SubStatus b={b} />}
        value={<Pending n="decision 6"><RollNumber value={on ? b.price : 0} duration={500} format={money} /></Pending>} unit="/mo"
        sub={since ? <>{b.plan.name} since <V>{shortDate(since)}</V></> : b.plan.name}
        visual={<PlanSteps b={b} />} />
      <Kpi name="Prompts used" chip={<Chip tone={tone}>{pct}%</Chip>}
        value={<RollNumber value={on ? u.used : 0} duration={500} />} unit={`/ ${u.limit}`}
        sub={delta === 0 ? 'No change this month' : <><V>{delta > 0 ? '+' : '−'}{Math.abs(delta)}</V> this month</>}
        visual={<PromptMeter u={u} on={on} delay={d} />} />
      <Kpi {...next} />
    </section>
  )
}

// ---------------------------------------------------------------- Your plan in use
// the topic split: one bar in graphite steps (ink = the biggest topic, "Other" lightest), revealed left to right once
function SegBar({ split, on, delay }) {
  return (
    <div aria-hidden className="bt-reveal flex h-2 w-full gap-[3px] overflow-hidden rounded-full" data-on={on ? '' : undefined} style={{ '--d': delay }}>
      {split.map((t, i) => <span key={t.label} className={`h-full rounded-[2px] first:rounded-l-full last:rounded-r-full ${SEG[i]}`} style={{ flexGrow: t.count, flexBasis: 0 }} />)}
    </div>
  )
}
// one row of the breakdown: the topic's dot and name, its prompts, its share. "Other" names its topics in the dark tip
function TopicRow({ t, i }) {
  return (
    <li className="flex min-w-0 items-center gap-2.5 text-[13px] leading-5">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${SEG[i]} ${i === 4 ? 'ring-1 ring-inset ring-[var(--color-line-strong)]' : ''}`} />
      {t.other ? (
        <span tabIndex={0} className="group/oth relative min-w-0 flex-1 truncate rounded text-stone-700 outline-none focus-visible:ring-2 focus-visible:ring-focus">
          Other<span className="text-stone-500"> · {t.topics.length} topics</span>
          <span role="tooltip" className="tip-dark pointer-events-none absolute bottom-full left-0 z-30 mb-2 w-max opacity-0 transition-opacity duration-150 group-hover/oth:opacity-100 group-focus-visible/oth:opacity-100">{t.topics.join(', ')}</span>
        </span>
      ) : <span className="min-w-0 flex-1 truncate text-stone-700">{t.label}</span>}
      <span className="text-stone-900 tabular-nums">{t.count}</span>
      <span className="w-9 text-right text-stone-500 tabular-nums">{t.pct}%</span>
    </li>
  )
}

// The big number (prompts tracked this month), what's left in the plan, one muted line that they count across every
// brand, the topic bar and its breakdown. `nudge`: the one-line note when a limit is at 80% or more (BillingTab).
export function PlanInUse({ b, u, on, nudge = null }) {
  const split = topicSplit(trackedPrompts.map((p) => p.category), { total: u.used })
  const shown = Math.min(u.used, u.limit)
  const left = Math.max(0, u.limit - shown)
  return (
    <section aria-labelledby="bill-inuse" className={`${card} flex h-full flex-col`}>
      <h2 id="bill-inuse" className={title}>Your plan in use</h2>
      <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
        <RollNumber value={on ? shown : 0} duration={500} className="text-[64px] leading-[64px] font-normal tracking-[-0.04em] text-stone-900" />
        <span className="text-[15px] leading-[22px] text-stone-500 tabular-nums">of {u.limit} prompts</span>
      </p>
      <p className="mt-3 text-[14px] leading-5 text-stone-600 tabular-nums">{left === 0 ? 'None left' : <><V>{left}</V> left</>} in your {b.plan.name} plan this month</p>
      <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500">Counted across all your brands</p>
      <div className="mt-8">
        <p className={label}>By topic</p>
        <div className="mt-3"><SegBar split={split} on={on} delay={after(2)} /></div>
        <ul className="mt-5 grid grid-cols-1 gap-x-10 gap-y-2.5 sm:grid-cols-2" aria-label="Prompts by topic">
          {split.map((t, i) => <TopicRow key={t.label} t={t} i={i} />)}
        </ul>
      </div>
      {nudge && <div className="mt-auto pt-8"><div className="border-t border-[var(--div)] pt-4">{nudge}</div></div>}
    </section>
  )
}

// The last 6 months as bars (past months graphite, this month ink, amber or red by the usage thresholds) with the
// plan's limit as a dashed step line over them (Visibility's 100 until the Aug 27 upgrade, then 200) and the upgrade's
// tag. Round 4 motion: the bars grow together once (420ms); the line, values and tag are simply there.
function UsageChart({ months, delay, activity = [] }) {
  const top = Math.max(...months.map((m) => Math.max(m.v, m.limit))) * 1.16
  const n = months.length
  const yOf = (v) => 100 - (v / top) * 100
  let d = ''
  months.forEach((m, i) => { const x0 = (i / n) * 100, x1 = ((i + 1) / n) * 100; d += `${i ? ' L' : 'M'}${x0} ${yOf(m.limit)} L${x1} ${yOf(m.limit)}` })
  const now = months.at(-1)
  const steps = months.map((m, i) => (i && m.limit !== months[i - 1].limit ? i : null)).filter((i) => i != null)
  return (
    <div className="flex flex-1 flex-col">
      <div className="relative min-h-[220px] flex-1">
        <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-line" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <path d={d} fill="none" stroke="var(--bill-limit)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="absolute inset-0 grid items-end gap-3 sm:gap-5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label="Prompts tracked by month">
          {months.map((m, i) => {
            const last = i === n - 1
            const tone = ringTone(m.v / m.limit)
            return (
              <li key={m.month} className="group/bar relative flex h-full flex-col items-center justify-end" aria-label={`${monthName(m.month)}: ${m.v} of ${m.limit} prompts`}>
                <span className={`relative mb-1 rounded bg-surface px-1 text-[12px] leading-4 tabular-nums ${last ? 'text-stone-900' : 'text-stone-500'}`}>{m.v}</span>
                <span className="flex w-full max-w-[40px] justify-center" style={{ height: `${(m.v / top) * 100}%` }}>
                  <span className={`bt-grow block size-full rounded-t-[5px] transition-colors duration-150 ${last ? TONE_BG[tone] : 'bg-[var(--bill-bar)] group-hover/bar:bg-[var(--bill-bar-hover)]'}`} style={{ '--d': delay }} />
                </span>
              </li>
            )
          })}
        </ol>
        {steps.map((i) => {
          const from = months[i - 1].limit, to = months[i].limit
          const since = planSince(activity, PLANS.find((p) => p.id === months[i].plan)?.name)
          return (
            <span key={i} aria-hidden className="contents">
              <span className="absolute w-px -translate-x-1/2 bg-[var(--bill-limit)]" style={{ left: `${(i / n) * 100}%`, top: `${yOf(Math.max(from, to))}%`, height: `${Math.abs(yOf(from) - yOf(to))}%` }} />
              <span className="absolute -translate-y-full whitespace-nowrap pb-1 text-[11px] leading-4 text-stone-600 tabular-nums" style={{ left: `calc(${(i / n) * 100}% + 6px)`, top: `${yOf(to)}%` }}>
                {to > from ? '↑' : '↓'} {to}{since ? ` from ${shortDate(since)}` : ''}
              </span>
            </span>
          )
        })}
        {/* this month's value near the limit: the label steps one column left so the two never touch */}
        <span aria-hidden className="absolute -translate-y-full pb-1 text-[11px] leading-4 text-stone-500 tabular-nums" style={{ top: `${yOf(now.limit)}%`, right: now.limit - now.v < top * 0.12 ? `calc(${100 / n}% + 4px)` : 0 }}>Limit {now.limit}</span>
      </div>
      <p aria-hidden className="mt-2 grid gap-3 text-center text-[12px] leading-4 text-stone-500 sm:gap-5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {months.map((m, i) => <span key={m.month} className={i === n - 1 ? 'text-stone-900' : ''}>{mon(m.month)}</span>)}
      </p>
    </div>
  )
}

export function SixMonths({ b, u }) {
  return (
    <section aria-labelledby="bill-six" className={`${card} flex h-full flex-col`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="bill-six" className={title}>Last 6 months</h2>
        <p className="flex items-center gap-4 text-[12px] leading-4 text-stone-500">
          <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm bg-[var(--bill-bar)]" />Prompts tracked</span>
          <span className="flex items-center gap-1.5"><span aria-hidden className="w-3 border-t border-dashed border-[var(--bill-limit)]" />Plan limit</span>
        </p>
      </div>
      <div className="flex flex-1 flex-col pt-10"><UsageChart months={monthsOf(b, u)} delay={after(2)} activity={b.activity ?? []} /></div>
    </section>
  )
}

// ---------------------------------------------------------------- the invoice table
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
      <div className="flex items-baseline justify-between gap-3 px-6 pb-4 pt-6">
        <h2 id="bill-inv" className={title}>{heading}</h2>
        {!err && b.invoices.length > 0 && (limit != null
          ? <TextLink onClick={() => setParams({ view: 'invoices' })}>All {b.invoices.length} invoices</TextLink>
          : <span className="text-[13px] leading-[18px] text-stone-500 tabular-nums">{b.invoices.length} in all · PDF</span>)}
      </div>
      {err ? <InlineError className="px-6 pb-6" onRetry={() => setParams({ invoices: null })}>Invoices couldn’t be loaded.</InlineError>
        : !b.invoices.length ? (
          <div className="mx-6 mb-6 rounded-xl border border-dashed border-[var(--color-line-strong)] px-5 py-8">
            <p className="text-[15px] leading-[22px] font-medium text-stone-900">No invoices yet</p>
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
                <div key={inv.number} role="row" className="group/inv border-b border-[var(--div)] px-6 transition-colors duration-150 last:border-b-0 hover:bg-[var(--color-nav-hover)]">
                  <div className={`grid grid-cols-[minmax(0,1fr)_auto_40px] items-center gap-x-3 py-3 md:h-[52px] md:gap-x-0 md:py-0 ${COLS}`}>
                    <span role="cell" className="min-w-0 md:pr-4">
                      <span className="block text-[14px] leading-5 font-medium text-stone-900">{monthName(inv.date)} {inv.date.slice(0, 4)}</span>
                      <span className="block text-[12px] leading-4 text-stone-500 tabular-nums md:hidden">{period(inv.from, inv.to)}</span>
                    </span>
                    <span role="cell" className="hidden px-4 text-[13px] leading-[18px] text-stone-600 tabular-nums md:block">{period(inv.from, inv.to)}</span>
                    <span role="cell" className="hidden px-4 text-[13px] leading-[18px] text-stone-500 tabular-nums md:block">{inv.number}</span>
                    <span role="cell" className="flex flex-col items-end gap-1 md:block md:px-4 md:text-right">
                      <span className={`text-[14px] leading-5 text-stone-900 tabular-nums ${inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''}`}>{money(inv.amount)}</span>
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
            {limit == null && more && <div className="border-t border-line px-6 py-3"><TextLink aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${b.invoices.length}`}</TextLink></div>}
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
            <span className="text-right text-[14px] leading-5 text-stone-900 tabular-nums">{t.count}</span>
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
      <div className="px-6 pb-4 pt-6"><h2 id="bill-months" className={title}>Month by month</h2></div>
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
                <span className="w-[4.5rem] shrink-0 text-[13px] leading-[18px] text-stone-600 tabular-nums"><V>{m.v}</V> / {m.limit}</span>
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

// the loading state of the Overview, the same shapes as the page: the strip, the two cards of the row, the table's
// rows; no words
export function OverviewLoading() {
  const S = Skeleton
  return (
    <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-6 md:gap-8">
      <div className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
        {[0, 1, 2].map((i) => <div key={i} className="flex min-h-[184px] flex-col gap-3 p-6"><S className="h-4 w-24" /><S className="h-9 w-32" /><S className="h-4 w-28" /><S className="mt-auto h-12 w-full" /></div>)}
      </div>
      <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className={`${card} flex flex-col gap-3`}><S className="h-5 w-36" /><S className="mt-4 h-16 w-40" /><S className="h-4 w-52" /><S className="mt-6 h-2 w-full" /><div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">{[0, 1, 2, 3, 4].map((i) => <S key={i} className="h-5" />)}</div></div>
        <div className={`${card} flex items-end gap-5`}>{[40, 58, 64, 70, 82, 90].map((h, i) => <div key={i} aria-hidden className="flex h-[260px] flex-1 items-end"><div className="w-full animate-pulse rounded-t-md bg-tint motion-reduce:animate-none" style={{ height: `${h}%` }} /></div>)}</div>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-6"><S className="h-5 w-32" />{[0, 1, 2, 3].map((i) => <S key={i} className="h-10" />)}</div>
    </div>
  )
}
