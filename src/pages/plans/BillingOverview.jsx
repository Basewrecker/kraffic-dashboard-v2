import { useContext, useId, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import Segmented from '../../components/dashboard/Segmented'
import ChartHoverCard from '../../components/ui/ChartHoverCard'
import { openDrawer, setParams } from '../../components/audit/parts'
import { NetworkLogo } from '../../billing/CardArt'
import { daysUntil, fullDate, money, monthName, shortDate } from '../../billing/format.js'
import { priceOf } from '../../billing/state.js'
import { invoicesByMonth, planSince } from '../../billing/usage.js'
import { B, TextLink } from '../../billing/ui.jsx'
import PlanCard from './checkout/PlanCard'
import { DownloadBtn } from './BillingInvoices'
import { Count, EngineLogos, HERO, IntroCtx, InvPill, Meter, MeterTip, PlanChip, T, TierMark, limitsOf, monthsOf, planName, tierColor, tierOn, tierPast, tierSoft, useOn } from './BillingParts'

// The Billing page's Overview. Round 7 (owner, 2026-11-30):
//   Hero            the tab's one strong surface. Left: the Done screen's plan card, richer (brushed finish, the
//                   waveform visible with one bar per AI engine, the tier mark in the tier's colour, the engine marks
//                   in full colour on hover), the status beside the plan's name. Right: "Next charge", the amount big,
//                   the date beside it on the same baseline, the card on file, the period as a bar in the tier's
//                   colour (day 3 of 30) and the last plan change with the tier mark
//   Usage           prompts as the main item (152 big, "/ 300" muted, a meter, "148 left"), then competitors, logins
//                   and brands as compact items with thin meters, and the engines as a logo row. Meters follow the
//                   limit rule (ink / amber / red; the "left" count is red only at 90% and over). Hover: used /
//                   limit / left. Click: the Usage tab with that row open. "Need more? Change plan" lives in the
//                   near-limit banner (BillingTab StateNotice), not under the meter
//   Last 6 months   one chart, Prompts or Spend: a column per month (the plan's limit as a soft track, what was used as
//                   the bar, both in that month's tier colour: past months muted, this month full), a value on each
//                   bar, the plan step line in tier colours, three light gridlines; hover: a crosshair and the Trends
//                   hover card (plan, prompts / limit, invoiced, invoice numbers). Spend: the month's invoices stacked,
//                   the proration hatched (an SVG pattern). The bars move between the two modes
//   Latest invoice  one row, "Download PDF" on hover, the way to the Invoices tab
//   Cancel plan     a muted text link at the end (BillingTab)
// Every number once (owner, 2026-12-01): this month's bar has no value over it and the axis has no label at the current
// plan's limit (its gridline stays); the Usage item keeps 152 / 300. In Spend the same goes for this month's amount
// and the current price.

// ---------------------------------------------------------------- the hero
const cardWords = (cd) => <>{cd.brand} <span aria-hidden className="text-stone-400">••••</span><span className="sr-only">ending</span> {cd.last4}</>
function OnFile({ c }) {
  if (c.member) return <span>Card on file</span>
  if (c.paused) return <span>Card details aren’t available right now</span>
  if (c.state === 'loading') return <span aria-hidden className="inline-block h-4 w-28 animate-pulse rounded bg-tint align-middle motion-reduce:animate-none" />
  if (c.state === 'error') return <span>Card details couldn’t be loaded</span>
  if (c.none || !c.card) return <span>No card on file</span>
  return (
    <>
      <span className="grid h-6 w-10 shrink-0 place-items-center rounded-md border border-line bg-surface"><NetworkLogo brand={c.card.brand} h={10} /></span>
      <span className="text-stone-900 tabular-nums">{cardWords(c.card)}</span>
      {c.expiry === 'expired' && <span className="text-negative">Expired</span>}
      {c.expiry === 'expiring' && <span className="flex items-center gap-1.5 text-stone-700"><span aria-hidden className="size-2 rounded-full bg-[var(--ring-warn)]" />Expires {shortDate(c.expEnd)}</span>}
    </>
  )
}
// the status beside the plan's name, on the card's ink (owner: "Move 'Active' next to the plan name")
export function CardBadge({ b }) {
  const base = 'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--done-faint)] px-2.5 text-[12px] leading-4 font-medium text-[var(--done-fg)]'
  if (b.status === 'pastdue') return <span className={base}><span aria-hidden className="size-2 rounded-full bg-[var(--hc-down)]" />Payment failed</span>
  if (b.status === 'cancelling') return <span className={base}>Cancelled</span>
  if (b.status === 'ended') return <span className={base}>Ended</span>
  if (b.status === 'active') return <span className={base}><span aria-hidden className="size-2 rounded-full bg-[var(--done-up)]" />Active</span>
  return null
}
// the period as a bar in the plan's tier colour (time, not a limit): the day count over it, its first day and the days
// left under it
function PeriodBar({ from, to, words, color, right = null, foot = null }) {
  const total = Math.max(1, daysUntil(to, from))
  const left = Math.min(total, daysUntil(to))
  const day = Math.min(total, total - left + 1)
  return (
    <div role="img" aria-label={`${words}: day ${day} of ${total}`} className="group/m">
      <p className={`mb-2 flex items-baseline justify-between gap-3 ${T.label} tabular-nums`}><span>{words}</span>{right ?? <span>Day <span className="font-semibold text-stone-900">{day}</span> of {total}</span>}</p>
      <Meter pct={day / total} color={color} delay="200ms" />
      <p className="mt-2 flex justify-between gap-3 text-[13px] leading-[18px] text-stone-500 tabular-nums">{foot ?? <><span>Started {shortDate(from)}</span><span>{left} {left === 1 ? 'day' : 'days'} left</span></>}</p>
    </div>
  )
}
export function Hero({ b, c }) {
  const intro = useContext(IntroCtx)
  const since = planSince(b.activity ?? [], b.plan.name)
  const tier = tierColor(b.plan.id)
  let top, bar, line
  if (b.status === 'pastdue') {
    top = { label: 'Amount due', amount: b.due.amount, word: 'by', date: b.graceEnd }
    bar = <PeriodBar from={b.failedOn} to={b.graceEnd} words="Time to pay" color="var(--ring-full)" right={<span><span className="font-semibold text-stone-900">{b.daysLeft}</span> {b.daysLeft === 1 ? 'day' : 'days'} left</span>} foot={<><span>Declined {shortDate(b.failedOn)}</span><span>Your renewal date is set again once it’s paid</span></>} />
    line = <><span aria-hidden className="size-2 shrink-0 rounded-full bg-negative" /><span>Payment failed on your {b.plan.name} renewal</span></>
  } else if (b.status === 'cancelling') {
    top = { label: 'Next charge', none: true, word: 'access until', date: b.paidThrough }
    bar = <PeriodBar from={b.periodStart} to={b.paidThrough} words="Last period" color={tier} />
    line = <><TierMark planId={b.plan.id} /><span>Cancelled. You keep <B className="!font-semibold">{b.plan.name}</B> until then</span></>
  } else {
    top = { label: 'Next charge', amount: b.upcoming?.amount ?? b.price, word: null, date: b.renews, note: b.scheduled ? `for ${b.scheduled.plan.name}` : b.processing ? `for ${b.processing.plan.name}` : null }
    bar = <PeriodBar from={b.periodStart} to={b.renews} words="Billing period" color={tier} />
    line = b.scheduled ? <><TierMark planId={b.scheduled.plan.id} /><span>Switching to <B className="!font-semibold">{b.scheduled.plan.name}</B> at the renewal</span></>
      : b.upgradedOn ? <><TierMark planId={b.plan.id} /><span>Upgraded to <B className="!font-semibold">{b.plan.name}</B> on <B className="!font-semibold">{shortDate(b.upgradedOn)}</B></span></>
        : <><TierMark planId={b.plan.id} /><span>On <B className="!font-semibold">{b.plan.name}</B>{since ? <> since <B className="!font-semibold">{shortDate(since)}</B></> : null}</span></>
  }
  return (
    <section aria-label="Your plan" className={`${HERO} grid grid-cols-1 items-center gap-6 p-5 md:grid-cols-[340px_minmax(0,1fr)] md:gap-10 md:p-6 xl:grid-cols-[380px_minmax(0,1fr)] xl:gap-12`}>
      {/* the Done screen's card, richer; its long ink-screen shadow is swapped for a short one that suits the page */}
      <div tabIndex={-1} className={`mx-auto w-full max-w-[380px] ${intro ? 'bill-settle' : ''}`} style={{ '--done-card-shadow': 'inset 0 1px 0 rgb(255 255 255 / 0.14), 0 14px 28px -18px rgb(0 0 0 / 0.55)' }}>
        <PlanCard plan={b.plan} rich badge={<CardBadge b={b} />} />
      </div>
      <div className="min-w-0">
        <p className={T.cap}>{top.label}</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1" data-next-charge>
          {top.none ? <span className={`${T.hero} !text-stone-400`}>None</span> : <Count value={top.amount} format={money} className={T.hero} />}
          <span className={`${T.num} !font-normal !text-stone-500`}>{top.word ? `${top.word} ` : ''}<span className="font-semibold text-stone-700" title={fullDate(top.date)}>{shortDate(top.date)}</span>{top.note ? ` ${top.note}` : ''}</span>
        </p>
        <p className={`mt-4 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 ${T.label}`}><OnFile c={c} /></p>
        <div className="mt-6">{bar}</div>
        <p className={`mt-5 flex items-center gap-2 border-t border-[var(--div)] pt-4 ${T.label} tabular-nums`}>{line}</p>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- the usage summary
const openRow = (key) => setParams({ tab: 'usage', view: null, row: key, msg: null })
function UsageItem({ m, i, main, last }) {
  const label = m.engines ? `${m.name}: ${m.engines.map((e) => e.label).join(', ')}. Open in Usage` : `${m.name}: ${m.used} of ${m.limit} used, ${m.left} left. Open in Usage`
  return (
    <div data-usage={m.key} className="group/m relative -mx-3 -my-2 h-full rounded-xl px-3 py-2 transition-colors duration-150 hover:bg-tint focus-within:bg-tint">
      <button type="button" onClick={() => openRow(m.key)} aria-label={label} className="absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus" />
      <span className={`block ${T.cap}`}>{m.name}</span>
      {m.engines ? (
        <>
          <span className="mt-1 flex h-11 items-end pb-[5px]"><EngineLogos engines={m.engines} size={18} gap="gap-1.5" /></span>
          <span className={`mt-3 block ${T.label} tabular-nums`}>All <span className="font-semibold text-stone-900">{m.used}</span> on your plan</span>
        </>
      ) : (
        <>
          <span className={`mt-1 flex h-11 items-end gap-1.5 whitespace-nowrap ${main ? '' : 'pb-[3px]'}`}>
            <Count value={m.used} className={main ? T.kpi : T.num} />
            <span className={main ? `${T.unit} pb-[5px]` : 'text-[13px] leading-[18px] text-stone-500 tabular-nums'}>/ {m.limit}</span>
          </span>
          <span className="mt-3 flex h-1.5 items-center"><Meter pct={m.pct} tone={m.tone} size={main ? 'md' : 'sm'} delay={`${200 + i * 60}ms`} className="w-full" /></span>
          {main && (
            <span className={`mt-2 flex items-center justify-between gap-3 ${T.label} tabular-nums`}>
              <span><span className={m.tone === 'full' ? 'font-semibold text-negative' : 'font-semibold text-stone-900'}>{m.left}</span> left</span>
            </span>
          )}
        </>
      )}
      <MeterTip m={m} align={last ? 'right' : 'left'} note="Click to open it in Usage" />
    </div>
  )
}
export function UsageSummary({ b, u }) {
  const rows = limitsOf(b, u)
  return (
    <section aria-labelledby="bill-usage-sum">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="bill-usage-sum" className={T.title}>Usage</h2>
        <TextLink onClick={() => setParams({ tab: 'usage', view: null, row: null, msg: null })} className="group/li inline-flex items-center gap-1">See usage<ArrowRight size={13} aria-hidden className="transition-transform duration-150 group-hover/li:translate-x-0.5 motion-reduce:transition-none" /></TextLink>
      </div>
      <ul className={`mt-4 grid grid-cols-2 gap-y-6 border-t border-line pt-5 ${rows.length === 5 ? 'md:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))_minmax(0,1.5fr)]' : 'md:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]'}`}>
        {rows.map((m, i) => (
          <li key={m.key} className={`min-w-0 px-5 max-md:px-3 md:border-l md:border-line md:first:border-l-0 md:first:pl-3 md:last:pr-3 ${i === 0 || m.engines ? 'max-md:col-span-2' : ''}`}>
            <UsageItem m={m} i={i} main={i === 0} last={i >= rows.length - 2} />
          </li>
        ))}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------- the chart
// three round gridline values that cover `max` (100 / 200 / 300 for a 300 limit; $2k / $4k / $6k for $6,000)
const NICE = [1, 1.5, 2, 2.5, 5, 7.5, 10]
export function ticksFor(max) {
  const raw = Math.max(1, max) / 3
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = (NICE.find((n) => n * pow >= raw - 1e-9) ?? 10) * pow
  return [step, step * 2, step * 3]
}
const kMoney = (n) => (n >= 1000 ? `$${+(n / 1000).toFixed(1)}k` : money(n))
const mon = (iso) => monthName(iso).slice(0, 3)
const PLOT_H = 208
// the proration's hatch: an SVG pattern (not a gradient), the tier's soft fill with the tier's own stripes
function Hatch({ color, soft }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg aria-hidden className="absolute inset-0 size-full" preserveAspectRatio="none">
      <defs>
        <pattern id={`hatch-${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" style={{ fill: soft }} /><rect width="2.5" height="6" style={{ fill: color }} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#hatch-${id})`} />
    </svg>
  )
}
export function HistoryChart({ b, u }) {
  const [mode, setMode] = useState('prompts')
  const [hover, setHover] = useState(null) // { i, x, y }
  const box = useRef(null)
  const lastAt = useRef({ x: 0, y: 0 }) // where the card was, so it fades out in place
  if (hover) lastAt.current = hover
  const on = useOn()
  const byMonth = invoicesByMonth(b.invoices ?? [])
  const months = monthsOf(b, u).map((m) => {
    const invoices = byMonth[m.month.slice(0, 7)] ?? []
    return { ...m, invoices, billed: invoices.filter((i) => ['Paid', 'Failed', 'Processing'].includes(i.status)), price: priceOf(m.plan) ?? 0 }
  })
  const n = months.length
  if (!n) return null
  const spend = mode === 'spend'
  const step = (m) => (spend ? m.price : m.limit)
  const total = (m) => (spend ? m.billed.reduce((s, i) => s + i.amount, 0) : m.v)
  const ticks = ticksFor(Math.max(...months.map(step), 1))
  const nowStep = step(months[n - 1])
  const top = Math.max(ticks[2], ...months.map((m) => Math.max(step(m), total(m)))) * 1.15
  const pct = (v) => (v / top) * 100
  const y = (v) => 100 - pct(v)
  const runs = []
  months.forEach((m, i) => { const r = runs.at(-1); if (r && r.plan === m.plan) r.to = i + 1; else runs.push({ plan: m.plan, from: i, to: i + 1, value: step(m) }) })
  const at = (i, e) => {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    if (e.type === 'focus') { const c = e.currentTarget.getBoundingClientRect(); setHover({ i, x: c.left + c.width / 2 - r.left, y: c.top + c.height * 0.35 - r.top }) }
    else setHover({ i, x: e.clientX - r.left, y: e.clientY - r.top })
  }
  const h = hover ? months[hover.i] : null
  const rows = h ? [
    { id: 'plan', name: 'Plan', value: 99, valueText: planName(h.plan), color: tierColor(h.plan) },
    { id: 'prompts', name: 'Prompts / limit', value: 98, valueText: `${h.v} / ${h.limit}`, color: tierColor(h.plan) },
    { id: 'invoiced', name: 'Invoiced', value: 97, valueText: h.invoices.length ? money(h.invoices.reduce((s, i) => s + i.amount, 0)) : '—', color: 'var(--hc-muted)' },
    ...h.invoices.map((inv, k) => ({ id: inv.number, name: `${inv.number}${inv.kind === 'proration' ? ', proration' : ''}`, value: 90 - k, valueText: h.invoices.length > 1 || inv.status !== 'Paid' ? `${money(inv.amount)}${inv.status === 'Paid' ? '' : `, ${inv.status.toLowerCase()}`}` : inv.status, color: inv.status === 'Failed' ? 'var(--hc-down)' : inv.status === 'Paid' ? 'var(--hc-up)' : 'var(--hc-muted)' })),
  ] : []
  const axis = 'sm:grid-cols-[2.5rem_minmax(0,1fr)]'
  return (
    <section aria-labelledby="bill-six">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="bill-six" className={T.title}>Last 6 months</h2>
          <p className={T.sub}>{spend ? 'What was invoiced each month, against your plan’s monthly price' : 'Prompts tracked at the end of each month, against your plan’s limit'}</p>
        </div>
        <Segmented size="sm" label="Show" value={mode} onChange={(v) => { setMode(v); setHover(null) }} options={[{ value: 'prompts', label: 'Prompts' }, { value: 'spend', label: 'Spend' }]} />
      </div>
      <div ref={box} className={`relative mt-5 grid grid-cols-1 ${axis}`} data-chart={mode}>
        {/* the axis: three values, each on its gridline */}
        <div aria-hidden className="relative max-sm:hidden" style={{ height: PLOT_H }}>
          {ticks.filter((t) => t !== nowStep).map((t) => <span key={t} data-tick className="absolute right-3 translate-y-1/2 text-[13px] leading-[18px] text-stone-500 tabular-nums" style={{ bottom: `${pct(t)}%` }}>{spend ? kMoney(t) : t}</span>)}
        </div>
        <div className="relative" style={{ height: PLOT_H }}>
          {ticks.map((t) => <span key={t} aria-hidden className="absolute inset-x-0 border-t border-[var(--bill-grid)]" style={{ bottom: `${pct(t)}%` }} />)}
          <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-line" />
          {/* the crosshair's level: this month's value across the plot */}
          {h && <span aria-hidden className="pointer-events-none absolute inset-x-0 z-[1] border-t border-dashed border-[var(--color-line-strong)]" style={{ bottom: `${pct(total(h))}%` }} />}
          <ol className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label={spend ? 'Invoiced by month' : 'Prompts tracked by month'}>
            {months.map((m, i) => {
              const first = spend ? m.billed[0] : null
              const rest = spend ? m.billed.slice(1) : []
              const extra = rest.reduce((s, x) => s + x.amount, 0)
              const failed = spend && m.billed.some((p) => p.status === 'Failed')
              const basePlan = first?.plan ?? m.plan
              const fill = (planId) => (m.last ? tierColor(planId) : tierPast(planId))
              const value = total(m)
              // the value sits over its bar; where the plan's line is too close above, it sits inside the bar's top
              const inside = ((step(m) - value) / top) * PLOT_H < 30 && (value / top) * PLOT_H > 26
              const hovered = hover?.i === i
              return (
                <li key={m.month} tabIndex={0} data-bar={i} onMouseMove={(e) => at(i, e)} onMouseLeave={() => setHover(null)} onFocus={(e) => at(i, e)} onBlur={() => setHover(null)}
                  aria-label={`${monthName(m.month)}${m.last ? ', so far' : ''}: ${planName(m.plan)}, ${m.v} of ${m.limit} prompts${m.invoices.map((inv) => `, ${inv.number} ${money(inv.amount)} ${inv.status.toLowerCase()}`).join('')}`}
                  className="group/bar relative flex h-full cursor-default items-end justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus">
                  {/* the crosshair's upright */}
                  <span aria-hidden className={`pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[var(--color-line-strong)] transition-opacity duration-150 ${hovered ? 'opacity-100' : 'opacity-0'}`} />
                  {/* the plan's limit (or price) that month: a soft track in the tier's colour */}
                  <span aria-hidden className="bill-grow absolute bottom-0 w-[56%] max-w-[88px] rounded-t-md" style={{ height: `${pct(step(m))}%`, background: tierSoft(m.plan, 10) }} />
                  <span aria-hidden className="bill-rise relative flex h-full w-[56%] max-w-[88px] items-end" style={{ transform: `scaleY(${on ? 1 : 0})`, '--d': `${150 + i * 40}ms` }}>
                    <span data-bar-fill className={`bill-grow flex w-full flex-col-reverse overflow-hidden rounded-t-md transition-[filter] group-hover/bar:brightness-95 group-focus-visible/bar:brightness-95 ${failed ? 'border border-b-0 border-dashed border-negative' : ''}`} style={{ height: `${pct(value)}%` }}>
                      <span className="bill-grow block min-h-0 w-full" style={{ flexGrow: spend ? first?.amount ?? 0 : m.v, flexBasis: 0, background: failed ? 'transparent' : fill(basePlan) }} />
                      <span data-hatch={extra > 0 ? '' : undefined} className="bill-grow relative block min-h-0 w-full" style={{ flexGrow: extra, flexBasis: 0 }}>{extra > 0 && <Hatch color={fill(rest[0].plan)} soft={tierSoft(rest[0].plan, 24)} />}</span>
                    </span>
                  </span>
                  {!m.last && <span aria-hidden data-bar-value className={`bill-grow pointer-events-none absolute left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap text-[13px] leading-[18px] font-semibold tabular-nums ${spend ? 'max-sm:hidden' : ''} ${inside ? (extra ? 'rounded bg-[var(--color-page)] px-1.5 text-stone-900' : m.last && !failed ? '' : 'text-stone-900') : m.last ? 'text-stone-900' : 'text-stone-600'} ${on ? 'opacity-100' : 'opacity-0'}`}
                    style={{ color: inside && !extra && m.last && !failed ? tierOn(basePlan) : undefined, bottom: inside ? `calc(${pct(value)}% - 22px)` : `calc(${pct(value)}% + 4px)`, transitionDelay: on ? '0ms' : `${500 + i * 40}ms` }}>
                    {spend ? (value ? money(value) : '—') : value}
                  </span>}
                  {/* the proration's own label, beside its hatched part (wide screens) */}
                  {spend && extra > 0 && <span aria-hidden className="pointer-events-none absolute right-[calc(50%+52px)] hidden -translate-y-1/2 whitespace-nowrap text-[13px] leading-[18px] text-stone-600 xl:block" style={{ bottom: `${pct((first?.amount ?? 0) + extra / 2)}%` }}>Proration</span>}
                </li>
              )
            })}
          </ol>
          {/* the plan step line: one run per plan in its tier colour; the riser takes the plan it leads to */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
            {runs.map((r, k) => {
              const prev = runs[k - 1]
              const x0 = (r.from / n) * 100, x1 = (r.to / n) * 100
              return <path key={`${r.plan}-${r.from}`} d={`M${x0} ${prev ? y(prev.value) : y(r.value)} L${x0} ${y(r.value)} L${x1} ${y(r.value)}`} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ stroke: tierColor(r.plan), transition: 'd 520ms var(--motion-ease-out)' }} />
            })}
          </svg>
          {runs.map((r) => (
            <span key={`${r.plan}-${r.from}`} aria-hidden data-step-label
              className="bill-grow pointer-events-none absolute flex items-center gap-1.5 whitespace-nowrap text-[13px] leading-[18px] font-medium text-stone-900"
              style={{ left: `calc(${(r.from / n) * 100}% + 8px)`, bottom: `calc(${pct(r.value)}% + 6px)`, maxWidth: `calc(${((r.to - r.from) / n) * 100}% - 12px)` }}>
              <TierMark planId={r.plan} />
              <span className="truncate max-sm:hidden">{planName(r.plan)}</span>
            </span>
          ))}
        </div>
        <span aria-hidden className="max-sm:hidden" />
        <p aria-hidden className="mt-2 grid text-center text-[13px] leading-[18px] text-stone-500" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {months.map((m) => <span key={m.month} className={m.last ? 'font-semibold text-stone-900' : ''}>{mon(m.month)}{m.last && <span className="font-normal text-stone-500 max-sm:hidden"> so far</span>}</span>)}
        </p>
        <ChartHoverCard show={Boolean(h)} x={lastAt.current.x} y={lastAt.current.y} bounds={{ width: box.current?.offsetWidth ?? 0, height: box.current?.offsetHeight ?? 0 }}
          title={h ? `${monthName(h.month)} ${h.month.slice(0, 4)}${h.last ? ', so far' : ''}` : ''} rows={rows} activeId={spend ? 'invoiced' : 'prompts'} />
      </div>
      {spend && months.some((m) => m.billed.length > 1) && (
        <p className="mt-3 flex items-center gap-2 text-[13px] leading-[18px] text-stone-600 sm:pl-10">
          <span aria-hidden className="relative block h-3 w-4 overflow-hidden rounded-[3px]"><Hatch color={tierColor(b.plan.id)} soft={tierSoft(b.plan.id, 24)} /></span>
          Proration: the part of the month charged at the upgrade
        </p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- the latest invoice (one row)
export function LatestInvoice({ b }) {
  const inv = b.invoices?.[0]
  if (!inv) return null
  const what = inv.kind === 'proration' ? 'Proration for the upgrade' : 'One month'
  return (
    <section aria-label="Latest invoice" data-latest className="group/inv relative flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line px-3 py-3.5 transition-colors duration-150 hover:bg-tint focus-within:bg-tint max-md:px-1">
      <span className={T.col}>Latest invoice</span>
      {/* the row's one button: its hit area is the whole row (the download button and the link sit above it) */}
      <button type="button" onClick={() => openDrawer('inv', inv.number)} aria-label={`Invoice ${inv.number}, ${money(inv.amount)}, ${inv.status.toLowerCase()}. Open`}
        className={`rounded text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus ${T.cell}`}>{inv.number}</button>
      <span className="flex min-w-0 flex-1 basis-40 items-center gap-2.5 max-sm:basis-full"><PlanChip planId={inv.plan} /><span className={`truncate ${T.label}`}>{what}</span></span>
      <span className="max-md:hidden"><DownloadBtn inv={inv} words /></span>
      <InvPill status={inv.status} />
      <span className={`${T.name} tabular-nums`}>{money(inv.amount)}</span>
      <button type="button" onClick={() => setParams({ tab: 'invoices', view: null, msg: null })} className="group/li relative z-[1] inline-flex items-center gap-1 rounded text-[13px] leading-[18px] font-medium text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus">
        All invoices<ArrowRight size={13} aria-hidden className="transition-transform duration-150 group-hover/li:translate-x-0.5 motion-reduce:transition-none" />
      </button>
    </section>
  )
}
