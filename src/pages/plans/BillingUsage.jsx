import { useRef, useState } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { navigate } from '../../router'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { trackedPrompts } from '../../data/mock'
import { PLANS } from '../../plan/catalog.js'
import { money, monthName, shortDate } from '../../billing/format.js'
import { invoicesByMonth, limitTone, planSince, topicCounts, topicMonths } from '../../billing/usage.js'
import { Btn, InlineError, TextLink } from '../../billing/ui.jsx'
import { ticksFor } from './BillingOverview'
import { EngineLogos, HEAD_ROW, Meter, MeterTip, PANEL, PlanChip, ROW, T, TONE, Tip, engineId, limitsOf, monthsOf, planName, tierColor, tierPast, tierSoft, useOn } from './BillingParts'
import { PlatformIcon } from '../../components/dashboard/icons'

// The Billing page's Usage tab: the detail behind the Overview's summary. Round 7 (owner, 2026-11-30):
//   Limits            a flush table: the limit, a meter of a fixed width (ink / amber / red by limitTone), used / limit,
//                     the change since the first month. A row opens on click (the chevron turns): a 6-month mini chart
//                     of that limit in tier colours, one line on what counts, where it is managed, and "Need more?
//                     Change plan" from 75%. The AI engines row shows the logos and 7 / 7 and opens to the engines
//                     added at each upgrade. The open row is in the address (?row=prompts), so the Overview's items
//                     land on theirs
//   Prompts by topic  every topic, biggest first; ↑ / ↓ move the selection. The picked topic is ink, the rest a light
//                     grey. The chart has an axis, the topic's count on each month and a hover card (topic / all
//                     prompts / share); the ink part moves to the new topic
//   Month by month    month, the plan as a chip in its tier colour, prompts with a short meter (the limit rule: Jul,
//                     93 of 100, is red), competitors, logins, invoiced. Hover shows that month's invoices; a click
//                     opens the invoice
// Tables sit on the page (no card): header cells with no band or borders, rows on hairlines.
const mon = (iso) => monthName(iso).slice(0, 3)

// ---------------------------------------------------------------- the limits table
const LIMIT_COLS = 'md:grid-cols-[minmax(7rem,1fr)_minmax(9rem,240px)_repeat(3,minmax(5rem,0.8fr))_1.25rem]'
function Change({ m }) {
  if (m.was == null) return <span className="text-stone-500">—</span>
  const d = m.used - Math.min(m.was, m.limit ?? m.was)
  if (d === 0) return <span className="text-stone-500">No change</span>
  return <span className="font-semibold text-stone-900">{d > 0 ? '+' : '−'}{Math.abs(d)}</span>
}
// the opened row's mini chart: one column per month, the limit that month as a soft track and the count as the bar,
// in that month's tier colour (past months muted, this month full), the count over each bar
function MiniChart({ m }) {
  const top = Math.max(...m.history.map((h) => Math.max(h.limit ?? 0, h.v)), 1) * 1.28
  return (
    <div className="min-w-0" data-mini-chart>
      <ol className="grid h-[112px] items-end gap-2 border-b border-line" style={{ gridTemplateColumns: `repeat(${m.history.length}, minmax(0, 1fr))` }} aria-label={`${m.name} by month`}>
        {m.history.map((h) => (
          <li key={h.month} aria-label={`${monthName(h.month)}: ${h.v}${h.limit != null ? ` of ${h.limit}` : ''}`} className="relative flex h-full items-end justify-center">
            {h.limit != null && <span aria-hidden className="absolute bottom-0 w-[64%] max-w-[64px] rounded-t" style={{ height: `${(h.limit / top) * 100}%`, background: tierSoft(h.plan, 12) }} />}
            <span aria-hidden className="relative w-[64%] max-w-[64px] rounded-t" style={{ height: `${Math.max(2, (h.v / top) * 100)}%`, background: h.last ? tierColor(h.plan) : tierPast(h.plan) }} />
            <span aria-hidden className={`absolute left-1/2 -translate-x-1/2 text-[12px] leading-4 font-semibold tabular-nums ${h.last ? 'text-stone-900' : 'text-stone-600'}`} style={{ bottom: `calc(${(Math.max(h.v, h.limit ?? 0) / top) * 100}% + 3px)` }}>{h.v}</span>
          </li>
        ))}
      </ol>
      <p aria-hidden className="mt-1.5 grid gap-2 text-center text-[12px] leading-4 text-stone-500" style={{ gridTemplateColumns: `repeat(${m.history.length}, minmax(0, 1fr))` }}>
        {m.history.map((h) => <span key={h.month} className={h.last ? 'font-semibold text-stone-900' : ''}>{mon(h.month)}</span>)}
      </p>
    </div>
  )
}
// the engines row, opened: which engines each plan change brought (the account's plan events, oldest first)
function EnginesAdded({ b }) {
  const steps = [...(b.activity ?? [])].filter((a) => a.kind === 'plan').reverse()
  let had = []
  const rows = steps.map((a) => {
    const plan = PLANS.find((p) => p.name === a.to)
    const now = plan?.engines ?? []
    const added = now.filter((e) => !had.some((x) => x.label === e.label))
    had = now
    return { plan, date: a.date, added, first: !a.from }
  }).filter((r) => r.plan)
  return (
    <ol className="flex flex-col" data-engines-added>
      {rows.map((r, i) => (
        <li key={r.plan.id} className={`grid grid-cols-1 items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[9rem_5rem_minmax(0,1fr)] ${i ? 'border-t border-[var(--div)]' : ''}`}>
          <span><PlanChip planId={r.plan.id} /></span>
          <span className={`${T.label} tabular-nums`}>{shortDate(r.date)}</span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {r.added.length === 0 && <span className={T.label}>No new engines</span>}
            {r.added.map((e) => <span key={e.label} className="flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-900"><PlatformIcon id={engineId(e)} size={16} />{e.label}</span>)}
          </span>
        </li>
      ))}
    </ol>
  )
}
function LimitRow({ b, m, i, open, off, last }) {
  const toggle = () => setParams({ row: open ? null : m.key })
  const since = mon((b.usageHistory ?? [])[0]?.month ?? b.periodStart)
  const needMore = !m.engines && m.tone !== 'ok' && b.status === 'active' && !b.scheduled
  return (
    <li data-limit={m.key} data-open={open ? '' : undefined} className={`border-b border-[var(--div)] ${last ? 'border-b-line' : ''}`}>
      <div className={`group/m relative grid min-h-14 grid-cols-[minmax(0,1fr)_auto_1.25rem] items-center gap-x-4 px-3 py-2 transition-colors duration-150 hover:bg-tint max-md:px-1 ${LIMIT_COLS} ${open ? 'bg-tint' : ''}`}>
        <span className="min-w-0">
          {/* the row's one button: its hit area is the whole row */}
          <button type="button" aria-expanded={open} aria-controls={`limit-${m.key}`} onClick={toggle}
            className={`rounded text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus ${T.name}`}>{m.name}</button>
          <span className="mt-2 block md:hidden">{m.engines ? <EngineLogos engines={m.engines} size={16} gap="gap-1.5" /> : <Meter pct={m.pct} tone={m.tone} size="sm" className="max-w-[220px]" />}</span>
        </span>
        <span className="hidden items-center gap-3 md:flex">
          {m.engines ? <EngineLogos engines={m.engines} size={18} /> : <Meter pct={m.pct} tone={m.tone} size="sm" delay={`${150 + i * 60}ms`} className="w-full" />}
        </span>
        <span className="text-[13px] leading-[18px] text-stone-500 tabular-nums max-md:text-right"><span className="text-[14px] leading-5 font-semibold text-stone-900">{m.used}</span> / {m.limit}</span>
        <span className="hidden items-center gap-3 text-[14px] leading-5 tabular-nums md:flex">
          {m.engines ? <span className="text-stone-500">All included</span> : <span className={m.tone === 'full' ? 'font-semibold text-negative' : 'text-stone-900'}>{m.left}</span>}
          {needMore && <TextLink className="relative z-[1] shrink-0" data-need-more onClick={() => setParams({ row: m.key })}>Need more?</TextLink>}
        </span>
        <span className="hidden text-[14px] leading-5 tabular-nums md:block"><Change m={m} /></span>
        <ChevronRight size={15} aria-hidden className={`text-stone-500 transition-transform duration-200 group-hover/m:text-stone-900 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} />
        {!open && <MeterTip m={m} note={m.engines ? null : `${TONE[m.tone].word}. Click for the last 6 months`} />}
      </div>
      <div id={`limit-${m.key}`} className="bill-reveal" data-open={open ? '' : undefined} inert={open ? undefined : ''}>
        <div>
          <div className={`${PANEL} mx-3 mb-4 mt-1 grid grid-cols-1 gap-x-10 gap-y-5 p-5 max-md:mx-0 max-md:p-4 ${m.engines ? '' : 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'}`}>
            {m.engines ? (
              <div className="min-w-0">
                <p className={T.col}>Added at each upgrade</p>
                <div className="mt-2"><EnginesAdded b={b} /></div>
                <p className={`mt-3 ${T.label} text-pretty`}>{m.what}</p>
              </div>
            ) : (
              <>
                <div className="min-w-0">
                  <p className={`flex items-baseline justify-between gap-3 ${T.col}`}><span>Last 6 months</span><span className={`${T.label} font-normal`}>Since {since}: <Change m={m} /></span></p>
                  <div className="mt-3"><MiniChart m={m} /></div>
                </div>
                <div className="flex min-w-0 flex-col items-start gap-3">
                  <div>
                    <p className={T.col}>What counts</p>
                    <p className="mt-1 max-w-[46ch] text-[14px] leading-5 text-stone-600 text-pretty">{m.what}</p>
                  </div>
                  <TextLink onClick={() => navigate(m.href)} className="group/li inline-flex items-center gap-1">Manage in {m.where}<ArrowRight size={13} aria-hidden className="transition-transform duration-150 group-hover/li:translate-x-0.5 motion-reduce:transition-none" /></TextLink>
                  {needMore && (
                    <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] leading-5 text-stone-900">
                      <span className="flex items-center gap-2"><span aria-hidden className={`size-2 shrink-0 rounded-full ${TONE[m.tone].dot}`} />Need more?</span>
                      <Btn look="line" size="sm" off={off} onClick={() => setParams({ change: 'pick' })} data-change-plan>Change plan</Btn>
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}
export function LimitsTable({ b, u, off }) {
  const params = useParams()
  const rows = limitsOf(b, u)
  const since = mon((b.usageHistory ?? [])[0]?.month ?? b.periodStart)
  const err = params.get('meters') === 'error'
  const open = params.get('row')
  return (
    <section aria-labelledby="bill-usage">
      <h2 id="bill-usage" className={T.title}>Limits</h2>
      <p className={T.sub}>What your {b.plan.name} plan includes and how much of it is in use. Open a row for its last 6 months.</p>
      {err ? <InlineError className="mt-4" onRetry={() => setParams({ meters: null })}>Usage couldn’t be loaded.</InlineError> : (
        <div className="mt-5">
          <div className={`${HEAD_ROW} px-3 ${LIMIT_COLS}`}><span>Limit</span><span>In use</span><span>Used / limit</span><span>Left</span><span>Since {since}</span><span /></div>
          <ul className="max-md:border-t max-md:border-line">
            {rows.map((m, i) => <LimitRow key={m.key} b={b} m={m} i={i} open={open === m.key} off={off} last={i === rows.length - 1} />)}
          </ul>
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- Prompts by topic
// SAMPLE: each month's split is that month's total shared out by today's topic shares (billing/usage.js topicMonths);
// the app must supply each topic's real count at the end of each month.
const TOPIC_H = 200
export function Topics({ b, u }) {
  const on = useOn()
  const list = topicCounts(trackedPrompts.map((p) => p.category), u.used)
  const months = monthsOf(b, u)
  const series = topicMonths(list.map((t) => t.count), months.map((m) => m.v))
  const [sel, setSel] = useState(0)
  const refs = useRef([])
  const max = Math.max(...list.map((t) => t.count), 1)
  const ticks = ticksFor(Math.max(...months.map((m) => m.v), 1))
  const top = Math.max(ticks[2], ...months.map((m) => m.v)) * 1.06
  const picked = list[sel] ?? list[0]
  const mine = series[sel] ?? []
  const delta = mine.length ? mine.at(-1) - mine[0] : 0
  const onKey = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = Math.max(0, Math.min(list.length - 1, sel + step))
    setSel(next)
    refs.current[next]?.focus()
  }
  return (
    <section aria-labelledby="bill-topics">
      <h2 id="bill-topics" className={T.title}>Prompts by topic</h2>
      <p className={T.sub}>Pick a topic to see it month by month. ↑ and ↓ move the selection.</p>
      <div className="mt-5 grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ol className="flex flex-col border-t border-line" aria-label="Topics" onKeyDown={onKey}>
          {list.map((t, i) => {
            const active = i === sel
            return (
              <li key={t.label} className="border-b border-[var(--div)]">
                <button ref={(el) => (refs.current[i] = el)} type="button" aria-pressed={active} tabIndex={active ? 0 : -1} onClick={() => setSel(i)} data-topic={i}
                  className={`group/t grid h-11 w-full grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.25rem_2.75rem] items-center gap-3 px-3 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus max-md:px-1 ${active ? 'bg-tint' : ''}`}>
                  <span className={`truncate text-[14px] leading-5 ${active ? 'font-semibold text-stone-900' : 'text-stone-700'}`}>{t.label}</span>
                  <span aria-hidden className="h-[3px] overflow-hidden rounded-full bg-[var(--bill-track)]">
                    <span className={`bill-fill block h-full w-full rounded-full transition-colors duration-150 ${active ? 'bg-ink' : 'bg-[var(--bill-bar)] group-hover/t:bg-[var(--bill-bar-hover)]'}`} style={{ transform: `scaleX(${on ? t.count / max : 0})`, '--d': `${150 + i * 40}ms` }} />
                  </span>
                  <span className={`text-right ${T.cell} ${active ? 'font-semibold' : ''}`}>{t.count}</span>
                  <span className="text-right text-[13px] leading-[18px] text-stone-500 tabular-nums">{t.pct}%</span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="flex min-w-0 flex-col" aria-live="polite" data-topic-chart>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className={T.col}>{picked?.label}</span>
            <span className={`${T.label} tabular-nums`}>{delta === 0 ? `No change since ${mon(months[0].month)}` : <><span className="font-semibold text-stone-900">{delta > 0 ? '+' : '−'}{Math.abs(delta)}</span> since {mon(months[0].month)}</>}</span>
          </p>
          <div className="mt-4 grid grid-cols-[2rem_minmax(0,1fr)]">
            <div aria-hidden className="relative" style={{ height: TOPIC_H }}>
              {ticks.map((t) => <span key={t} className="absolute right-2.5 translate-y-1/2 text-[13px] leading-[18px] text-stone-500 tabular-nums" style={{ bottom: `${(t / top) * 100}%` }}>{t}</span>)}
            </div>
            <div className="relative" style={{ height: TOPIC_H }}>
              {ticks.map((t) => <span key={t} aria-hidden className="absolute inset-x-0 border-t border-[var(--bill-grid)]" style={{ bottom: `${(t / top) * 100}%` }} />)}
              <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-line" />
              <ol className="absolute inset-0 grid gap-2" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }} aria-label={`${picked?.label} by month`}>
                {months.map((m, i) => {
                  const share = m.v ? Math.round((mine[i] / m.v) * 100) : 0
                  return (
                    <li key={m.month} tabIndex={0} aria-label={`${monthName(m.month)}: ${mine[i]} of ${m.v} prompts, ${share}%`} className="group/m relative flex h-full items-end justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus">
                      <span aria-hidden className="bill-rise relative block w-[72%] max-w-[56px] overflow-hidden rounded-t-md bg-[var(--bill-bar)] transition-[filter] duration-150 group-hover/m:brightness-95" style={{ height: `${(m.v / top) * 100}%`, transform: `scaleY(${on ? 1 : 0})`, '--d': `${200 + i * 40}ms` }}>
                        <span className="bill-grow absolute inset-x-0 bottom-0 bg-ink" style={{ height: `${m.v ? (mine[i] / m.v) * 100 : 0}%` }} />
                      </span>
                      <span aria-hidden data-topic-value className={`bill-grow pointer-events-none absolute left-1/2 -translate-x-1/2 text-[13px] leading-[18px] font-semibold text-stone-900 tabular-nums ${on ? 'opacity-100' : 'opacity-0'}`} style={{ bottom: `calc(${(mine[i] / top) * 100}% + 3px)` }}>{mine[i]}</span>
                      <Tip title={`${monthName(m.month)} ${m.month.slice(0, 4)}`} align={i >= months.length / 2 ? 'right' : 'left'} rows={[[picked?.label, mine[i], 'var(--hc-ink)'], ['All prompts', m.v, 'var(--hc-muted)'], ['Share', `${share}%`]]} />
                    </li>
                  )
                })}
              </ol>
            </div>
            <span aria-hidden />
            <p aria-hidden className="mt-2 grid gap-2 text-center text-[13px] leading-[18px] text-stone-500" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
              {months.map((m) => <span key={m.month} className={m.last ? 'font-semibold text-stone-900' : ''}>{mon(m.month)}</span>)}
            </p>
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pl-8 text-[13px] leading-[18px] text-stone-500">
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-ink" />This topic</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-[var(--bill-bar)]" />All prompts</span>
          </p>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Month by month
const MONTH_COLS = 'md:grid-cols-[6.5rem_minmax(7.5rem,1.2fr)_minmax(11.5rem,1.5fr)_minmax(4.5rem,0.8fr)_minmax(3.5rem,0.8fr)_6.5rem]'
export function MonthTable({ b, u }) {
  const months = [...monthsOf(b, u)].reverse()
  const byMonth = invoicesByMonth(b.invoices ?? [])
  return (
    <section aria-labelledby="bill-months">
      <h2 id="bill-months" className={T.title}>Month by month</h2>
      <p className={T.sub}>The plan you were on at the end of each month, what you used and what was invoiced. A row opens its invoice.</p>
      <div role="table" aria-labelledby="bill-months" className="mt-5">
        <div role="row" className={`${HEAD_ROW} px-3 ${MONTH_COLS}`}>
          <span role="columnheader">Month</span><span role="columnheader">Plan</span><span role="columnheader">Prompts</span>
          <span role="columnheader">Competitors</span><span role="columnheader">Logins</span><span role="columnheader" className="text-right">Invoiced</span>
        </div>
        <div className="max-md:border-t max-md:border-line">
          {months.map((m, i) => {
            const prev = months[i + 1]
            const changed = !prev || prev.plan !== m.plan
            const since = changed ? planSince(b.activity ?? [], planName(m.plan)) : null
            const inv = byMonth[m.month.slice(0, 7)] ?? []
            const billed = inv.filter((x) => x.status === 'Paid').reduce((s, x) => s + x.amount, 0)
            const tone = limitTone(m.v, m.limit)
            const latest = inv.at(-1)
            return (
              <div key={m.month} role="row" data-month={m.month.slice(0, 7)} className={`${ROW} group/m min-h-14 grid-cols-[minmax(0,1fr)_auto] px-3 py-2 max-md:px-1 ${MONTH_COLS} ${i === months.length - 1 ? '!border-line' : ''}`}>
                <span role="cell" className="min-w-0">
                  {latest
                    ? <button type="button" onClick={() => openDrawer('inv', latest.number)} aria-label={`${monthName(m.month)} ${m.month.slice(0, 4)}: ${inv.map((x) => `${x.number} ${money(x.amount)}`).join(', ')}. Open the invoice`}
                      className={`whitespace-nowrap rounded text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus ${T.name} tabular-nums`}>{mon(m.month)} {m.month.slice(0, 4)}</button>
                    : <span className={`whitespace-nowrap ${T.name} tabular-nums`}>{mon(m.month)} {m.month.slice(0, 4)}</span>}
                  {m.last && <span className="block text-[13px] leading-[18px] text-stone-500">so far</span>}
                  <span className="mt-1 block md:hidden"><PlanChip planId={m.plan} /></span>
                </span>
                <span role="cell" className="hidden min-w-0 items-center gap-2.5 md:flex">
                  <PlanChip planId={m.plan} />
                  {since && <span className="truncate text-[13px] leading-[18px] text-stone-500 tabular-nums max-xl:hidden">from {shortDate(since)}</span>}
                </span>
                <span role="cell" className="flex items-center gap-3 max-md:justify-end">
                  <span className="w-[5.25rem] shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums max-md:w-auto"><span className="text-[14px] leading-5 font-semibold text-stone-900">{m.v}</span> / {m.limit}</span>
                  <span aria-hidden className="hidden h-[3px] w-24 shrink-0 overflow-hidden rounded-full bg-[var(--bill-track)] md:block"><span data-tone={tone} className={`block h-full rounded-full ${TONE[tone].bar}`} style={{ width: `${Math.min(1, m.v / m.limit) * 100}%` }} /></span>
                </span>
                <span role="cell" className={`max-md:hidden ${T.cell}`}>{m.competitors}</span>
                <span role="cell" className={`max-md:hidden ${T.cell}`}>{m.logins}</span>
                <span role="cell" className={`text-right max-md:hidden ${T.cell} font-semibold`}>{inv.length ? money(billed) : '—'}</span>
                {inv.length > 0 && <Tip align="right" title={`Invoiced in ${monthName(m.month)}`} rows={[...inv].reverse().map((x) => [`${x.number}${x.kind === 'proration' ? ', proration' : ''}`, `${money(x.amount)}${x.status === 'Paid' ? '' : `, ${x.status.toLowerCase()}`}`, x.status === 'Paid' ? 'var(--hc-up)' : x.status === 'Failed' ? 'var(--hc-down)' : 'var(--hc-muted)'])} note="Click to open the invoice" />}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
