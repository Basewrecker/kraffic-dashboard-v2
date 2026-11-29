import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarClock, CircleAlert, CircleSlash, CreditCard, Flag, Receipt, RotateCcw } from 'lucide-react'
import SiteLogo from '../../components/ui/SiteLogo'
import Modal from '../../components/ui/Modal'
import ConfirmPopover from '../../components/prompts/ConfirmPopover'
import { PlatformIcon } from '../../components/dashboard/icons'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { PLANS } from '../../plan/catalog.js'
import { promptUsage, ringTone } from '../../plan/plan.js'
import UsageRing from '../../plan/UsageRing'
import RollNumber from '../../plan/RollNumber'
import CardArt from '../../billing/CardArt'
import { reducedMotion } from '../../lib/motionTokens'
import { TODAY, addMonths, daysUntil, fullDate, money, monthName, shortDate } from '../../billing/format.js'
import { TRACKED_COMPETITORS, WORKSPACE, dueToday, priceOf, whyOff } from '../../billing/state.js'
import { B, Btn, DateTip, InlineError, Pending, PerMonth, Skeleton, StatusPill, SubStatus, Tabs, TextLink } from '../../billing/ui.jsx'
import { InvoiceTable, KpiStrip, MonthTable, OverviewLoading, TopicList, UsageHero, useSeen } from './BillingParts'

// Screen 4. Manage subscription: the "Billing" tab of the Plans page (/plans?tab=billing). Not a page of its own: it
// exists once the client has a subscription (active, cancelling, past due, ended).
// Walbox round (owner, 2026-11-28: "the Walbox Subscriptions screen I'm attaching. Apply its structure in our design
// system"). Its own header: a "Plans / Billing" breadcrumb (the way back to the Plans tab), "Billing" and one line
// ("Growth · $3,500/mo · renews Dec 27"), the state's buttons on the right; then sub-tabs (?view=):
//   Overview        the KPI strip (Plan · Prompts used · Next payment, each with its picture: plan steps, 6 months, the
//                   period ring), "Your plan in use" (the big number, brands, topics, engines; the last 6 months against
//                   the plan's limit and the recent activity; the nudge with its competitor slots), recent invoices
//   Usage           the three meters with a 6-month sparkline each, every topic, month by month
//   Invoices        the spend chart and the full table
//   Payment method  the card and its states, the next payment, the activity
// A scheduled change puts its banner above the strip. Ended: Overview (the ended card, "Your data", recent invoices,
// activity) and Invoices. 390: one column; the strip stacks.
// Entry: header → blocks, 60ms apart (.enter); bars, areas and the split fill and the numbers roll once the cards are
// in. Reduced motion: everything at its final state.
// Who: the owner does everything; a team member reads (and sees "Card on file", no brand or digits, here and in the
// activity); an admin viewing as a client reads. For both every money action is disabled with its reason in the dark
// tip. Both can download invoices.
// Previews: ?show=loading|error (the whole tab) · ?card=loading|error|none|expired|expiring (the card on file, read
// live each time the tab opens, so it loads and fails on its own) · ?invoices=none|many|error (the table and the spend
// chart) · ?meters=error · ?activity=error · ?dl=fail · ?save=fail · ?change=pick|<plan> · ?cancel=1 · ?usage=warn|near
const NOT_NOW = 'Not available right now. Try again later.'
const MEMBER_OFF = 'Only the account owner can manage billing.'
// surfaces: the hero is raised (layered soft shadow); every other card is a hairline on the surface
const hero = 'rounded-2xl border border-line bg-[var(--color-surface-raised)] shadow-[var(--shadow-card)]'
const card = 'rounded-2xl border border-line bg-surface p-5 md:p-6'
const title = 'text-[15px] leading-[22px] font-semibold text-stone-900'
const label = 'text-[13px] leading-[18px] font-medium text-stone-500'
// the entry stagger: the block's place in the order (heading 0, hero 1, …), and the delay the fills inside it wait for
const at = (i) => ({ className: 'enter', style: { '--i': i } })
const after = (i) => `${i * 60 + 260}ms`

// the fill-in on load: false for the first frame (rings, bars and numbers at 0), then true. Reduced motion: true from
// the start (the final state, no fill)
function useFillIn() {
  const [on, setOn] = useState(() => reducedMotion())
  useEffect(() => {
    if (on) return undefined
    let r2
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setOn(true)) })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return on
}

// The card on file is read live when the tab opens (never stored), so it loads and fails on its own while the rest of
// the tab is there. Next payment and Payment method share the one read. A card that fails to load never blocks Pay
// now, Cancel plan or the invoices.
function useCardOnFile(b) {
  const params = useParams()
  const preview = params.get('card')
  const [state, setState] = useState(preview === 'error' ? 'error' : 'loading')
  useEffect(() => {
    if (preview === 'loading' || preview === 'error') { setState(preview); return undefined }
    setState('loading')
    const t = setTimeout(() => setState('ok'), 600)
    return () => clearTimeout(t)
  }, [preview])
  const retry = () => { setState('loading'); setTimeout(() => setState(preview === 'error' ? 'error' : 'ok'), 700) }
  // the expiry month: the sample's, or this month / last month for the previews
  const exp = preview === 'expired' ? addMonths(TODAY, -1).slice(0, 7) : preview === 'expiring' ? TODAY.slice(0, 7) : b.card?.exp
  const month = TODAY.slice(0, 7)
  const expiry = !exp ? null : exp < month ? 'expired' : exp === month ? 'expiring' : 'ok'
  return { state, retry, none: preview === 'none', exp, expiry, member: b.who === 'member', paused: b.seller === 'paused', card: b.card }
}
const expLong = (exp) => (exp ? `${monthName(`${exp}-01`).slice(0, 3)} ${exp.slice(0, 4)}` : '—')
const expShort = (exp) => (exp ? `${exp.slice(5, 7)}/${exp.slice(2, 4)}` : '')

// a date in display size: "Dec 27" big, a year that isn't this one small beside it; the full date in the dark tip
function BigDate({ iso, size = 'text-display-sm', muted = false }) {
  const [md, year] = shortDate(iso).split(', ')
  return (
    <span tabIndex={0} className="group/bd relative inline-flex items-baseline gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus">
      <span className={`${size} tabular-nums ${muted ? 'text-stone-500' : 'text-stone-900'}`}>{md}</span>
      {year && <span className="text-[20px] leading-7 font-semibold tracking-[-0.02em] text-stone-500 tabular-nums">{year}</span>}
      <span role="tooltip" className="tip-dark pointer-events-none absolute bottom-full left-0 z-30 mb-2 w-max font-normal opacity-0 transition-opacity duration-150 group-hover/bd:opacity-100 group-focus-visible/bd:opacity-100">{fullDate(iso)}</span>
    </span>
  )
}

// ---------------------------------------------------------------- the hero
// how the plan's features read on the hero's bottom strip (catalog data, at most three) and since when the client is with us
function Features({ b, ended = false }) {
  const p = b.plan
  const n = (p.enginesLabel ?? '').match(/^(\d+)\s(.*)$/)
  const first = [...(b.activity ?? [])].reverse().find((a) => a.kind === 'plan' && !a.from)
  return (
    <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--div)] px-6 py-4 text-[13px] leading-[18px] text-stone-600 md:px-8">
      {ended && <li><B>{p.prompts}</B> prompts · <B>{p.competitors}</B> competitors · <B>{p.logins}</B> logins</li>}
      {p.engines && (
        <li className="flex items-center gap-2">
          <span>{n ? <><B>{n[1]}</B> {n[2]}</> : p.enginesLabel}</span>
          <span className="flex items-center gap-1" aria-label={p.engines.map((e) => e.label).join(', ')} role="img">
            {p.engines.filter((e) => e.engine).map((e, i) => <span key={e.engine} className="slide-in" style={{ '--i': i + 6 }}><PlatformIcon id={e.engine} size={14} /></span>)}
          </span>
        </li>
      )}
      {[p.refresh, p.call].filter(Boolean).slice(0, 2).map((f) => <li key={f}>{f}</li>)}
      {first && <li className="md:ml-auto">With us since <B>{monthName(first.date)} {first.date.slice(0, 4)}</B></li>}
    </ul>
  )
}

// ---------------------------------------------------------------- the scheduled change (a banner above the grid)
function PlanSide({ plan, price, words, faded = false }) {
  return (
    <div className={`min-w-0 rounded-xl border border-line px-4 py-3 ${faded ? 'bg-surface' : 'bg-[var(--color-surface-raised)] shadow-[var(--shadow-card)]'}`}>
      <p className="text-[12px] leading-4 text-stone-500">{words}</p>
      <p className={`mt-0.5 text-[22px] leading-7 font-bold tracking-[-0.02em] ${faded ? 'text-stone-500' : 'text-stone-900'}`}>{plan.name}</p>
      <p className="text-[13px] leading-[18px] text-stone-600 tabular-nums"><B className={faded ? '!text-stone-600' : ''}>{money(price)}</B> per month</p>
    </div>
  )
}
function ScheduledBanner({ b, off }) {
  const to = b.scheduled.plan
  const u = promptUsage()
  // what changes, as now → then (only the counts that move)
  const diffs = [['prompts', b.plan.prompts, to.prompts], ['competitors', b.plan.competitors, to.competitors], ['logins', b.plan.logins, to.logins]].filter(([, a, z]) => a !== z)
  return (
    <section aria-labelledby="bill-sched" className={`${card} !p-0`}>
      <div className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:gap-8 md:p-6">
        <div className="flex items-center gap-3">
          <PlanSide plan={b.plan} price={b.price} words="Now" faded />
          <ArrowRight size={18} className="shrink-0 text-stone-500" aria-hidden />
          <PlanSide plan={to} price={priceOf(to.id)} words={`From ${shortDate(b.scheduled.starts)}`} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="bill-sched" className={title}>
            <Pending n="decision 9">Switching to {to.name} on <DateTip iso={b.scheduled.starts} bold /></Pending>
          </h2>
          <p className="mt-1 text-[14px] leading-5 text-stone-600 text-pretty">Starts {shortDate(b.scheduled.starts)} · no charge today. Until then you keep everything on {b.plan.name}, {daysUntil(b.scheduled.starts)} more days.</p>
          {diffs.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-[18px] text-stone-600 tabular-nums">
              {diffs.map(([k, a, z]) => <span key={k}><span className="text-stone-500">{a}</span> → <B>{z}</B> {k}</span>)}
            </p>
          )}
          {u.real > to.prompts && (
            <Pending as="p" n="Q7 · conflict 5" className="mt-2 block text-[13px] leading-[18px] text-stone-600 text-pretty">You’re using <B>{u.real}</B> prompts; {to.name} has <B>{to.prompts}</B>. Nothing is removed, but you can’t add more until you’re under it.</Pending>
          )}
        </div>
        <WithdrawBtn b={b} off={off} />
      </div>
    </section>
  )
}
function WithdrawBtn({ b, off }) {
  const [anchor, setAnchor] = useState(null)
  return (
    <>
      <Btn look="ink" size="lg" off={off} data-withdraw onClick={(e) => setAnchor(e.currentTarget)} className="max-md:w-full">Withdraw change</Btn>
      {anchor && (
        <ConfirmPopover anchor={anchor} title={`Stay on ${b.plan.name}?`} body={`The switch to ${b.scheduled.plan.name} on ${shortDate(b.scheduled.starts)} is withdrawn.`} confirmLabel="Withdraw change" cancelLabel="Keep it"
          onConfirm={() => { setAnchor(null); setParams({ sub: 'active', msg: 'withdrawn' }) }} onCancel={() => setAnchor(null)} />
      )}
    </>
  )
}

// ---------------------------------------------------------------- Next payment
const cardWords = (cd) => `${cd.brand} ·· ${cd.last4}`
function CardUsed({ c }) {
  if (c.member) return <span>Card on file</span>
  if (c.paused || c.none || !c.card) return null
  if (c.state === 'loading') return <span aria-hidden className="inline-block h-4 w-20 animate-pulse rounded-lg bg-tint align-middle motion-reduce:animate-none" />
  if (c.state === 'error') return null
  return <span className="tabular-nums">{cardWords(c.card)}</span>
}
// how far through a stretch of days we are, as a bar with its two dates under it
function PeriodBar({ from, to, on, delay, words, right = null }) {
  const total = daysUntil(to, from)
  const done = Math.min(total, total - daysUntil(to))
  const pct = Math.max(0.03, Math.min(1, total ? done / total : 0))
  return (
    <div role="img" aria-label={`Day ${done + 1} of ${total}`}>
      <p className="mb-2 flex justify-between text-[13px] leading-[18px] text-stone-600 tabular-nums"><span>{words}</span>{right ?? <span>Day <B>{done + 1}</B> of {total}</span>}</p>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bill-track)]">
        <div className="h-full origin-left rounded-full bg-ink transition-transform duration-[700ms] ease-[var(--motion-ease-out)] motion-reduce:transition-none"
          style={{ transform: `scaleX(${on ? pct : 0})`, transitionDelay: delay }} />
      </div>
      <p className="mt-1.5 flex justify-between text-[12px] leading-4 text-stone-500 tabular-nums"><span>{shortDate(from)}</span><span>{shortDate(to)}</span></p>
    </div>
  )
}
function NextPayment({ b, c, on }) {
  const used = <CardUsed c={c} />
  const foot = (
    <div className="mt-auto flex flex-col gap-1 border-t border-[var(--div)] pt-4 text-[13px] leading-[18px] text-stone-500">
      <Pending as="p" n="decision 7">Charged in US dollars, every month.</Pending>
      {b.who === 'owner' && <p className="truncate">Receipts go to <span className="text-stone-700">{WORKSPACE.owner}</span></p>}
    </div>
  )
  let body
  if (b.status === 'active' && b.renews) {
    const amount = b.scheduled ? priceOf(b.scheduled.plan.id) : b.price
    body = (
      <>
        <BigDate iso={b.renews} />
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-[14px] leading-5 text-stone-600">
          {b.scheduled ? <Pending n="decision 9"><B className="text-[20px] leading-7">{money(amount)}</B></Pending> : <B className="text-[20px] leading-7">{money(amount)}</B>}
          {b.scheduled ? <span>for {b.scheduled.plan.name}</span> : null}
          {c.state === 'ok' || c.member ? <span className="flex items-center gap-2"><span aria-hidden>·</span>{used}</span> : null}
        </p>
        <div className="mt-6"><PeriodBar from={addMonths(b.renews, -1)} to={b.renews} on={on} delay={after(2)} words="This period" /></div>
      </>
    )
  } else if (b.status === 'cancelling') {
    body = (
      <>
        <span className="text-display-sm text-stone-400">None</span>
        <p className="mt-2 text-[14px] leading-5 text-stone-600 text-pretty">Your plan ends <DateTip iso={b.paidThrough} bold />. Nothing more is charged.</p>
        <div className="mt-6"><PeriodBar from={addMonths(b.paidThrough, -1)} to={b.paidThrough} on={on} delay={after(2)} words="Last period" /></div>
      </>
    )
  } else {
    // past due: the overdue invoice is the next payment; the renewal date is set again once it's paid
    body = (
      <>
        <p className="mb-1 text-[13px] leading-[18px] text-stone-600">Pay by</p>
        <BigDate iso={b.graceEnd} />
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-[14px] leading-5 text-stone-600"><B className="text-[20px] leading-7">{money(b.due.amount)}</B><span>overdue since {shortDate(b.failedOn)}</span></p>
        <div className="mt-6"><PeriodBar from={b.failedOn} to={b.graceEnd} on={on} delay={after(2)} words="Time to pay" right={<span><B>{b.daysLeft}</B> {b.daysLeft === 1 ? 'day' : 'days'} left</span>} /></div>
        <Pending as="p" n="Q6" className="mt-3 block text-[13px] leading-[18px] text-stone-500 text-pretty">Your renewal date is set again once it’s paid.</Pending>
      </>
    )
  }
  return (
    <section aria-labelledby="bill-next" className={`${card} flex h-full flex-col`}>
      <h2 id="bill-next" className={`${title} mb-3`}>Next payment</h2>
      {body}
      <div className="mt-6 flex flex-1 flex-col">{foot}</div>
    </section>
  )
}

// ---------------------------------------------------------------- Payment method
const Dot = ({ tone }) => <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${tone === 'red' ? 'bg-negative' : 'bg-[var(--ring-warn)]'}`} />
// no card to draw (none on file, or payments paused): a dashed outline the size of the card
const CardSlot = ({ children }) => <div aria-hidden className="grid aspect-[1.586] w-[184px] shrink-0 place-items-center rounded-[18px] border border-dashed border-[var(--color-line-strong)] text-[12px] leading-4 text-stone-500">{children}</div>
function PaymentMethod({ b, c, off }) {
  const [opening, setOpening] = useState(false)
  const update = () => { setOpening(true); setTimeout(() => navigate(`/plans/pay?kind=card&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  const added = (b.activity ?? []).find((a) => a.kind === 'card')
  let row
  if (c.member) {
    row = <><CardArt size="sm" /><div className="min-w-0 flex-1 basis-[120px]"><p className="text-[15px] leading-[22px] font-semibold text-stone-900">Card on file</p><p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 text-pretty">Only the account owner sees and changes it.</p></div></>
  } else if (c.paused) {
    row = <><CardSlot>Not available</CardSlot><p className="text-[14px] leading-5 text-stone-600 text-pretty">Card details aren’t available right now.</p></>
  } else if (c.state === 'loading') {
    row = <><Skeleton className="aspect-[1.586] w-[184px] shrink-0 !rounded-[18px]" /><div className="flex flex-col gap-2"><Skeleton className="h-5 w-24" /><Skeleton className="h-4 w-28" /></div></>
  } else if (c.state === 'error') {
    row = <InlineError onRetry={c.retry}>Card details couldn’t be loaded.</InlineError>
  } else if (c.none) {
    row = <><CardSlot>No card</CardSlot><div><p className="text-[15px] leading-[22px] font-semibold text-stone-900">No card on file</p><p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 text-pretty">Add one so your plan renews.</p></div></>
  } else {
    row = (
      <>
        <CardArt size="sm" last4={c.card.last4} exp={expShort(c.exp)} brand={c.card.brand.toLowerCase()} className="card-brand-in" />
        <div className="min-w-0 flex-1 basis-[120px]">
          <p className="text-[15px] leading-[22px] font-semibold text-stone-900 tabular-nums">{cardWords(c.card)}</p>
          {c.expiry === 'expired' ? <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-700"><Dot tone="red" />Expired. Update to keep your plan.</p>
            : c.expiry === 'expiring' ? <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-700"><Dot tone="amber" />Expires this month</p>
              : <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums">Expires {expLong(c.exp)}</p>}
          {added && <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums">Added {shortDate(added.date)}</p>}
        </div>
      </>
    )
  }
  return (
    <section aria-labelledby="bill-card" className={`${card} flex flex-col`} aria-busy={c.state === 'loading'}>
      <h2 id="bill-card" className={title}>Payment method</h2>
      <div className="mt-4 flex min-h-[106px] flex-wrap items-center gap-x-5 gap-y-3">{row}</div>
      {b.status === 'pastdue' && !c.member && !c.paused && c.state === 'ok' && !c.none && <p className="mt-3 flex items-center gap-1.5 text-[13px] leading-[18px] text-negative"><Dot tone="red" />Declined on {shortDate(b.failedOn)}. Update it, then pay.</p>}
      {!c.member && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Btn look="line" off={off ?? (c.paused ? NOT_NOW : null)} busy={opening} onClick={update} tip="Opens a secure page to change your card.">{c.none ? 'Add a card' : 'Update card'}</Btn>
          {b.status === 'active' && b.renews && c.state === 'ok' && !c.none && !c.paused && <span className="text-[13px] leading-[18px] text-stone-500">Next charged <DateTip iso={b.renews} /></span>}
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- Usage
// The sparkline: the meter's count at the end of each of the last 3 months, drawn against the plan's limit (the top
// edge, a dashed hairline), so a flat line near the top reads as "close to full". The line is graphite; the dots
// take the meter's tone. A stretched SVG for the line (a hairline that stays crisp), HTML dots so they stay round.
function Sparkline({ points, limit, tone, delay }) {
  const xs = points.map((_, i) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100))
  const ys = points.map((p) => 100 - Math.min(1, limit ? p.v / limit : 0) * 88 - 6)
  const d = xs.map((x, i) => `${i ? 'L' : 'M'}${x} ${ys[i]}`).join(' ')
  const dot = { ok: 'bg-ink', warn: 'bg-[var(--ring-warn)]', full: 'bg-[var(--ring-full)]' }[tone]
  return (
    <div className="mt-4 max-sm:mt-0">
      <div className="relative h-11">
        <span aria-hidden className="absolute inset-x-0 top-[6%] border-t border-dashed border-[var(--color-line-strong)]" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="spark-draw absolute inset-0 size-full overflow-visible" style={{ '--d': delay }}>
          <path d={d} fill="none" stroke="var(--bill-spark)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        {xs.map((x, i) => (
          <span key={i} aria-hidden className={`spark-dot absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface ${i === xs.length - 1 ? dot : 'bg-[var(--bill-spark)]'}`}
            style={{ left: `${x}%`, top: `${ys[i]}%`, '--d': `calc(${delay} + ${i * 80}ms)` }} />
        ))}
      </div>
      <p aria-hidden className="mt-1.5 flex justify-between text-[11px] leading-4 text-stone-500">{points.map((p) => <span key={p.month}>{monthName(p.month).slice(0, 3)}</span>)}</p>
    </div>
  )
}
// One meter: the ring (ink, amber from 80%, red from 95%), the count in use big and bold, the limit regular, how many
// are left, the sparkline and the change since the first month. A client never sees more in use than the limit. The
// whole meter opens the page where that count is managed.
function Meter({ m, i, on }) {
  const shown = Math.min(m.used, m.limit)
  const pct = m.limit ? shown / m.limit : 0
  const tone = ringTone(pct)
  const left = Math.max(0, m.limit - shown)
  const first = m.points[0]?.v ?? shown
  const delta = shown - Math.min(first, m.limit)
  const delay = `calc(${after(3)} + ${i * 60}ms)`
  return (
    <a href={m.href} onClick={(e) => { e.preventDefault(); navigate(m.href) }} aria-label={`${m.name}: ${shown} of ${m.limit} used. Open ${m.where}.`}
      className="lift flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-focus md:p-5">
      <div className="max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] max-sm:items-end max-sm:gap-5">
      <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[14px] leading-5 font-medium text-stone-700">{m.name}</p>
        <span className="flex" style={{ '--fill-delay': delay }}><UsageRing pct={on ? pct : 0} size={32} stroke={3.5} className="[&>circle+circle]:[transition-delay:var(--fill-delay)]" /></span>
      </div>
      <p className="mt-2 flex items-baseline gap-1 tabular-nums">
        <RollNumber value={on ? shown : 0} className="text-[36px] leading-10 font-bold tracking-[-0.03em] text-stone-900" />
        <span className="text-[15px] leading-[22px] text-stone-500">/ {m.limit}</span>
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-600">
        {tone !== 'ok' && <span aria-hidden className={`size-2 rounded-full ${tone === 'full' ? 'bg-[var(--ring-full)]' : 'bg-[var(--ring-warn)]'}`} />}
        {left === 0 ? 'None left' : <span><B>{left}</B> left</span>}
      </p>
      </div>
      <div>
      <Sparkline points={m.points} limit={m.limit} tone={tone} delay={delay} />
      <p className="mt-2 text-[12px] leading-4 text-stone-500 tabular-nums">{delta === 0 ? `No change since ${monthName(first ? m.points[0].month : TODAY).slice(0, 3)}` : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} since ${monthName(m.points[0].month).slice(0, 3)}`}</p>
      </div>
      </div>
    </a>
  )
}
// the next plan up in the same group, with a price (never Enterprise's "Talk to us")
const nextUp = (plan) => { const g = PLANS.filter((p) => p.group === plan.group); const i = g.findIndex((p) => p.id === plan.id); return g.slice(i + 1).find((p) => priceOf(p.id) != null && !p.custom) ?? null }
// the competitor slots (Billing round 3): one square per competitor the plan includes, each filled one carrying the
// tracked competitor's logo (SAMPLE TRACKED_COMPETITORS, billing/state.js), the free ones dashed. Growth's one free slot
// pulses once, slowly, when the section first comes into view.
function Slots({ plan, filled, pulse = false, delay = 0 }) {
  const n = plan.competitors ?? 0
  return (
    <div className="min-w-0">
      <p className="text-[12px] leading-4 text-stone-500 tabular-nums"><span className="font-semibold text-stone-900">{plan.name}</span> · {Math.min(filled.length, n)} of {n} competitors</p>
      <ul className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 32px))` }} aria-label={`${plan.name}: ${filled.slice(0, n).map((c) => c.name).join(', ')}${n > filled.length ? `, ${n - filled.length} free` : ''}`}>
        {Array.from({ length: n }, (_, i) => {
          const c = filled[i]
          return (
            <li key={i} className="slide-in" style={{ '--i': delay + i }} title={c?.name}>
              {c ? <SiteLogo domain={c.domain} name={c.name} className="aspect-square w-full rounded-lg" />
                : <span aria-hidden className={`b3-slot grid aspect-square w-full place-items-center rounded-lg border border-dashed border-[var(--color-line-strong)] ${pulse ? 'b3-slot-pulse' : ''}`} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
// plain: inside another card (the Overview's "Your plan in use"): no border or fill of its own
function Nudge({ b, m, off, plain = false }) {
  const up = nextUp(b.plan)
  const [busy, setBusy] = useState(false)
  const ref = useRef(null)
  const seen = useSeen(ref)
  if (!up) return null
  const key = m.key
  const go = () => { setBusy(true); setTimeout(() => navigate(`/plans/checkout?billing=live&sub=active&plan=${up.id}&from=${b.plan.id}`), 300) }
  // an upgrade starts today and costs only the difference for the rest of this period (owner, 2026-11-29)
  const today = dueToday(b.plan.id, up.id, b.renews ? daysUntil(b.renews) : 30, b.renews ? daysUntil(b.renews, addMonths(b.renews, -1)) : 30)
  const slots = plain && key === 'competitors'
  const tracked = TRACKED_COMPETITORS.slice(0, Math.min(m.used, b.plan.competitors))
  return (
    <div ref={ref} className={`flex flex-col gap-4 ${slots ? 'xl:flex-row xl:items-center xl:gap-8' : ''} ${plain ? '' : 'lift mt-3 rounded-xl border border-line bg-[var(--color-surface-raised)] p-4 md:px-5'}`} data-nudge data-seen={seen ? '' : undefined}>
      <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${slots ? 'max-sm:contents xl:contents' : ''}`}>
        <div className={`min-w-0 text-pretty ${slots ? 'xl:max-w-[400px] xl:flex-1' : ''}`}>
          <p className="flex items-center gap-2 text-[15px] leading-[22px] text-stone-900"><span aria-hidden className={`size-2 shrink-0 rounded-full ${ringTone(m.used / m.limit) === 'full' ? 'bg-[var(--ring-full)]' : 'bg-[var(--ring-warn)]'}`} /><span>You’re at <B>{Math.min(m.used, m.limit)} of {m.limit}</B> {m.name.toLowerCase()}. {up.name} gives you <B>{up[key]}</B>.</span></p>
          <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums">{up.name} is <B className="!font-semibold !text-stone-700">{money(priceOf(up.id))}</B>/mo. Upgrading today costs <B className="!font-semibold !text-stone-700">{money(today)}</B> for the rest of this month.</p>
        </div>
        <Btn look="line" off={off} busy={busy} onClick={go} className={`shrink-0 ${slots ? 'max-sm:order-last xl:order-last xl:ml-auto' : ''}`}>Upgrade to {up.name}</Btn>
      </div>
      {slots && (
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
          <Slots plan={b.plan} filled={tracked} pulse={seen} />
          <ArrowRight size={16} aria-hidden className="hidden shrink-0 text-stone-400 sm:mb-2 sm:block" />
          <Slots plan={up} filled={tracked} delay={6} />
        </div>
      )}
    </div>
  )
}
// the three meters, and the fullest one when it's past 80% while the plan is active with nothing scheduled (the nudge)
function metersOf(b) {
  const u = promptUsage()
  const usage = b.usage ?? {}
  const hist = b.usageHistory ?? []
  const pts = (k, now) => hist.map((h, i) => ({ month: h.month, v: i === hist.length - 1 ? now : h[k] }))
  const meters = [
    { key: 'prompts', name: 'Prompts', used: u.used, limit: u.limit, points: pts('prompts', u.real), href: '/tracker', where: 'Prompt Hub' },
    { key: 'competitors', name: 'Competitors', used: usage.competitors ?? 0, limit: b.plan.competitors, points: pts('competitors', usage.competitors ?? 0), href: '/brands', where: 'Brand Setup' },
    { key: 'logins', name: 'Logins', used: usage.logins ?? 0, limit: b.plan.logins, points: pts('logins', usage.logins ?? 0), href: '/team', where: 'Team' },
  ]
  const top = [...meters].sort((a, z) => z.used / z.limit - a.used / a.limit)[0]
  return { meters, top, nudge: b.status === 'active' && !b.scheduled && top.used / top.limit >= 0.8 }
}
function Usage({ b, on, off }) {
  const params = useParams()
  const { meters, top, nudge } = metersOf(b)
  const err = params.get('meters') === 'error'
  return (
    <section aria-labelledby="bill-usage" className={`${card} h-full`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="bill-usage" className={title}>Your limits</h2>
        <p className="text-[13px] leading-[18px] text-stone-500">The last 6 months · prompts are counted across all your brands</p>
      </div>
      {err ? <InlineError className="mt-4" onRetry={() => setParams({ meters: null })}>Usage couldn’t be loaded.</InlineError> : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{meters.map((m, i) => <Meter key={m.key} m={m} i={i} on={on} />)}</div>
          {nudge && <Nudge b={b} m={top} off={off} />}
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- Spend and invoices
// The last 6 invoices as monthly bars, oldest on the left: past ones graphite, the newest ink. An overdue, void or
// refunded invoice is an outline (nothing was collected); overdue has the red dot by its month.
function SpendChart({ invoices, on }) {
  const six = invoices.slice(0, 6).reverse()
  const max = Math.max(...six.map((i) => i.amount), 1)
  const paid = six.filter((i) => i.status === 'Paid')
  const total = paid.reduce((s, i) => s + i.amount, 0)
  const from = six[0]?.date
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className={label}>Paid in the last {six.length === 1 ? 'invoice' : `${six.length} invoices`}</p>
          <p className="mt-1 text-[40px] leading-[44px] font-bold tracking-[-0.03em] text-stone-900"><RollNumber value={on ? total : 0} duration={900} format={money} /></p>
        </div>
        {paid.length > 0 && <p className="text-[13px] leading-[18px] text-stone-600 tabular-nums">Since {monthName(from).slice(0, 3)} {from.slice(0, 4)} · <B>{money(Math.round(total / paid.length))}</B> a month on average</p>}
      </div>
      <ol className="mt-5 grid h-[176px] items-end gap-3" style={{ gridTemplateColumns: `repeat(${six.length}, minmax(0, 1fr))` }} aria-label="Spend by invoice">
        {six.map((inv, i) => {
          const newest = i === six.length - 1
          const hollow = inv.status !== 'Paid'
          const h = Math.max(6, (inv.amount / max) * 96)
          return (
            <li key={inv.number} className="group/bar flex h-full flex-col items-center justify-end" aria-label={`${monthName(inv.date)} ${inv.date.slice(0, 4)}: ${money(inv.amount)}, ${inv.status.toLowerCase()}`}>
              <span className={`mb-1.5 text-[12px] leading-4 tabular-nums ${newest ? 'font-semibold text-stone-900' : 'text-stone-500'} ${inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''}`}>{money(inv.amount)}</span>
              <span className="flex w-full max-w-[56px] justify-center" style={{ height: h }}>
                <span className={`bar-rise block size-full rounded-t-md transition-colors duration-150 ${hollow ? 'border border-b-0 border-dashed border-[var(--color-line-strong)]' : newest ? 'bg-ink' : 'bg-[var(--bill-bar)] group-hover/bar:bg-[var(--bill-bar-hover)]'}`}
                  style={{ '--i': i, '--d': after(5) }} />
              </span>
              <span className="mt-2 flex w-full items-center justify-center gap-1.5 border-t border-line pt-2 text-[12px] leading-4 text-stone-600">
                {inv.status === 'Overdue' && <span aria-hidden className="size-1.5 rounded-full bg-negative" />}
                {monthName(inv.date).slice(0, 3)}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

// ---------------------------------------------------------------- Activity
// What happened on the account, newest first: payments, a failed payment, plan changes, a scheduled change, card
// updates, a cancellation. A team member never sees a card's brand or digits here either.
const rank = (name) => PLANS.findIndex((p) => p.name === name)
function words(a, member) {
  const cardW = (cd) => (member ? null : cardWords(cd))
  switch (a.kind) {
    case 'payment': return { what: a.returned ? <Pending n="decision C">Payment returned</Pending> : 'Payment received', detail: [money(a.amount), cardW(a.card), a.number], dot: 'ink' }
    case 'failed': return { what: 'Payment failed', detail: [money(a.amount), member ? 'Declined' : `${cardWords(a.card)} declined`, a.number], dot: 'red' }
    case 'plan': return !a.from ? { what: <>Subscribed to <B>{a.to}</B></>, detail: ['The first plan'], dot: 'ring' }
      : { what: <>{rank(a.to) > rank(a.from) ? 'Upgraded' : 'Switched'} to <B>{a.to}</B></>, detail: [`From ${a.from}`], dot: 'ring' }
    case 'scheduled': return { what: <>Switch to <B>{a.to}</B> scheduled</>, detail: [`Starts ${shortDate(a.starts)}`], dot: 'ring' }
    case 'card': return { what: 'Card updated', detail: member ? ['Card on file replaced'] : [`${cardWords(a.from)} → ${cardWords(a.to)}`], dot: 'hollow' }
    case 'cancel': return { what: 'Plan cancelled', detail: [`Ends ${shortDate(a.ends)}`], dot: 'ring' }
    case 'ended': return { what: <><B>{a.plan}</B> ended</>, detail: [], dot: 'ring' }
    case 'resumed': return { what: 'Plan resumed', detail: [], dot: 'ring' }
    default: return { what: a.kind, detail: [], dot: 'hollow' }
  }
}
const DOT = { ink: 'bg-ink', red: 'bg-negative', ring: 'border-2 border-ink bg-surface', hollow: 'border-2 border-stone-400 bg-surface' }
function Activity({ b, on }) {
  const params = useParams()
  const [all, setAll] = useState(false)
  const list = b.activity ?? []
  const shown = all ? list : list.slice(0, 9)
  const member = b.who === 'member'
  const err = params.get('activity') === 'error'
  const paid = list.filter((a) => a.kind === 'payment' && !a.returned)
  return (
    <section aria-labelledby="bill-activity" className={`${card} flex h-full flex-col`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="bill-activity" className={title}>Activity</h2>
        {!err && list.length > 0 && <span className="text-[13px] leading-[18px] text-stone-500 tabular-nums">{list.length} events</span>}
      </div>
      {err ? <InlineError className="mt-4" onRetry={() => setParams({ activity: null })}>Activity couldn’t be loaded.</InlineError>
        : !list.length ? <p className="mt-4 text-[14px] leading-5 text-stone-600">Nothing yet.</p> : (
          <ol className="relative mt-4">
            {/* the line behind the dots */}
            <span aria-hidden className="tl-grow absolute bottom-4 left-[5px] top-2 w-px bg-[var(--color-line)]" style={{ '--d': after(6) }} />
            {shown.map((a, i) => {
              const w = words(a, member)
              const detail = w.detail.filter(Boolean)
              return (
                <li key={`${a.date}-${a.kind}-${i}`} className="relative flex gap-4 pb-4 last:pb-0">
                  <span aria-hidden className={`spark-dot relative z-[1] mt-[5px] size-[11px] shrink-0 rounded-full ${DOT[w.dot]}`} style={{ '--d': `calc(${after(6)} - 400ms + ${i * 60}ms)` }} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-3 text-[14px] leading-5 text-stone-900">
                      <span className="min-w-0">{w.what}</span>
                      <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums">{shortDate(a.date)}</span>
                    </p>
                    {detail.length > 0 && <p className="mt-0.5 truncate text-[13px] leading-[18px] text-stone-500 tabular-nums">{detail.join(' · ')}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      {!err && list.length > 9 && <TextLink className="mt-3 self-start" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</TextLink>}
      {/* the totals the timeline adds up to (from the same events) */}
      {!err && paid.length > 0 && (
        <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-[var(--div)] pt-4">
          <div><dt className={label}>Payments</dt><dd className="mt-1 text-[20px] leading-7 font-bold tracking-[-0.02em] text-stone-900 tabular-nums"><RollNumber value={on ? paid.length : 0} /></dd></div>
          <div><dt className={label}>Failed</dt><dd className="mt-1 text-[20px] leading-7 font-bold tracking-[-0.02em] text-stone-900 tabular-nums">{list.filter((a) => a.kind === 'failed').length}</dd></div>
          <div><dt className={label}>Plan changes</dt><dd className="mt-1 text-[20px] leading-7 font-bold tracking-[-0.02em] text-stone-900 tabular-nums">{list.filter((a) => a.kind === 'plan' && a.from).length}</dd></div>
        </dl>
      )}
    </section>
  )
}

// The Overview's short activity (Billing round 3), under the chart: the newest payment (or failed payment), the newest
// card change, every plan change, a scheduled change or a cancellation; at most 5, newest first, each with its icon.
// The whole list is on Payment method.
function iconOf(a) {
  if (a.kind === 'plan') return !a.from ? Flag : rank(a.to) > rank(a.from) ? ArrowUpRight : ArrowDownRight
  return { payment: Receipt, failed: CircleAlert, scheduled: CalendarClock, card: CreditCard, cancel: CircleSlash, ended: CircleSlash, resumed: RotateCcw }[a.kind] ?? Receipt
}
function RecentActivity({ b }) {
  const params = useParams()
  const member = b.who === 'member'
  const once = new Set()
  const list = (b.activity ?? []).filter((a) => {
    const k = a.kind === 'failed' ? 'payment' : a.kind
    if (k === 'payment' || k === 'card') { if (once.has(k)) return false; once.add(k) }
    return true
  }).slice(0, 5)
  if (params.get('activity') === 'error') return <><h3 className={title}>Recent activity</h3><InlineError className="mt-3" onRetry={() => setParams({ activity: null })}>Activity couldn’t be loaded.</InlineError></>
  if (!list.length) return null
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={title}>Recent activity</h3>
        <TextLink onClick={() => setParams({ view: 'card' })}>All activity</TextLink>
      </div>
      <ol className="relative mt-4">
        <span aria-hidden className="tl-grow absolute bottom-3 left-[13px] top-3 w-px bg-[var(--color-line)]" style={{ '--d': after(4) }} />
        {list.map((a, i) => {
          const w = words(a, member)
          const Icon = iconOf(a)
          const detail = w.detail.filter(Boolean)
          return (
            <li key={`${a.date}-${a.kind}-${i}`} className="slide-in relative flex gap-3 pb-3.5 last:pb-0" style={{ '--i': i + 8 }}>
              <span aria-hidden className={`relative z-[1] grid size-7 shrink-0 place-items-center rounded-full border border-line bg-surface ${a.kind === 'failed' ? 'text-negative' : 'text-stone-700'}`}><Icon size={14} strokeWidth={2} /></span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="flex items-baseline justify-between gap-3 text-[14px] leading-5 text-stone-900">
                  <span className="min-w-0">{w.what}</span>
                  <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums">{shortDate(a.date)}</span>
                </p>
                {detail.length > 0 && <p className="mt-0.5 truncate text-[13px] leading-[18px] text-stone-500 tabular-nums">{detail.join(' · ')}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}

// ---------------------------------------------------------------- Cancel plan (a quiet row at the end)
function CancelRow({ b, off }) {
  const now = b.status === 'pastdue'
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--div)] px-1 pt-4 text-[13px] leading-[18px] text-stone-500">
      {off ? <Btn look="quiet" size="sm" off={off} className="!px-2">Cancel plan</Btn>
        : <button type="button" onClick={() => setParams({ cancel: '1' })} className="rounded font-medium text-stone-600 underline-offset-2 outline-none hover:text-stone-900 hover:underline focus-visible:ring-2 focus-visible:ring-focus">Cancel plan</button>}
      <span className="text-pretty">{now ? 'Your plan ends right away and the overdue invoice is cancelled.' : <>You keep access until <DateTip iso={b.renews} />. Your invoices stay available.</>}</span>
    </div>
  )
}

// ---------------------------------------------------------------- ended (screen 6): the ended hero and "Your data"
function EndedHero({ b, off }) {
  const p = b.plan.name
  const why = {
    nonpay: <>We couldn’t collect your {monthName('2026-12-27')} payment, so {p} ended on <DateTip iso={b.endedOn} bold />. The unpaid invoice was cancelled.</>,
    cancel: <>You cancelled {p}. It ended on <DateTip iso={b.endedOn} bold />.</>,
    refund: <Pending n="decision C">{p} ended on <DateTip iso={b.endedOn} bold /> after the last payment was returned.</Pending>,
  }[b.endedWhy]
  const paused = b.seller === 'paused'
  return (
    <section aria-labelledby="bill-ended" className={`${hero} flex h-full flex-col`}>
      <div className="flex-1 p-6 md:p-8">
      <p className={label}>Your plan</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="bill-ended" className="text-[48px] leading-[48px] font-bold tracking-[-0.04em] text-stone-900 md:text-display">{p}</h2>
        <SubStatus b={b} />
      </div>
      <div className="mt-5 flex max-w-[560px] flex-col gap-1.5 text-[15px] leading-[22px] text-stone-600 text-pretty">
        <p>{why}</p>
        <p>Your invoices stay available here.</p>
        {paused && <p>Online payment isn’t available right now. Talk to us and we’ll set up your plan.</p>}
        {b.who === 'member' && <p>Ask the account owner to subscribe again.</p>}
        {off && b.who !== 'member' && <p className="text-stone-500">Viewing as a client.</p>}
      </div>
      {b.who !== 'member' && (
        <div className="mt-6 flex flex-wrap gap-2">
          {paused ? <Btn look="ink" size="lg">Talk to us</Btn> : <Btn look="ink" size="lg" off={off} onClick={() => setParams({ tab: 'plans' })}>Subscribe again</Btn>}
          {!paused && (b.endedWhy === 'refund' || b.pastKept) && <Btn look="line" size="lg">Talk to us</Btn>}
        </div>
      )}
      </div>
      {/* what the plan gave (the same strip as the live hero): what subscribing again brings back */}
      <Features b={b} ended />
    </section>
  )
}
function YourData({ b }) {
  return (
    <section aria-labelledby="bill-data" className={`${card} flex h-full flex-col`}>
      <h2 id="bill-data" className={`${title} mb-3`}>Your data</h2>
      <p className="mb-1 text-[13px] leading-[18px] text-stone-600">Kept until</p>
      <BigDate iso={b.keptUntil} muted={b.pastKept} />
      {/* the 90-day date is recorded only; nothing is deleted automatically: "kept until", never "will be deleted on" */}
      <Pending as="p" n="decision 12" className="mt-3 block text-[14px] leading-5 text-stone-600 text-pretty">{b.pastKept
        ? <>Your dashboard was kept until then. Talk to us if you need it back.</>
        : <>Your dashboard and history are kept until then. Subscribe before then to pick up where you left off.</>}</Pending>
      <div className="mt-auto pt-5 text-[13px] leading-[18px] text-stone-500"><p>Ended <B className="!font-semibold">{shortDate(b.endedOn)}</B> · {b.invoices.length} invoices kept for good</p></div>
    </section>
  )
}

// ---------------------------------------------------------------- dialogs
// Change plan: a Modal with two steps (pick → confirm), the step motion between them. A change always starts at the
// next renewal, with no part charge (pending decision 9).
function ChangePlan({ b }) {
  const params = useParams()
  const id = params.get('change')
  const open = Boolean(id)
  const picked = PLANS.find((p) => p.id === id) ?? null
  const u = promptUsage()
  const close = () => setParams({ change: null })
  const options = PLANS.filter((p) => p.group === b.plan.group && priceOf(p.id) != null)
  const over = picked && u.real > picked.prompts
  // owner, 2026-11-29: an upgrade starts today and charges only the prorated difference; a downgrade starts at the
  // renewal with no charge today
  const upgrade = picked && rank(picked.name) > rank(b.plan.name)
  const due = picked && b.renews ? dueToday(b.plan.id, picked.id, daysUntil(b.renews), daysUntil(b.renews, addMonths(b.renews, -1))) : 0
  return (
    <Modal open={open} onClose={close} size={picked ? 'md' : 'lg'} stepKey={picked ? 'confirm' : 'pick'}
      title={picked ? `${upgrade ? 'Upgrade' : 'Switch'} to ${picked.name}?` : 'Change plan'}
      footer={picked ? (
        <>
          <Btn look="quiet" onClick={() => setParams({ change: 'pick' })}>Back</Btn>
          {upgrade
            ? <Btn look="ink" onClick={() => navigate(`/plans/checkout?billing=live&sub=active&plan=${picked.id}&from=${b.plan.id}`)}>Continue to payment</Btn>
            : <Btn look="ink" onClick={() => setParams(params.get('save') === 'fail' ? { change: null } : { change: null, sub: 'scheduled', msg: 'scheduled' })}>Schedule change</Btn>}
        </>
      ) : <Btn look="quiet" onClick={close}>Close</Btn>}>
      {picked ? (
        <div className="flex flex-col gap-3 text-[14px] leading-5 text-stone-700 text-pretty">
          {upgrade
            ? <p><B>{picked.name}</B> starts today. Due today <B>{money(due)}</B>, prorated for the rest of this month · Renews <B>{shortDate(b.renews)}</B> at <B>{money(priceOf(picked.id))}</B>.</p>
            : <Pending as="p" n="decision 9">Starts <B>{shortDate(b.renews)}</B> · no charge today. Until then you stay on {b.plan.name}; from {shortDate(b.renews)} you pay <B>{money(priceOf(picked.id))}</B> per month.</Pending>}
          {/* over the new plan's limits: a sentence about the new plan, never a "used of limit" pair (open conflict 5) */}
          {over && !upgrade && (
            <Pending as="p" n="Q7 · conflict 5" className="rounded-xl bg-tint px-4 py-3">
              You’re using more than {picked.name} includes: <B>{u.real}</B> prompts ({picked.name} has <B>{picked.prompts}</B>). Nothing is removed. From {shortDate(b.renews)} you won’t be able to add more until you’re under the limit.
            </Pending>
          )}
          {b.scheduled && b.scheduled.plan.id === picked.id && <p className="text-stone-600">This change is already scheduled. <TextLink onClick={() => setParams({ change: null, sub: 'active', msg: 'withdrawn' })}>Withdraw</TextLink></p>}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {options.map((p) => {
            const mine = p.id === b.plan.id
            return (
              <li key={p.id}>
                <button type="button" disabled={mine} onClick={() => setParams({ change: p.id })}
                  className={`flex h-full w-full flex-col rounded-xl border border-line bg-surface p-4 text-left outline-none transition-[border-color] duration-150 hover:border-ink focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:hover:border-line ${mine ? '' : 'lift'}`}>
                  <span className="flex items-center gap-2"><span className="text-[15px] leading-5 font-semibold text-stone-900">{p.name}</span>{mine && <StatusPill>Your plan</StatusPill>}</span>
                  <span className="mt-1.5 text-[14px] leading-5 text-stone-600"><PerMonth amount={priceOf(p.id)} /></span>
                  <span className="mt-2 flex flex-col text-[13px] leading-[18px] text-stone-600 tabular-nums"><span><B>{p.prompts}</B> prompts</span><span><B>{p.competitors}</B> competitors</span><span><B>{p.logins}</B> logins</span></span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}

function CancelPlan({ b }) {
  const params = useParams()
  const open = params.get('cancel') === '1'
  const close = () => setParams({ cancel: null })
  const now = b.status === 'pastdue'
  return (
    <Modal open={open} onClose={close} title="Cancel your plan?"
      footer={(
        <>
          <Btn look="quiet" onClick={close}>Keep my plan</Btn>
          {/* ink, not red */}
          <Btn look="ink" onClick={() => setParams(now ? { cancel: null, sub: 'ended', ended: 'cancel', tab: 'billing', days: null } : { cancel: null, sub: 'cancelling', msg: 'cancelled' })}>{now ? 'Cancel plan now' : 'Cancel plan'}</Btn>
        </>
      )}>
      <div className="flex flex-col gap-2 text-[14px] leading-5 text-stone-700 text-pretty">
        {now
          ? <p>Your plan ends <B>now</B>. The overdue invoice is cancelled and you won’t be charged for it. <Pending n="decision 12">Your dashboard is kept for 90 days</Pending> and your invoices stay available.</p>
          : <p>You keep everything until <B>{shortDate(b.renews)}</B>. After that: scans stop, <Pending n="decision 12">your dashboard is kept for 90 days</Pending>, and your invoices stay available. You can resume any time before {shortDate(b.renews)}.</p>}
        {b.scheduled && <p>Your switch to {b.scheduled.plan.name} is withdrawn too.</p>}
        {b.seller === 'paused' && <Pending as="p" n="owner sign-off" className="text-stone-600">We’ve received your cancellation. We’ll confirm it by email as soon as it’s in place.</Pending>}
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- Spend (the Invoices tab)
function SpendCard({ b, on }) {
  const params = useParams()
  const err = params.get('invoices') === 'error'
  if (err || !b.invoices.length) return null // the table below says it once
  return <section aria-label="Spend" className={card}><SpendChart invoices={b.invoices} on={on} /></section>
}

// ---------------------------------------------------------------- the header (Walbox: breadcrumb, title, one line, actions)
// The one line: the plan · the price · what happens next, by state
function OneLine({ b }) {
  const price = <Pending n="decision 6"><B className="!font-semibold">{money(b.price)}</B>/mo</Pending>
  const bits = b.status === 'ended' ? [<>ended <B className="!font-semibold">{shortDate(b.endedOn)}</B></>]
    : b.status === 'pastdue' ? [price, <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-negative" />payment overdue</span>]
      : b.status === 'cancelling' ? [price, <>ends <B className="!font-semibold">{shortDate(b.paidThrough)}</B></>]
        : b.scheduled ? [price, <Pending n="decision 9">{b.scheduled.plan.name} from <B className="!font-semibold">{shortDate(b.scheduled.starts)}</B></Pending>]
          : [price, <>renews <B className="!font-semibold">{shortDate(b.renews)}</B></>]
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[14px] leading-5 text-stone-600 tabular-nums lg:text-[15px] lg:leading-[22px]">
      <span className="font-semibold text-stone-900">{b.plan.name}</span>
      {bits.map((x, i) => <span key={i} className="contents"><span aria-hidden className="text-stone-400">·</span><span>{x}</span></span>)}
    </p>
  )
}

// The header's buttons, by state. The page's one black button lives here, except when a scheduled change's Withdraw
// (the banner) or the ended card's Subscribe again holds it.
function HeaderActions({ b, off, dead }) {
  const [confirm, setConfirm] = useState(null)
  const [opening, setOpening] = useState(false)
  const paused = b.seller === 'paused'
  const offAll = off ?? (dead ? MEMBER_OFF : null)
  const changeOff = offAll ?? (paused ? NOT_NOW : b.status === 'pastdue' ? 'Pay the overdue invoice to switch plans.' : null)
  const leave = () => { setOpening(true); setTimeout(() => navigate(`/plans/pay?kind=invoice&plan=${b.plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  if (b.status === 'ended') return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {b.status === 'active' && !b.scheduled && <Btn look="quiet" size="lg" onClick={() => setParams({ tab: 'plans', view: null })}>Compare plans</Btn>}
      {b.status === 'cancelling' && <Btn look="quiet" size="lg" onClick={() => setParams({ tab: 'plans', view: null })}>Compare plans</Btn>}
      {b.status === 'active' && <Btn look={b.scheduled ? 'line' : 'ink'} size="lg" off={changeOff} onClick={() => setParams({ change: b.scheduled?.plan.id ?? 'pick' })}>Change plan</Btn>}
      {b.status === 'cancelling' && <Btn look="ink" size="lg" off={offAll} onClick={(e) => setConfirm(e.currentTarget)}>Resume plan</Btn>}
      {b.status === 'pastdue' && (
        <>
          <Btn look="line" size="lg" off={changeOff} onClick={() => setParams({ change: 'pick' })}>Change plan</Btn>
          <Btn look="ink" size="lg" off={offAll ?? (paused ? NOT_NOW : null)} busy={opening} onClick={leave}>Pay {money(b.due.amount)} now</Btn>
        </>
      )}
      {confirm && (
        <ConfirmPopover anchor={confirm} title={`Resume ${b.plan.name}?`} body={`It renews ${shortDate(b.paidThrough)} at ${money(b.price)} per month.`} confirmLabel="Resume plan" cancelLabel="Not now"
          onConfirm={() => { setConfirm(null); setParams({ sub: 'active', msg: 'resumed' }) }} onCancel={() => setConfirm(null)} />
      )}
    </div>
  )
}

// The Plans / Billing switch (owner: keep it reachable): Walbox's breadcrumb pill, "Plans" a link back to the Plans
// tab. The bell sits across from it.
function BillingHeader({ b, bell, testMode, off, dead, loading }) {
  const params = useParams()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-1 text-[13px] leading-[18px]">
          <button type="button" onClick={() => setParams({ tab: 'plans', view: null, msg: null })} className="rounded-md px-2 py-1 text-stone-500 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">Plans</button>
          <span aria-hidden className="text-stone-400">/</span>
          <span aria-current="page" className="px-2 font-medium text-stone-900">Billing</span>
        </nav>
        {bell}
      </div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="min-w-0">
          <h1 id="billing-first" tabIndex={-1} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[28px] leading-8 font-semibold tracking-[-0.025em] text-stone-900 outline-none lg:text-headline">
            Billing
            {testMode && <span className="tracking-normal"><StatusPill>Test mode</StatusPill></span>}
          </h1>
          {loading ? <Skeleton className="mt-2.5 h-5 w-72 max-w-full" /> : <OneLine b={b} />}
          {b.who === 'viewas' && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">Viewing as a client, so the plan can’t be changed here.</p>}
          {dead && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">Only the account owner can manage billing. You can read everything here and download invoices.</p>}
          {params.get('save') === 'fail' && !params.get('change') && <InlineError className="mt-2" onRetry={() => setParams({ save: null })}>Couldn’t save that change. Nothing was changed.</InlineError>}
        </div>
        {!loading && <HeaderActions b={b} off={off} dead={dead} />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- the tab
// Sub-tabs (?view=): Overview · Usage · Invoices · Payment method. Ended: Overview · Invoices (no usage or card left).
const VIEWS = [['overview', 'Overview'], ['usage', 'Usage'], ['invoices', 'Invoices'], ['card', 'Payment method']]
export default function BillingTab({ b, bell = null, testMode = false, notice = null }) {
  const params = useParams()
  const show = params.get('show')
  const off = b.who === 'viewas' ? whyOff(b) : b.who === 'member' ? MEMBER_OFF : null
  const viewOff = b.who === 'viewas' ? off : null
  const dead = b.who === 'member'
  const c = useCardOnFile(b)
  const on = useFillIn()
  const u = promptUsage()
  const ended = b.status === 'ended'
  const views = ended ? VIEWS.filter(([v]) => v === 'overview' || v === 'invoices') : VIEWS
  const view = views.some(([v]) => v === params.get('view')) ? params.get('view') : 'overview'
  const usageOff = off ?? (b.seller === 'paused' ? NOT_NOW : null)
  const { top, nudge } = metersOf(b)

  let body
  if (show === 'loading') body = view === 'overview' ? <OverviewLoading /> : <div aria-busy="true" aria-label="Loading your billing details" className="flex flex-col gap-4"><Skeleton className="h-[240px] !rounded-2xl" /><Skeleton className="h-[320px] !rounded-2xl" /></div>
  else if (show === 'error') body = <section className={card}><InlineError onRetry={() => setParams({ show: null })}>Your billing details couldn’t be loaded.</InlineError></section>
  else if (view === 'usage') {
    body = (
      <>
        <div {...at(1)}><Usage b={b} on={on} off={usageOff} /></div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div {...at(2)}><TopicList u={u} on={on} /></div>
          <div {...at(3)}><MonthTable b={b} u={u} /></div>
        </div>
      </>
    )
  } else if (view === 'invoices') {
    body = (
      <>
        <div {...at(1)}><SpendCard b={b} on={on} /></div>
        <div {...at(2)}><InvoiceTable b={b} off={off} heading="Invoices" /></div>
      </>
    )
  } else if (view === 'card') {
    body = (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <div {...at(1)}><PaymentMethod b={b} c={c} off={viewOff} /></div>
          <div {...at(2)}><NextPayment b={b} c={c} on={on} /></div>
        </div>
        <div {...at(3)} className="enter flex"><div className="flex-1"><Activity b={b} on={on} /></div></div>
      </div>
    )
  } else if (ended) {
    body = (
      <>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div {...at(1)}><EndedHero b={b} off={off} /></div>
          <div {...at(2)}><YourData b={b} /></div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div {...at(3)}><InvoiceTable b={b} off={off} heading="Invoices" /></div>
          <div {...at(4)}><Activity b={b} on={on} /></div>
        </div>
      </>
    )
  } else {
    body = (
      <>
        {b.scheduled && <div {...at(1)}><ScheduledBanner b={b} off={off} /></div>}
        <div {...at(1)}><KpiStrip b={b} c={c} u={u} on={on} /></div>
        <div {...at(2)}><UsageHero b={b} u={u} on={on} nudge={nudge ? <Nudge b={b} m={top} off={usageOff} plain /> : null} timeline={<RecentActivity b={b} />} /></div>
        <div {...at(3)}><InvoiceTable b={b} off={off} limit={4} /></div>
        {b.status !== 'cancelling' && <div {...at(4)}><CancelRow b={b} off={off} /></div>}
      </>
    )
  }
  return (
    <>
      <div {...at(0)}><BillingHeader b={b} bell={bell} testMode={testMode} off={viewOff} dead={dead} loading={show === 'loading'} /></div>
      <div {...at(0)}>
        <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Tabs id="bill-view" label="Billing" value={view} onChange={(v) => setParams({ view: v === 'overview' ? null : v, msg: null })} tabs={views} />
        </div>
      </div>
      {notice}
      <div key={view} id="bill-view-panel" role="tabpanel" aria-labelledby={`bill-view-tab-${view}`} className="modal-step flex flex-col gap-4">{body}</div>
      {!ended && b.canAct && <ChangePlan b={b} />}
      {!ended && b.canAct && <CancelPlan b={b} />}
    </>
  )
}
