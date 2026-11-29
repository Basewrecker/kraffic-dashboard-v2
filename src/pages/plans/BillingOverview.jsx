import { useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import Segmented from '../../components/dashboard/Segmented'
import ChartHoverCard from '../../components/ui/ChartHoverCard'
import { navigate } from '../../router'
import { openDrawer, setParams } from '../../components/audit/parts'
import { BrandMark } from '../../billing/CardArt'
import { daysUntil, fullDate, money, monthName, shortDate } from '../../billing/format.js'
import { priceOf } from '../../billing/state.js'
import { invoicesByMonth, limitTone, planSince } from '../../billing/usage.js'
import { B, SubStatus, TextLink } from '../../billing/ui.jsx'
import PlanCard from './checkout/PlanCard'
import { CARD, Count, EngineLogos, InvPill, Meter, MeterTip, PAD, T, TONE, TierMark, limitsOf, monthsOf, planName, useOn } from './BillingParts'

// The Billing page's Overview (Billing page rebuild, owner 2026-11-29: "Overview: no repeats, each number once").
//   Hero            the Done screen's plan card, smaller, on the left; on the right the next charge (the amount big,
//                   its date beside it), the card on file, the period as a bar (day 3 of 30) and one line about the
//                   last plan change, marked with the tier mark
//   Limits          one meter per limit: prompts, competitors, logins, brands, and the plan's engines as their logos.
//                   A meter is green under 75%, amber to 90%, red from 90% (limitTone). Each shows what is in use and
//                   what is left; the limit itself is in the dark tip (used / limit / left), so no number is printed twice
//   Last 6 months   one chart, Prompts or Spend: bars with the plan's step line over them; a month's dark card (hover
//                   or keyboard focus) has its plan, prompts / limit, and each invoice's amount and number
//   Latest invoice  one row, with the way to the Invoices tab
// Numbers on the page, once each: the next charge and its date, day 3 of 30, the period's first day and the days left,
// the upgrade's date, what is in use and left on each limit, the chart's three limit labels, the latest invoice's
// number and amount. The plan card prints its own limits (it is the Done screen's card, kept as it is).

// ---------------------------------------------------------------- the hero
const cardWords = (cd) => `${cd.brand} ·· ${cd.last4}`
function OnFile({ c }) {
  if (c.member) return <span>Card on file</span>
  if (c.paused) return <span>Card details aren’t available right now</span>
  if (c.state === 'loading') return <span aria-hidden className="inline-block h-4 w-28 animate-pulse rounded bg-tint align-middle motion-reduce:animate-none" />
  if (c.state === 'error') return <span>Card details couldn’t be loaded</span>
  if (c.none || !c.card) return <span>No card on file</span>
  return (
    <>
      <span className="grid h-6 w-9 shrink-0 place-items-center rounded-md border border-line bg-surface [&>span]:!text-[11px]"><BrandMark brand={c.card.brand.toLowerCase()} light={false} /></span>
      <span className="text-stone-900 tabular-nums">{cardWords(c.card)}</span>
      {c.expiry === 'expired' && <span className="text-negative">Expired</span>}
      {c.expiry === 'expiring' && <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-[var(--ring-warn)]" />Expires this month</span>}
    </>
  )
}
// the period as a bar: ink (time, not a limit), the day count above it, the first day and the days left under it
function PeriodBar({ from, to, words, right = null, foot = null }) {
  const total = Math.max(1, daysUntil(to, from))
  const left = Math.min(total, daysUntil(to))
  const day = Math.min(total, total - left + 1)
  return (
    <div role="img" aria-label={`${words}: day ${day} of ${total}`} className="group/m">
      <p className={`mb-2 flex justify-between gap-3 ${T.label} tabular-nums`}><span>{words}</span>{right ?? <span>Day <B className="!font-semibold">{day}</B> of <B className="!font-semibold">{total}</B></span>}</p>
      <Meter pct={day / total} tone={null} delay="200ms" />
      <p className="mt-1.5 flex justify-between gap-3 text-[13px] leading-[18px] text-stone-500 tabular-nums">{foot ?? <><span>Started {shortDate(from)}</span><span>{left} {left === 1 ? 'day' : 'days'} left</span></>}</p>
    </div>
  )
}
export function Hero({ b, c }) {
  const since = planSince(b.activity ?? [], b.plan.name)
  let top, bar, line
  if (b.status === 'pastdue') {
    top = { label: 'Amount due', amount: b.due.amount, word: 'pay by', date: b.graceEnd }
    bar = <PeriodBar from={b.failedOn} to={b.graceEnd} words="Time to pay" right={<span><B className="!font-semibold">{b.daysLeft}</B> {b.daysLeft === 1 ? 'day' : 'days'} left</span>} foot={<><span>Declined {shortDate(b.failedOn)}</span><span>Your renewal date is set again once it’s paid</span></>} />
    line = <><span aria-hidden className="size-2 shrink-0 rounded-full bg-negative" /><span>Payment failed on your {b.plan.name} renewal</span></>
  } else if (b.status === 'cancelling') {
    top = { label: 'Next charge', none: true, word: 'your plan ends', date: b.paidThrough }
    bar = <PeriodBar from={b.periodStart} to={b.paidThrough} words="Last period" />
    line = <><TierMark planId={b.plan.id} /><span>Cancelled. You keep <B className="!font-semibold">{b.plan.name}</B> until then</span></>
  } else {
    top = { label: 'Next charge', amount: b.upcoming?.amount ?? b.price, word: 'on', date: b.renews, note: b.scheduled ? `for ${b.scheduled.plan.name}` : null }
    bar = <PeriodBar from={b.periodStart} to={b.renews} words="Billing period" />
    line = b.scheduled ? <><TierMark planId={b.scheduled.plan.id} /><span>Switching to <B className="!font-semibold">{b.scheduled.plan.name}</B> at the renewal</span></>
      : b.upgradedOn ? <><TierMark planId={b.plan.id} /><span>Upgraded to <B className="!font-semibold">{b.plan.name}</B> on <B className="!font-semibold">{shortDate(b.upgradedOn)}</B></span></>
        : <><TierMark planId={b.plan.id} /><span>On <B className="!font-semibold">{b.plan.name}</B>{since ? <> since <B className="!font-semibold">{shortDate(since)}</B></> : null}</span></>
  }
  return (
    <section aria-label="Your plan" className={`${CARD} ${PAD} grid grid-cols-1 items-center gap-6 md:grid-cols-[340px_minmax(0,1fr)] md:gap-8 xl:grid-cols-[380px_minmax(0,1fr)] xl:gap-10`}>
      {/* the Done screen's card, smaller; its long ink-screen shadow is swapped for the card's own top edge */}
      <div className="mx-auto w-full max-w-[380px]" style={{ '--done-card-shadow': 'inset 0 1px 0 rgb(255 255 255 / 0.14)' }}><PlanCard plan={b.plan} /></div>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <p className={T.label}>{top.label}</p>
          <SubStatus b={b} />
        </div>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          {top.none ? <span className={`${T.kpi} !text-stone-400`}>None</span> : <Count value={top.amount} format={money} className={T.kpi} />}
          <span className={T.unit}>{top.word} <span className={T.num} title={fullDate(top.date)}>{shortDate(top.date)}</span>{top.note ? ` ${top.note}` : ''}</span>
        </p>
        <p className={`mt-3 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 ${T.label}`}><OnFile c={c} /></p>
        <div className="mt-5">{bar}</div>
        <p className={`mt-4 flex items-center gap-2 border-t border-[var(--div)] pt-4 ${T.label}`}>{line}</p>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- the limits strip
function LimitCell({ m, i, last }) {
  const cls = 'group/m relative -m-2 block rounded-xl p-2 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:bg-tint focus-visible:ring-2 focus-visible:ring-focus'
  const body = (
    <>
      <span className={`block ${T.label}`}>{m.name}</span>
      <span className="mt-1 flex items-baseline gap-1.5 whitespace-nowrap">
        <Count value={m.used} className={T.num} />
        <span className={T.unit}>{m.engines ? 'on your plan' : m.left === 0 ? 'none left' : `${m.left} left`}</span>
      </span>
      {m.engines ? <EngineLogos engines={m.engines} className="mt-2 !gap-1" /> : <Meter pct={m.pct} tone={m.tone} delay={`${200 + i * 60}ms`} className="mt-3" />}
      <MeterTip m={m} align={last ? 'right' : 'left'} />
    </>
  )
  const label = m.engines ? `${m.name}: ${m.engines.map((e) => e.label).join(', ')}` : `${m.name}: ${m.used} of ${m.limit} used, ${m.left} left. Open ${m.where}.`
  return m.href
    ? <a href={m.href} onClick={(e) => { e.preventDefault(); navigate(m.href) }} aria-label={label} className={cls}>{body}</a>
    : <div tabIndex={0} aria-label={label} className={cls}>{body}</div>
}
export function LimitsStrip({ b, u }) {
  const rows = limitsOf(b, u)
  return (
    <section aria-labelledby="bill-limits" className={`${CARD} ${PAD}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="bill-limits" className={T.title}>Limits</h2>
        <p className={`flex items-center gap-3 ${T.label}`}><span className="max-sm:hidden">Prompts count across all your brands</span><TextLink onClick={() => setParams({ view: 'usage' })}>See usage</TextLink></p>
      </div>
      <ul className={`mt-4 grid grid-cols-2 gap-x-6 gap-y-5 ${rows.length === 5 ? 'md:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)]' : 'md:grid-cols-4'}`}>
        {rows.map((m, i) => <li key={m.key} className={`min-w-0 ${m.engines ? 'max-md:col-span-2' : ''}`}><LimitCell m={m} i={i} last={i === rows.length - 1} /></li>)}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------- the chart
// Prompts: one bar per month (history neutral, this month ink; colour is kept for today's meters) under the plan's
// limit, a step line with one label per plan at the start of its run ("Growth · 200"). Spend: what was paid that month
// (the Nov 29 proration stacked on the Nov 27 renewal, in grey) under the plan's price. A label sits above its own
// line and the bars sit under theirs, so labels never meet a bar or each other; the last run's label is set from the
// right edge. Hover or focus a month: the Trends hover card with its plan, prompts / limit and invoices.
const mon = (iso) => monthName(iso).slice(0, 3)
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
    return { ...m, invoices, paid: invoices.filter((i) => i.status === 'Paid' || i.status === 'Failed'), price: priceOf(m.plan) ?? 0 }
  })
  const n = months.length
  if (!n) return null
  const spend = mode === 'spend'
  const step = (m) => (spend ? m.price : m.limit)
  const total = (m) => (spend ? m.paid.reduce((s, i) => s + i.amount, 0) : m.v)
  const top = Math.max(...months.map((m) => Math.max(step(m), total(m))), 1) * 1.22
  const y = (v) => 100 - (v / top) * 100
  let d = ''
  months.forEach((m, i) => { const x0 = (i / n) * 100, x1 = ((i + 1) / n) * 100; d += `${i ? ' L' : 'M'}${x0} ${y(step(m))} L${x1} ${y(step(m))}` })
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
    { id: 'plan', name: 'Plan', value: 99, valueText: planName(h.plan), color: 'var(--hc-ink)' },
    { id: 'prompts', name: 'Prompts', value: 98, valueText: `${h.v} / ${h.limit}`, color: TONE[limitTone(h.v, h.limit)].css },
    ...(h.invoices.length ? h.invoices.map((inv, k) => ({ id: inv.number, name: `${inv.number}${inv.kind === 'proration' ? ' · Proration' : ''}`, value: 90 - k, valueText: `${money(inv.amount)}${inv.status === 'Paid' ? '' : ` · ${inv.status}`}`, color: inv.status === 'Failed' ? 'var(--hc-down)' : 'var(--hc-muted)' }))
      : [{ id: 'none', name: 'Invoice', value: null, color: 'var(--hc-muted)' }]),
  ] : []
  return (
    <section aria-labelledby="bill-six" className={`${CARD} ${PAD}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="bill-six" className={T.title}>Last 6 months</h2>
          <p className={T.titleSub}>{spend ? 'What you paid each month, under your plan’s monthly price' : 'Prompts tracked at the end of each month, under your plan’s limit'}</p>
        </div>
        <Segmented size="sm" label="Show" value={mode} onChange={(v) => { setMode(v); setHover(null) }} options={[{ value: 'prompts', label: 'Prompts' }, { value: 'spend', label: 'Spend' }]} />
      </div>
      <div ref={box} className="relative mt-6" data-chart={mode}>
        <div className="relative h-[232px]">
          <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-line" />
          <ol className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label={spend ? 'Paid by month' : 'Prompts tracked by month'}>
            {months.map((m, i) => {
              const hollow = spend && m.paid.some((p) => p.status !== 'Paid')
              const parts = spend ? m.paid : [{ number: 'v', amount: m.v }]
              return (
                <li key={m.month} tabIndex={0} data-bar={i} onMouseMove={(e) => at(i, e)} onMouseLeave={() => setHover(null)} onFocus={(e) => at(i, e)} onBlur={() => setHover(null)}
                  aria-label={`${monthName(m.month)}: ${planName(m.plan)}, ${m.v} of ${m.limit} prompts${m.invoices.map((inv) => `, ${inv.number} ${money(inv.amount)} ${inv.status.toLowerCase()}`).join('')}`}
                  className="group/bar relative flex h-full cursor-default items-end justify-center outline-none">
                  <span aria-hidden className="absolute inset-x-1 inset-y-0 rounded-lg bg-tint opacity-0 transition-opacity duration-150 group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100 group-focus-visible/bar:ring-2 group-focus-visible/bar:ring-focus" />
                  <span aria-hidden className="bill-rise relative flex w-[52%] max-w-[72px] flex-col-reverse gap-[2px]" style={{ height: `${(total(m) / top) * 100}%`, transform: `scaleY(${on ? 1 : 0})`, '--d': `${150 + i * 40}ms` }}>
                    {parts.map((p, k) => (
                      <span key={p.number} style={{ flexGrow: p.amount, flexBasis: 0 }}
                        className={`block w-full transition-colors duration-150 ${k === parts.length - 1 ? 'rounded-t-[5px]' : ''} ${hollow ? 'border border-b-0 border-dashed border-negative' : k > 0 ? 'bg-[var(--data-c1)]' : m.last ? 'bg-ink' : 'bg-[var(--bill-bar)] group-hover/bar:bg-[var(--bill-bar-hover)] group-focus-visible/bar:bg-[var(--bill-bar-hover)]'}`} />
                    ))}
                  </span>
                </li>
              )
            })}
          </ol>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
            <path d={d} fill="none" stroke="var(--bill-limit)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {runs.map((r, k) => {
            const end = k === runs.length - 1 && k > 0
            return (
              <span key={`${r.plan}-${r.from}`} aria-hidden data-step-label
                className={`pointer-events-none absolute flex -translate-y-full items-center gap-1.5 whitespace-nowrap pb-1.5 text-[13px] leading-[18px] tabular-nums ${end ? 'text-stone-900' : 'text-stone-600'}`}
                style={end ? { right: 0, top: `${y(r.value)}%` } : { left: `calc(${(r.from / n) * 100}% + 2px)`, top: `${y(r.value)}%`, maxWidth: `calc(${((r.to - r.from) / n) * 100}% - 6px)` }}>
                <TierMark planId={r.plan} />
                <span className="truncate"><span className="max-sm:hidden">{planName(r.plan)}</span>{!spend && <><span className="max-sm:hidden"> · </span><span className="font-semibold">{r.value}</span></>}</span>
              </span>
            )
          })}
        </div>
        <p aria-hidden className="mt-2 grid text-center text-[13px] leading-[18px] text-stone-500" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {months.map((m) => <span key={m.month} className={m.last ? 'font-medium text-stone-900' : ''}>{mon(m.month)}</span>)}
        </p>
        <ChartHoverCard show={Boolean(h)} x={lastAt.current.x} y={lastAt.current.y} bounds={{ width: box.current?.offsetWidth ?? 0, height: box.current?.offsetHeight ?? 0 }}
          title={h ? `${monthName(h.month)} ${h.month.slice(0, 4)}` : ''} rows={rows} activeId={spend ? h?.invoices[0]?.number : 'prompts'} />
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] leading-[18px] text-stone-500">
        <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-[var(--bill-bar)]" />{spend ? 'Paid' : 'Prompts tracked'}</span>
        <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-ink" />This month</span>
        {spend && months.some((m) => m.paid.length > 1) && <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-[var(--data-c1)]" />Proration</span>}
        <span className="flex items-center gap-1.5"><span aria-hidden className="w-4 border-t-[1.5px] border-[var(--bill-limit)]" />{spend ? 'Plan price' : 'Plan limit'}</span>
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- the latest invoice (one row)
export function LatestInvoice({ b }) {
  const inv = b.invoices?.[0]
  if (!inv) return null
  const what = inv.kind === 'proration' ? `Proration for the ${planName(inv.plan)} upgrade` : `${planName(inv.plan)}, one month`
  return (
    <section aria-label="Latest invoice" className={`${CARD} group/li2 relative flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors duration-150 hover:bg-tint max-md:px-4`}>
      <span className={T.label}>Latest invoice</span>
      {/* the row's one button: its hit area is the whole row (the link to the Invoices tab sits above it) */}
      <button type="button" onClick={() => openDrawer('inv', inv.number)} aria-label={`Invoice ${inv.number}, ${money(inv.amount)}, ${inv.status.toLowerCase()}. Open`}
        className={`rounded text-left outline-none after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-focus ${T.name} tabular-nums`}>{inv.number}</button>
      <span className={`min-w-0 flex-1 basis-40 truncate max-sm:basis-full max-sm:whitespace-normal ${T.label}`}>{what}</span>
      <span className={`${T.cell} font-semibold`}>{money(inv.amount)}</span>
      <InvPill status={inv.status} />
      <button type="button" onClick={() => setParams({ view: 'invoices' })} className="group/li relative z-[1] inline-flex items-center gap-1 rounded text-[13px] leading-[18px] font-medium text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus">
        All invoices<ArrowRight size={13} aria-hidden className="transition-transform duration-150 group-hover/li:translate-x-0.5 motion-reduce:transition-none" />
      </button>
    </section>
  )
}
