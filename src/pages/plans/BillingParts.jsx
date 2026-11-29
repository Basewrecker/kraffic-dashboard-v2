import { useEffect, useRef, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { platforms, trackedPrompts } from '../../data/mock'
import SiteLogo from '../../components/ui/SiteLogo'
import { PlatformIcon } from '../../components/dashboard/icons'
import { PLANS } from '../../plan/catalog.js'
import { ringTone } from '../../plan/plan.js'
import RollNumber from '../../plan/RollNumber'
import { addMonths, daysUntil, monthName, money, period, shortDate } from '../../billing/format.js'
import { BRAND_PROMPTS, priceOf } from '../../billing/state.js'
import { monthDelta, planSince, scaleTo, topicCounts, topicSplit } from '../../billing/usage.js'
import { B, Btn, InlineError, Pending, Skeleton, SubStatus, TextLink } from '../../billing/ui.jsx'

// The Billing tab's Walbox-round pieces (owner, 2026-11-28: "the Walbox Subscriptions screen, in our design system"):
// the KPI strip (one card in three; round 3: a picture per card), "Your plan in use" (the big number, brands, topic
// split, engines and the last 6 months against the plan's limit) and the invoice table. BillingTab.jsx lays them out per sub-tab.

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

// ---------------------------------------------------------------- the KPI strip's pictures (Billing round 3)
// Owner, 2026-11-29: "the lower half of each card is empty with flat lines". Each card now draws what its number means:
// Plan = the plan history as steps (the change date on the axis), Prompts = the last 6 months against each month's
// limit, Next payment = a ring of how far through the period we are. Every one reads the sample data, nothing invented.

// once: true the first time the element is on screen (IntersectionObserver), for a motion that waits for its section
export function useSeen(ref, { margin = '0px 0px -15% 0px' } = {}) {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return undefined
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [seen]) // eslint-disable-line react-hooks/exhaustive-deps
  return seen
}

const mon = (iso) => monthName(iso).slice(0, 3)
// Plan: one column per month (the 6 months of usage history, plus the scheduled plan's first month, dashed). The line
// sits at each month's price; a change is a riser at the start of its month with its date under it on the axis.
function PlanSteps({ b, delay }) {
  const hist = b.usageHistory ?? []
  if (!hist.length) return null
  const cols = hist.map((h) => ({ month: h.month, plan: h.plan, price: priceOf(h.plan) ?? 0 }))
  if (b.scheduled) cols.push({ month: `${b.scheduled.starts.slice(0, 7)}-01`, plan: b.scheduled.plan.id, price: priceOf(b.scheduled.plan.id) ?? 0, future: true, on: b.scheduled.starts })
  const n = cols.length
  const ps = cols.map((c) => c.price)
  const hi = Math.max(...ps), lo = Math.min(...ps)
  const y = (v) => (hi === lo ? 55 : 30 + (1 - (v - lo) / (hi - lo)) * 50) // % from the top: the higher price higher up
  const x = (i) => (i / n) * 100
  // where the plan changes: the change date is the plan event in the activity (or the scheduled start)
  const changes = cols.map((c, i) => (i && c.plan !== cols[i - 1].plan ? i : null)).filter((i) => i != null)
  const dateOf = (i) => cols[i].on ?? planSince(b.activity ?? [], PLANS.find((p) => p.id === cols[i].plan)?.name) ?? cols[i].month
  const real = cols.filter((c) => !c.future).length
  const path = (from, to) => { let d = `M${x(from)} ${y(cols[from].price)}`; for (let i = from; i < to; i++) { if (i > from) d += ` L${x(i)} ${y(cols[i].price)}`; d += ` L${x(i + 1)} ${y(cols[i].price)}` } return d }
  // the plan names over their stretch of line (the longest stretch of each plan, named once)
  const runs = []
  cols.forEach((c, i) => { const r = runs.at(-1); if (r && r.plan === c.plan && r.future === Boolean(c.future)) r.to = i + 1; else runs.push({ plan: c.plan, from: i, to: i + 1, future: Boolean(c.future), price: c.price }) })
  return (
    <div role="img" aria-label={cols.map((c) => `${mon(c.month)} ${PLANS.find((p) => p.id === c.plan)?.name}`).join(', ')}>
      <div className="relative h-14">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="spark-draw absolute inset-0 size-full overflow-visible" style={{ '--d': delay }}>
          <path d={path(0, real)} fill="none" stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {real < n && <path d={`M${x(real)} ${y(cols[real - 1].price)} L${x(real)} ${y(cols[real].price)} L100 ${y(cols[real].price)}`} fill="none" stroke="var(--bill-limit)" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {changes.map((i, k) => (
          <span key={i} aria-hidden className="b3-pop absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface"
            style={{ left: `${x(i)}%`, top: `${y(cols[i].price)}%`, '--d': `calc(${delay} + ${Math.round(700 * (i / n))}ms + ${k * 40}ms)` }} />
        ))}
        {runs.map((r) => (
          <span key={`${r.plan}-${r.from}`} aria-hidden className={`absolute -translate-y-full whitespace-nowrap pb-1 text-[11px] leading-4 ${r.future ? 'text-stone-500' : r.to === real ? 'font-semibold text-stone-900' : 'text-stone-500'} ${r.to === n ? 'right-0 text-right' : ''}`}
            style={{ ...(r.to === n ? {} : { left: `calc(${x(r.from)}% + 2px)` }), top: `${y(r.price)}%` }}>
            {PLANS.find((p) => p.id === r.plan)?.name}
          </span>
        ))}
      </div>
      <p aria-hidden className="mt-1.5 grid text-[11px] leading-4 text-stone-500 tabular-nums" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {cols.map((c, i) => <span key={c.month} className={changes.includes(i) ? 'font-semibold text-stone-900' : ''}>{changes.includes(i) ? shortDate(dateOf(i)) : mon(c.month)}</span>)}
      </p>
    </div>
  )
}

// Prompts: the last 6 months, each bar on its month's limit (the pale track is the limit: Visibility's 100, then 200)
function PromptBars({ months, delay }) {
  const top = Math.max(...months.map((m) => Math.max(m.v, m.limit))) * 1.22
  const n = months.length
  return (
    <div role="img" aria-label={months.map((m) => `${mon(m.month)} ${m.v} of ${m.limit}`).join(', ')}>
      <ol aria-hidden className="grid h-16 items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {months.map((m, i) => {
          const last = i === n - 1
          return (
            <li key={m.month} className="relative flex h-full flex-col items-center justify-end">
              <span className={`b3-fade mb-0.5 text-[10px] leading-3 tabular-nums ${last ? 'font-semibold text-stone-900' : 'text-stone-500'}`} style={{ '--d': `calc(${delay} + ${i * 40 + 300}ms)` }}>{m.v}</span>
              <span className="relative flex w-full max-w-[28px] items-end rounded-t-[4px] bg-[var(--bill-track)]" style={{ height: `${(m.limit / top) * 100}%` }}>
                <span className={`b3-rise block w-full rounded-t-[4px] ${last ? TONE_BG[ringTone(m.v / m.limit)] : 'bg-[var(--bill-bar)]'}`} style={{ height: `${Math.min(1, m.v / m.limit) * 100}%`, '--i': i, '--d': delay }} />
              </span>
            </li>
          )
        })}
      </ol>
      <p aria-hidden className="mt-1.5 grid gap-1.5 text-center text-[11px] leading-4 text-stone-500 tabular-nums" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {months.map((m, i) => <span key={m.month} className={i === n - 1 ? 'font-semibold text-stone-900' : ''}>{mon(m.month)}</span>)}
      </p>
    </div>
  )
}

// Next payment: how far through the stretch of days we are, as a ring (the arc is the days gone; the days left count
// up in its middle), the stretch's name and its two dates beside it
function PeriodRing({ from, to, on, delay, words }) {
  const total = Math.max(1, daysUntil(to, from))
  const left = Math.max(0, Math.min(total, daysUntil(to)))
  const day = Math.min(total, total - left + 1)
  const pct = Math.max(0.025, day / total)
  const R = 26, C = 2 * Math.PI * R
  return (
    <div className="flex items-center gap-4" role="img" aria-label={`${words}: day ${day} of ${total}, ${left} days left`}>
      <span className="relative grid size-[72px] shrink-0 place-items-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={R} fill="none" stroke="var(--bill-track)" strokeWidth="6" />
          <circle cx="32" cy="32" r={R} fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeDasharray={C}
            className="b3-ring" style={{ strokeDashoffset: on ? C * (1 - pct) : C, '--d': delay }} />
        </svg>
        <span aria-hidden className="relative flex flex-col items-center leading-none">
          <RollNumber value={on ? left : 0} duration={900} className="text-[20px] leading-6 font-bold tracking-[-0.02em] text-stone-900" />
          <span className="text-[10px] leading-3 text-stone-500">{left === 1 ? 'day' : 'days'}</span>
        </span>
      </span>
      <span aria-hidden className="min-w-0 text-[13px] leading-[18px] text-stone-600 tabular-nums">
        <span className="block text-stone-500">{words}</span>
        <span className="block">Day <B>{day}</B> of {total}</span>
        <span className="block text-[12px] leading-4 text-stone-500">{shortDate(from)} → {shortDate(to)}</span>
      </span>
    </div>
  )
}

// a small chip in a KPI's corner (Walbox's "+6.4%"): neutral, a tone dot when a usage threshold is passed
const Chip = ({ children, tone = null }) => (
  <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] leading-4 font-medium text-stone-700 tabular-nums">
    {tone && tone !== 'ok' && <span aria-hidden className={`size-1.5 rounded-full ${TONE_BG[tone]}`} />}
    {children}
  </span>
)

function Kpi({ name, chip, value, unit, sub, visual }) {
  return (
    <div className="flex min-h-[208px] flex-col px-5 pb-5 pt-4 md:px-6 md:pt-5">
      <div className="flex min-h-6 items-center justify-between gap-3"><p className={label}>{name}</p>{chip}</div>
      <p className="mt-2 flex items-baseline gap-1 whitespace-nowrap">
        <span className="text-[32px] leading-10 font-bold tracking-[-0.03em] text-stone-900 tabular-nums">{value}</span>
        {unit && <span className="text-[15px] leading-[22px] text-stone-500 tabular-nums">{unit}</span>}
      </p>
      <p className="mt-1 text-[13px] leading-[18px] text-stone-600 tabular-nums">{sub}</p>
      <div className="mt-auto pt-5">{visual}</div>
    </div>
  )
}

// The KPI strip: Plan · Prompts used · Next payment, one card split in three (stacked on phones). Every number is the
// sample data's: "since Aug 27" is the upgrade in the activity, "+13 this month" is Nov against Oct, "in 30 days" is
// Nov 27 → Dec 27. The numbers count up once the strip is in.
export function KpiStrip({ b, c, u, on }) {
  const months = monthsOf(b, u)
  const delta = monthDelta(b.usageHistory ?? [], 'prompts', u.used)
  const since = planSince(b.activity ?? [], b.plan.name)
  const tone = ringTone(u.pct)
  const pct = Math.round(Math.min(1, u.used / u.limit) * 100)
  const cardWords = c.member ? 'Card on file' : c.state === 'ok' && !c.none && !c.paused && c.card ? `${c.card.brand} ·· ${c.card.last4}` : null
  const d = after(1)

  let next
  if (b.status === 'pastdue') {
    next = { name: 'Pay by', chip: <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] leading-4 font-medium text-stone-700"><span aria-hidden className="size-1.5 rounded-full bg-negative" />Overdue</span>,
      value: shortDate(b.graceEnd), sub: <Pending n="decision 11"><B>{money(b.due.amount)}</B> due · overdue since {shortDate(b.failedOn)}</Pending>,
      visual: <PeriodRing from={b.failedOn} to={b.graceEnd} on={on} delay={d} words="Time to pay" /> }
  } else if (b.status === 'cancelling') {
    next = { name: 'Next payment', value: 'None', sub: <>Your plan ends <B>{shortDate(b.paidThrough)}</B></>,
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
        value={<Pending n="decision 6"><RollNumber value={on ? b.price : 0} duration={900} format={money} /></Pending>} unit="/mo"
        sub={since ? <>{b.plan.name} since <B>{shortDate(since)}</B></> : b.plan.name}
        visual={<PlanSteps b={b} delay={d} />} />
      <Kpi name="Prompts used" chip={<Chip tone={tone}>{pct}%</Chip>}
        value={<RollNumber value={on ? u.used : 0} duration={900} />} unit={`/ ${u.limit}`}
        sub={delta === 0 ? 'No change this month' : <><B>{delta > 0 ? '+' : '−'}{Math.abs(delta)}</B> this month</>}
        visual={<PromptBars months={months} delay={d} />} />
      <Kpi {...next} />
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
// Round 3 motion: the bars rise one after another (40ms apart) and this month's lands last; then the limit line draws
// left to right and, as it reaches the upgrade, the riser grows up in ink and its date pops in.
function UsageChart({ months, delay, activity = [] }) {
  const top = Math.max(...months.map((m) => Math.max(m.v, m.limit))) * 1.16
  const n = months.length
  const yOf = (v) => 100 - (v / top) * 100
  let d = ''
  months.forEach((m, i) => { const x0 = (i / n) * 100, x1 = ((i + 1) / n) * 100; d += `${i ? ' L' : 'M'}${x0} ${yOf(m.limit)} L${x1} ${yOf(m.limit)}` })
  const now = months.at(-1)
  const lineAt = `calc(${delay} + ${n * 40 + 260}ms)`
  // the plan changes inside the 6 months (a limit that differs from the month before)
  const steps = months.map((m, i) => (i && m.limit !== months[i - 1].limit ? i : null)).filter((i) => i != null)
  return (
    <div>
      <div className="relative h-[200px] md:h-[216px]">
        {/* the baseline */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-line" />
        {/* the limit line sits behind the bars' values (each value has the card colour behind it, so the line breaks around it) */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="bill-limit-draw pointer-events-none absolute inset-0 size-full overflow-visible" style={{ '--d': lineAt }}>
          <path d={d} fill="none" stroke="var(--bill-limit)" strokeWidth="1.25" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="absolute inset-0 grid items-end gap-3 sm:gap-4" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label="Prompts tracked by month">
          {months.map((m, i) => {
            const last = i === n - 1
            const tone = ringTone(m.v / m.limit)
            const h = (m.v / top) * 100
            return (
              <li key={m.month} className="group/bar relative flex h-full flex-col items-center justify-end" aria-label={`${monthName(m.month)}: ${m.v} of ${m.limit} prompts`}>
                <span className={`b3-fade relative mb-1 rounded bg-surface px-1 text-[12px] leading-4 tabular-nums ${last ? 'font-semibold text-stone-900' : 'text-stone-500'}`} style={{ '--d': `calc(${delay} + ${i * 40 + (last ? 120 : 0) + 380}ms)` }}>{m.v}</span>
                <span className="flex w-full max-w-[44px] justify-center" style={{ height: `${h}%` }}>
                  <span className={`b3-rise block size-full rounded-t-md transition-colors duration-150 ${last ? `${TONE_BG[tone]} b3-last` : 'bg-[var(--bill-bar)] group-hover/bar:bg-[var(--bill-bar-hover)]'}`} style={{ '--i': i, '--d': delay }} />
                </span>
              </li>
            )
          })}
        </ol>
        {steps.map((i) => {
          const from = months[i - 1].limit, to = months[i].limit
          const since = planSince(activity, PLANS.find((p) => p.id === months[i].plan)?.name)
          const at = `calc(${lineAt} + ${Math.round(500 * (i / n))}ms)`
          return (
            <span key={i} aria-hidden className="contents">
              <span className="b3-riser absolute w-[2px] -translate-x-1/2 rounded-full bg-ink" style={{ left: `${(i / n) * 100}%`, top: `${yOf(Math.max(from, to))}%`, height: `${Math.abs(yOf(from) - yOf(to))}%`, '--d': at, transformOrigin: to > from ? 'bottom' : 'top' }} />
              <span className="b3-pop absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface" style={{ left: `${(i / n) * 100}%`, top: `${yOf(to)}%`, '--d': `calc(${at} + 260ms)` }} />
              <span className="b3-tag absolute -translate-y-full whitespace-nowrap rounded-md bg-ink px-1.5 py-0.5 text-[11px] leading-4 font-medium text-[var(--on-ink)] tabular-nums" style={{ left: `calc(${(i / n) * 100}% + 6px)`, top: `calc(${yOf(to)}% - 6px)`, '--d': `calc(${at} + 300ms)` }}>
                {to > from ? '↑' : '↓'} {to}{since ? ` from ${shortDate(since)}` : ''}
              </span>
            </span>
          )
        })}
        <span aria-hidden className="b3-fade absolute right-0 -translate-y-full pb-1 text-[11px] leading-4 text-stone-500 tabular-nums" style={{ top: `${yOf(now.limit)}%`, '--d': `calc(${lineAt} + 700ms)` }}>Limit {now.limit}</span>
      </div>
      <p aria-hidden className="mt-2 grid gap-3 text-center text-[12px] leading-4 text-stone-500 sm:gap-4" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {months.map((m, i) => <span key={m.month} className={i === n - 1 ? 'font-medium text-stone-900' : ''}>{monthName(m.month).slice(0, 3)}</span>)}
      </p>
    </div>
  )
}

// "counted across all your brands", made visible: each brand's logo, its prompts this month and its share of the total
// (SAMPLE counts, billing/state.js BRAND_PROMPTS; a preview total scales them so they still add up)
function BrandRow({ total, on, delay }) {
  const counts = scaleTo(BRAND_PROMPTS.map((x) => x.prompts), total)
  return (
    <div>
      <p className={label}>Counted across your {BRAND_PROMPTS.length} brands</p>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Prompts by brand">
        {BRAND_PROMPTS.map((br, i) => (
          <li key={br.domain} className="slide-in flex items-center gap-3 rounded-xl border border-line px-3 py-2.5" style={{ '--i': i + 4 }}>
            <SiteLogo domain={br.domain} name={br.name} className={`size-8 rounded-lg ${br.domain === 'dermasuri.com' ? 'logo-dark-tile' : ''}`} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[14px] leading-5 font-medium text-stone-900">{br.name}</span>
                <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums"><B className="text-[15px]">{counts[i]}</B> prompts</span>
              </span>
              <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[var(--bill-track)]">
                <span className="bill-fill block h-full rounded-full bg-ink" style={{ width: `${total ? (counts[i] / total) * 100 : 0}%`, transform: `scaleX(${on ? 1 : 0})`, '--d': `calc(${delay} + ${i * 80}ms)` }} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// the plan's engines, each with how many of the tracked prompts its answers name you in (the dashboard's latest sync:
// data/mock.js platforms[].visible). An engine with no reading yet shows "—".
function EngineRow({ plan, total, on, delay }) {
  const list = (plan.engines ?? []).filter((e) => e.engine)
  if (!list.length) return null
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className={label}>Answers that name you, by engine</p>
        <p className="text-[12px] leading-4 text-stone-500 tabular-nums">of your {total} prompts · {list.length} engines in {plan.name}</p>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Prompts named in, by engine">
        {list.map((e, i) => {
          const v = platforms.find((p) => p.id === e.engine)?.visible
          const n = v == null ? null : Math.min(v, total)
          return (
            <li key={e.engine} className="slide-in flex min-w-0 flex-col rounded-xl border border-line px-3 pb-3 pt-2.5" style={{ '--i': i + 6 }} aria-label={`${e.label}: ${n ?? 'no reading yet'}`}>
              <span className="flex items-center justify-between gap-2"><PlatformIcon id={e.engine} size={18} /><RollNumber value={on && n != null ? n : 0} duration={900} format={(x) => (n == null ? '—' : x)} className="text-[18px] leading-6 font-bold tracking-[-0.02em] text-stone-900" /></span>
              <span className="mt-1 truncate text-[12px] leading-4 text-stone-600">{e.label}</span>
              <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-[var(--bill-track)]">
                <span className="bill-fill block h-full rounded-full bg-ink" style={{ width: `${n && total ? (n / total) * 100 : 0}%`, transform: `scaleX(${on ? 1 : 0})`, '--d': `calc(${delay} + ${i * 60}ms)` }} />
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// timeline: the short activity list under the chart (BillingTab's RecentActivity, which knows the event words)
export function UsageHero({ b, u, on, nudge = null, timeline = null }) {
  const split = topicSplit(trackedPrompts.map((p) => p.category), { total: u.used })
  const topics = new Set(trackedPrompts.map((p) => p.category)).size
  const months = monthsOf(b, u)
  const delta = monthDelta(b.usageHistory ?? [], 'prompts', u.used)
  const left = Math.max(0, u.limit - u.used)
  return (
    <section aria-labelledby="bill-inuse" className={`${card} !p-0`}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-7 p-5 md:p-8">
          <div>
            <h2 id="bill-inuse" className={title}>Your plan in use</h2>
            <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums">{u.used} prompts across {BRAND_PROMPTS.length} brands and {topics} topics</p>
            <p className={`${label} mt-6`}>Prompts tracked</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <RollNumber value={on ? u.used : 0} duration={900} className="text-[56px] leading-[56px] font-bold tracking-[-0.04em] text-stone-900 md:text-display" />
              {delta !== 0 && <Chip>{delta > 0 ? '↗' : '↘'} {Math.abs(delta)} this month</Chip>}
            </div>
            <p className="mt-2 text-[14px] leading-5 text-stone-600 tabular-nums">of <B>{u.limit}</B> in your {b.plan.name} plan · {left === 0 ? 'none left' : <><B>{left}</B> left</>}</p>
          </div>
          <BrandRow total={u.used} on={on} delay={after(2)} />
          <div>
            <p className={label}>By topic</p>
            <div className="mt-3"><SegBar split={split} on={on} delay={after(2)} /></div>
            <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-5 sm:gap-x-0" aria-label="Prompts by topic">
              {split.map((t, i) => <SplitCol key={t.label} t={t} i={i} />)}
            </ul>
          </div>
          <EngineRow plan={b.plan} total={u.used} on={on} delay={after(3)} />
        </div>
        <div className="flex flex-col border-t border-line p-5 md:p-8 lg:border-l lg:border-t-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className={title}>Last 6 months</h3>
            <p className="flex items-center gap-4 text-[12px] leading-4 text-stone-500">
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm bg-[var(--bill-bar)]" />Prompts tracked</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className="w-3 border-t border-dashed border-[var(--bill-limit)]" />Plan limit</span>
            </p>
          </div>
          <div className="pt-8"><UsageChart months={months} delay={after(2)} activity={b.activity ?? []} /></div>
          {timeline && <div className="mt-8 flex flex-1 flex-col border-t border-[var(--div)] pt-6">{timeline}</div>}
        </div>
      </div>
      {nudge && <div className="border-t border-line px-5 py-5 md:px-8">{nudge}</div>}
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
        {[0, 1, 2].map((i) => <div key={i} className="flex min-h-[208px] flex-col gap-3 p-5 md:p-6"><S className="h-4 w-24" /><S className="h-9 w-32" /><S className="h-4 w-28" /><S className="mt-auto h-14 w-full" /></div>)}
      </div>
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-2">
        <div className="flex flex-col gap-3 p-5 md:p-8"><S className="h-5 w-36" /><S className="mt-6 h-16 w-40" /><S className="h-4 w-52" /><S className="mt-6 h-2.5 w-full" /><div className="mt-3 grid grid-cols-5 gap-4">{[0, 1, 2, 3, 4].map((i) => <S key={i} className="h-16" />)}</div></div>
        <div className="flex items-end gap-4 border-t border-line p-5 md:p-8 lg:border-l lg:border-t-0">{[40, 58, 64, 70, 82, 90].map((h, i) => <div key={i} aria-hidden className="h-[200px] flex-1"><div className="mt-auto animate-pulse rounded-t-md bg-tint motion-reduce:animate-none" style={{ height: `${h}%`, marginTop: `${100 - h}%` }} /></div>)}</div>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 md:p-6"><S className="h-5 w-32" />{[0, 1, 2, 3].map((i) => <S key={i} className="h-10" />)}</div>
    </div>
  )
}
