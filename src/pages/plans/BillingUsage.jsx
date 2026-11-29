import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { trackedPrompts } from '../../data/mock'
import { PLANS } from '../../plan/catalog.js'
import { addMonths, daysUntil, money, monthName, shortDate } from '../../billing/format.js'
import { dueToday, priceOf } from '../../billing/state.js'
import { invoicesByMonth, limitTone, planSince, topicCounts, topicMonths } from '../../billing/usage.js'
import { B, Btn, InlineError } from '../../billing/ui.jsx'
import { head, rowCls } from '../insights/parts'
import { CARD, EngineLogos, Meter, MeterTip, T, TONE, TierMark, fullest, limitsOf, monthsOf, planName, useOn } from './BillingParts'

// The Billing page's Usage tab (Billing page rebuild, owner 2026-11-29):
//   Limits            one table in place of the three sparkline cards: the limit, its meter (green / amber / red by
//                     limitTone), used / limit, the change since the first month, and a dark tip (used / limit / left).
//                     A row opens the page where that count is managed. The engines row shows the plan's logos
//   Prompts by topic  every topic, biggest first; a row is a button that picks the topic, and the mini-chart beside
//                     the list shows that topic's prompts inside each month's total
//   Month by month    one aligned table: the plan each month (with the day it started), prompts against that month's
//                     limit, competitors, logins and what was invoiced. The header is Fact Check's (no cell borders)
// Tables are Fact Check's: insights/parts.jsx `head` (36px, tint, 13px medium) and `rowCls` (56px rows, tint on hover).
const mon = (iso) => monthName(iso).slice(0, 3)
const num = 'text-right max-md:hidden'

// the next plan up in the same group, with a price (never Enterprise's "Talk to us")
const nextUp = (plan) => { const g = PLANS.filter((p) => p.group === plan.group); const i = g.findIndex((p) => p.id === plan.id); return g.slice(i + 1).find((p) => priceOf(p.id) != null && !p.custom) ?? null }
// the nudge: the fullest limit once it is amber or red (75% and over) while the plan is active with nothing
// scheduled, the next plan up and what upgrading today costs (prorated, owner 2026-11-29)
function Nudge({ b, m, off }) {
  const up = nextUp(b.plan)
  const [busy, setBusy] = useState(false)
  if (!up || up[m.key] == null) return null
  const go = () => { setBusy(true); setTimeout(() => navigate(`/plans/checkout?billing=live&sub=active&plan=${up.id}&from=${b.plan.id}`), 300) }
  const today = dueToday(b.plan.id, up.id, b.renews ? daysUntil(b.renews) : 30, b.renews ? daysUntil(b.renews, addMonths(b.renews, -1)) : 30)
  return (
    <div className="mx-5 mb-5 mt-1 flex flex-col gap-3 rounded-xl border border-line bg-[var(--color-surface-raised)] p-4 max-md:mx-4 sm:flex-row sm:items-center sm:justify-between" data-nudge>
      <div className="min-w-0 text-pretty">
        <p className="flex items-center gap-2 text-[14px] leading-5 text-stone-900"><span aria-hidden className={`size-2 shrink-0 rounded-full ${TONE[m.tone].dot}`} /><span>You’re at <B className="!font-semibold">{m.used} of {m.limit}</B> {m.name.toLowerCase()}. {up.name} gives you <B className="!font-semibold">{up[m.key]}</B>.</span></p>
        <p className={`mt-0.5 ${T.label} tabular-nums`}>{up.name} is <B className="!font-semibold">{money(priceOf(up.id))}</B>/mo. Upgrading today costs <B className="!font-semibold">{money(today)}</B> for the rest of this period.</p>
      </div>
      <Btn look="line" off={off} busy={busy} onClick={go} className="shrink-0">Upgrade to {up.name}</Btn>
    </div>
  )
}

// ---------------------------------------------------------------- the limits table
const LIMIT_COLS = 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)_7.5rem_7.5rem_16px]'
function Change({ m, since }) {
  if (m.was == null) return <span className="text-stone-500">—</span>
  const d = m.used - Math.min(m.was, m.limit ?? m.was)
  if (d === 0) return <span className="text-stone-500">No change</span>
  return <span><span className="font-semibold text-stone-900">{d > 0 ? '+' : '−'}{Math.abs(d)}</span><span className="text-stone-500 md:hidden"> since {since}</span></span>
}
export function LimitsTable({ b, u, off }) {
  const params = useParams()
  const rows = limitsOf(b, u)
  // the nudge speaks for a limit the next plan raises in the catalogue (prompts, competitors, logins)
  const top = fullest(rows.filter((r) => ['prompts', 'competitors', 'logins'].includes(r.key)))
  const nudge = b.status === 'active' && !b.scheduled && top && top.tone !== 'ok'
  const since = mon((b.usageHistory ?? [])[0]?.month ?? b.periodStart)
  const err = params.get('meters') === 'error'
  return (
    <section aria-labelledby="bill-usage" className={CARD}>
      <div className="px-5 pb-3 pt-5 max-md:px-4">
        <h2 id="bill-usage" className={T.title}>Limits</h2>
        <p className={T.titleSub}>What your {b.plan.name} plan includes and how much of it is in use. Prompts count across all your brands.</p>
      </div>
      {err ? <InlineError className="px-5 pb-5 max-md:px-4" onRetry={() => setParams({ meters: null })}>Usage couldn’t be loaded.</InlineError> : (
        <>
          <div className={`${head} ${LIMIT_COLS}`}><span>Limit</span><span>In use</span><span className="text-right">Used / limit</span><span className="text-right">Since {since}</span><span /></div>
          <ul className="divide-y divide-[var(--div)] max-md:border-t max-md:border-[var(--div)]">
            {rows.map((m, i) => {
              const cells = (
                <>
                  <span className="min-w-0">
                    <span className={`block ${T.name}`}>{m.name}</span>
                    <span className="mt-2 block md:hidden">{m.engines ? <EngineLogos engines={m.engines} size={14} /> : <Meter pct={m.pct} tone={m.tone} />}</span>
                  </span>
                  <span className="hidden md:block">{m.engines ? <EngineLogos engines={m.engines} /> : <Meter pct={m.pct} tone={m.tone} delay={`${150 + i * 60}ms`} />}</span>
                  <span className="text-right text-[14px] leading-5 text-stone-500 tabular-nums"><span className="font-semibold text-stone-900">{m.used}</span> / {m.limit}<span className="block text-[13px] leading-[18px] md:hidden"><Change m={m} since={since} /></span></span>
                  <span className="hidden text-right text-[14px] leading-5 tabular-nums md:block"><Change m={m} since={since} /></span>
                  {m.href ? <ChevronRight size={14} className="hidden text-stone-500 transition-colors group-hover:text-stone-900 md:block" aria-hidden /> : <span className="hidden md:block" />}
                  <MeterTip m={m} />
                </>
              )
              const cls = `${rowCls} group/m relative grid-cols-[minmax(0,1fr)_auto] ${LIMIT_COLS} ${i === rows.length - 1 && !nudge ? 'rounded-b-[15px]' : ''} [&>[role=tooltip]]:left-5 max-md:[&>[role=tooltip]]:left-4`
              return (
                <li key={m.key}>
                  {m.href
                    ? <a href={m.href} onClick={(e) => { e.preventDefault(); navigate(m.href) }} aria-label={`${m.name}: ${m.used} of ${m.limit} used, ${m.left} left. Open ${m.where}.`} className={cls}>{cells}</a>
                    : <div tabIndex={0} aria-label={`${m.name}: ${m.engines.map((e) => e.label).join(', ')}`} className={cls}>{cells}</div>}
                </li>
              )
            })}
          </ul>
          {nudge && <Nudge b={b} m={top} off={off} />}
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- Prompts by topic
// SAMPLE: each month's split is that month's total shared out by today's topic shares (billing/usage.js topicMonths);
// the app must supply each topic's real count at the end of each month.
export function Topics({ b, u }) {
  const on = useOn()
  const list = topicCounts(trackedPrompts.map((p) => p.category), u.used)
  const months = monthsOf(b, u)
  const series = topicMonths(list.map((t) => t.count), months.map((m) => m.v))
  const [sel, setSel] = useState(0)
  const max = Math.max(...list.map((t) => t.count), 1)
  const peak = Math.max(...months.map((m) => m.v), 1)
  const picked = list[sel] ?? list[0]
  const mine = series[sel] ?? []
  const delta = mine.length ? mine.at(-1) - mine[0] : 0
  return (
    <section aria-labelledby="bill-topics" className={CARD}>
      <div className="px-5 pb-3 pt-5 max-md:px-4">
        <h2 id="bill-topics" className={T.title}>Prompts by topic</h2>
        <p className={T.titleSub}>Pick a topic to see it month by month.</p>
      </div>
      <div className="grid grid-cols-1 gap-x-10 gap-y-6 px-5 pb-5 max-md:px-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <ol className="flex flex-col" aria-label="Topics">
          {list.map((t, i) => {
            const active = i === sel
            return (
              <li key={t.label}>
                <button type="button" aria-pressed={active} onClick={() => setSel(i)} data-topic={i}
                  className={`group/t -mx-2 grid h-10 w-[calc(100%+16px)] grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.25rem_2.75rem] items-center gap-3 rounded-lg px-2 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus ${active ? 'bg-tint' : ''}`}>
                  <span className={`truncate text-[14px] leading-5 ${active ? 'font-semibold text-stone-900' : 'text-stone-700'}`}>{t.label}</span>
                  <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-[var(--bill-track)]">
                    <span className={`bill-fill block h-full w-full rounded-full transition-colors duration-150 ${active ? 'bg-ink' : 'bg-[var(--bill-bar-hover)] group-hover/t:bg-[var(--data-c1)]'}`} style={{ transform: `scaleX(${on ? t.count / max : 0})`, '--d': `${150 + i * 40}ms` }} />
                  </span>
                  <span className={`text-right ${T.cell} ${active ? 'font-semibold' : ''}`}>{t.count}</span>
                  <span className="text-right text-[13px] leading-[18px] text-stone-500 tabular-nums">{t.pct}%</span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="flex min-w-0 flex-col" aria-live="polite">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className={T.name}>{picked?.label}</span>
            <span className={`${T.label} tabular-nums`}>{delta === 0 ? `no change since ${mon(months[0].month)}` : <><span className="font-semibold text-stone-900">{delta > 0 ? '+' : '−'}{Math.abs(delta)}</span> since {mon(months[0].month)}</>}</span>
          </p>
          <ol className="mt-4 grid min-h-[168px] flex-1 items-end gap-2" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }} aria-label={`${picked?.label} by month`}>
            {months.map((m, i) => (
              <li key={m.month} tabIndex={0} aria-label={`${monthName(m.month)}: ${mine[i]} of ${m.v} prompts`} className="group/mb relative flex h-full flex-col justify-end rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus">
                <span aria-hidden className="bill-rise relative block overflow-hidden rounded-t-[5px] bg-[var(--bill-bar)] transition-colors duration-150 group-hover/mb:bg-[var(--bill-bar-hover)]" style={{ height: `${(m.v / peak) * 100}%`, transform: `scaleY(${on ? 1 : 0})`, '--d': `${200 + i * 40}ms` }}>
                  <span className="absolute inset-x-0 bottom-0 bg-ink transition-[height] duration-200 ease-out motion-reduce:transition-none" style={{ height: `${m.v ? (mine[i] / m.v) * 100 : 0}%` }} />
                </span>
                <span role="tooltip" className={`tip-dark pointer-events-none absolute bottom-full z-30 mb-2 w-max opacity-0 transition-opacity duration-150 group-hover/mb:opacity-100 group-focus-visible/mb:opacity-100 ${i > months.length / 2 ? 'right-0' : 'left-0'}`}>
                  <span className="block font-medium">{monthName(m.month)}</span>
                  <span className="mt-1 flex justify-between gap-4 tabular-nums"><span className="tip-muted">{picked?.label}</span><span className="font-semibold">{mine[i]}</span></span>
                  <span className="mt-1 flex justify-between gap-4 tabular-nums"><span className="tip-muted">All prompts</span><span className="font-semibold">{m.v}</span></span>
                </span>
              </li>
            ))}
          </ol>
          <p aria-hidden className="mt-2 grid gap-2 border-t border-line pt-2 text-center text-[13px] leading-[18px] text-stone-500" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
            {months.map((m) => <span key={m.month} className={m.last ? 'font-medium text-stone-900' : ''}>{mon(m.month)}</span>)}
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] leading-[18px] text-stone-500">
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-ink" />This topic</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-[var(--bill-bar)]" />All prompts</span>
          </p>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Month by month
const MONTH_COLS = 'md:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1.6fr)_6.5rem_4.5rem_7rem]'
export function MonthTable({ b, u }) {
  const months = [...monthsOf(b, u)].reverse()
  const byMonth = invoicesByMonth(b.invoices ?? [])
  return (
    <section aria-labelledby="bill-months" className={CARD}>
      <div className="px-5 pb-3 pt-5 max-md:px-4">
        <h2 id="bill-months" className={T.title}>Month by month</h2>
        <p className={T.titleSub}>The plan you were on at the end of each month, what you used and what was invoiced.</p>
      </div>
      <div role="table" aria-labelledby="bill-months">
        <div role="row" className={`${head} ${MONTH_COLS}`}>
          <span role="columnheader">Month</span><span role="columnheader">Plan</span><span role="columnheader">Prompts</span>
          <span role="columnheader" className="text-right">Competitors</span><span role="columnheader" className="text-right">Logins</span><span role="columnheader" className="text-right">Invoiced</span>
        </div>
        <div className="divide-y divide-[var(--div)] max-md:border-t max-md:border-[var(--div)]">
          {months.map((m, i) => {
            const prev = months[i + 1]
            const changed = !prev || prev.plan !== m.plan
            const since = changed ? planSince(b.activity ?? [], planName(m.plan)) : null
            const inv = byMonth[m.month.slice(0, 7)] ?? []
            const billed = inv.filter((x) => x.status === 'Paid').reduce((s, x) => s + x.amount, 0)
            const tone = limitTone(m.v, m.limit)
            return (
              <div key={m.month} role="row" className={`grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-2 transition-colors duration-150 hover:bg-tint max-md:px-4 ${MONTH_COLS} ${i === months.length - 1 ? 'rounded-b-[15px]' : ''}`}>
                <span role="cell" className="min-w-0">
                  <span className={`block whitespace-nowrap ${T.name} tabular-nums`}>{mon(m.month)} {m.month.slice(0, 4)}{m.last && <span className="font-normal text-stone-500"> · now</span>}</span>
                  <span className={`mt-0.5 flex items-center gap-1.5 ${T.label} md:hidden`}><TierMark planId={m.plan} />{planName(m.plan)}</span>
                </span>
                <span role="cell" className="hidden min-w-0 items-center gap-2 md:flex">
                  <TierMark planId={m.plan} />
                  <span className={`truncate ${T.cell}`}>{planName(m.plan)}</span>
                  {since && <span className="truncate text-[13px] leading-[18px] text-stone-500 tabular-nums">from {shortDate(since)}</span>}
                </span>
                <span role="cell" className="flex items-center gap-3">
                  <span className="w-[5.25rem] shrink-0 text-[14px] leading-5 text-stone-500 tabular-nums max-md:w-auto max-md:text-right"><span className="font-semibold text-stone-900">{m.v}</span> / {m.limit}</span>
                  <span aria-hidden className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bill-track)] md:block"><span className={`block h-full rounded-full ${m.last ? TONE[tone].bar : 'bg-[var(--bill-bar-hover)]'}`} style={{ width: `${Math.min(1, m.v / m.limit) * 100}%` }} /></span>
                </span>
                <span role="cell" className={`${num} ${T.cell}`}>{m.competitors}</span>
                <span role="cell" className={`${num} ${T.cell}`}>{m.logins}</span>
                <span role="cell" className={`${num} ${T.cell}`}>{inv.length ? money(billed) : '—'}</span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
