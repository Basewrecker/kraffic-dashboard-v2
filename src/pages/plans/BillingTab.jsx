import { useEffect, useState } from 'react'
import { AlertCircle, Ban, Landmark } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import { MenuSelect } from '../../components/ui/MenuSelect'
import ConfirmPopover from '../../components/prompts/ConfirmPopover'
import { PlatformIcon } from '../../components/dashboard/icons'
import { useToast } from '../../components/dashboard/overlays'
import { navigate } from '../../router'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { PLANS } from '../../plan/catalog.js'
import { promptUsage } from '../../plan/plan.js'
import { reducedMotion } from '../../lib/motionTokens'
import { TODAY, addMonths, daysUntil, fullDate, money, monthName, shortDate } from '../../billing/format.js'
import { WORKSPACE, billingView, dueToday, priceOf, whyOff } from '../../billing/state.js'
import { B, Btn, DateTip, InlineError, Pending, PerMonth, StatusPill, SubStatus, Tabs, TextLink } from '../../billing/ui.jsx'
import { Calm } from './checkout/Done'
import { Banner, BillingLoading, CARD, IntroCtx, PAD, T, TierMark, ToastCtx, tierSoft, useEnter } from './BillingParts'
import { Hero, HistoryChart, LatestInvoice, UsageSummary } from './BillingOverview'
import { LimitsTable, MonthTable, Topics } from './BillingUsage'
import { InvoiceDrawer, InvoiceTable } from './BillingInvoices'
import { Activity, BillingDetails, CardDialog, PaymentMethod, expEnd } from './BillingPayment'


// Screen 4. Manage subscription: the "Billing" tab of the Plans page (/plans?tab=billing). Not a page of its own: it
// exists once the client has a subscription (active, cancelling, past due, ended).
// Billing page rebuild (owner, 2026-11-29: "It reads like a placeholder: same numbers repeated, greys only, no
// interaction, inconsistent data. Rebuild all 4 tabs."). Its own header: a "Plans / Billing" breadcrumb (the way back
// to the Plans tab), "Billing" with room above one plain line, the state's buttons on the right; then sub-tabs
// (?view=), the ink underline sliding from one to the next:
//   Overview           the hero (the Done screen's plan card · the next charge, the card on file, the period, the last
//                      plan change), the limits strip, one chart (Prompts / Spend), the latest invoice (BillingOverview)
//   Usage              the limits table, prompts by topic with a monthly mini-chart, month by month (BillingUsage)
//   Invoices           the pinned upcoming invoice, the history, a receipt drawer (BillingInvoices)
//   Payment & details  the card and a backup method, billing details edited in place, the activity (BillingPayment;
//                      ?view=card, as before)
// One data story on every tab (billing/state.js): Jun 27 Visibility → Aug 27 Growth → Nov 29 Authority (INV-0007,
// $2,333.33 prorated); today is Nov 29, day 3 of the Nov 27 → Dec 27 period; next charge Dec 27, $6,000.
// Type: the Sentiment / Trends / Fact Check tokens (BillingParts T). Colour: only with a meaning (BillingParts TONE,
// InvPill): green = paid or under a limit, amber = 75–90% of a limit, red = failed or 90% and over.
// A scheduled change puts its banner above the hero. Ended: Overview (the ended card, "Your data", invoices,
// activity) and Invoices. 390: one column.
// Motion, once, on the first load only (BillingParts IntroCtx): blocks rise 60ms apart, numbers count up, meters and
// bars fill. A tab opened after that shows its final state; only the underline moves. Reduced motion: no movement.
// Who: the owner does everything; a team member reads (and sees "Card on file", no brand or digits, here and in the
// activity); an admin viewing as a client reads. For both every money action is disabled with its reason in the dark
// tip. Both can download invoices.
// Previews: ?show=loading|error (the whole tab) · ?card=loading|error|none|expired|expiring (the card on file, read
// live each time the tab opens, so it loads and fails on its own) · ?invoices=none|many|error · ?meters=error ·
// ?activity=error · ?dl=fail · ?save=fail · ?change=pick|<plan> · ?cancel=1 · ?usage=warn|near · ?inv=<number>|upcoming
// · ?now=growth (the account before the Nov 29 upgrade)
// ROUND 7 (owner, 2026-11-30: "it still looks like a template … Rebuild all 4 tabs to a finished, premium standard").
// What changed in this file: no line under the title (as on Plans); the sub-tab is in ?tab= (usage | invoices |
// payment; ?tab=billing is the Overview; the older ?view= links still open their tab); a tab's content fades in place;
// one designed notice per state above the Overview (payment processing, payment failed, a scheduled downgrade with
// "Keep <plan>", cancelled with "Keep my plan"); the payment provider's card dialog (?pay=card|backup, a mock); the
// page's toast; a mock-only "Demo state" menu beside the bell that switches between the states.
// Sections sit on the page as on Sentiment and Trends; only the hero (and the card on file) is a surface.
const NOT_NOW = 'Not available right now. Try again later.'
const MEMBER_OFF = 'Only the account owner can manage billing.'
// surfaces and type: the rebuilt tabs' own (BillingParts); the ended card sits on the raised fill
const hero = 'rounded-2xl border border-line bg-[var(--color-surface-raised)]'
const card = `${CARD} p-5 md:p-6`
const title = T.title
const label = T.label
const rank = (name) => PLANS.findIndex((p) => p.name === name)

// The card on file is read live when the tab opens (never stored), so it loads and fails on its own while the rest of
// the tab is there. The Overview's hero and Payment method share the one read. A card that fails to load never blocks
// Pay now, Cancel plan or the invoices. cards: what the card dialog saved in this visit ({ main, backup }; the mock
// keeps them in the page only).
function useCardOnFile(b, cards) {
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
  const card = cards.main ?? b.card
  // the expiry month: the saved card's, the sample's, or this month / last month for the previews. "Expiring": its
  // last day is within 30 days (round 7: "Card expiring within 30 days")
  const exp = cards.main ? cards.main.exp : preview === 'expired' ? addMonths(TODAY, -1).slice(0, 7) : preview === 'expiring' ? TODAY.slice(0, 7) : b.card?.exp
  const end = expEnd(exp)
  const expiry = !exp ? null : end < TODAY ? 'expired' : daysUntil(end) <= 30 ? 'expiring' : 'ok'
  return { state, retry, none: preview === 'none' && !cards.main, exp, expEnd: end, expiry, member: b.who === 'member', paused: b.seller === 'paused', card, backup: cards.backup }
}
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

// ---------------------------------------------------------------- the state's notice (above the Overview)
// One designed block per state (BillingParts Banner). SAMPLE COPY (round 7).
const Dots = () => <span aria-hidden className="text-stone-400">••••</span>
function KeepBtn({ b, off, scheduled }) {
  const [anchor, setAnchor] = useState(null)
  const label = scheduled ? `Keep ${b.plan.name}` : 'Keep my plan'
  // the calm screens' own words (checkout/CalmMoment.jsx)
  const body = scheduled ? `Your change to ${b.scheduled.plan.name} will be withdrawn.` : `It renews ${shortDate(b.paidThrough)}${b.price != null ? ` at ${money(b.price)} per month` : ''}.`
  return (
    <>
      <Btn look="ink" tipAt="end" off={off} data-withdraw onClick={(e) => setAnchor(e.currentTarget)} className="max-md:w-full">{label}</Btn>
      {anchor && (
        <ConfirmPopover anchor={anchor} title={`Keep ${b.plan.name}?`} body={body} confirmLabel={label} cancelLabel="Not now"
          onConfirm={() => { setAnchor(null); setParams({ sub: 'active', to: null, msg: scheduled ? 'withdrawn' : 'resumed' }) }} onCancel={() => setAnchor(null)} />
      )}
    </>
  )
}
function StateNotice({ b, off }) {
  if (b.processing) {
    const p = b.processing
    return (
      <Banner icon={Landmark} title="Payment processing" data-state="processing" actions={<Btn look="line" onClick={() => openDrawer('inv', p.number)}>View invoice</Btn>}>
        Your bank debit of <B className="!font-semibold">{money(p.amount)}</B> for {p.number} is on its way. Bank debits take a few working days: we expect it to clear by <B className="!font-semibold">{shortDate(p.clears)}</B>. {b.plan.name} is already active.
      </Banner>
    )
  }
  if (b.status === 'pastdue') {
    return (
      <Banner tone="red" icon={AlertCircle} title="Payment failed" data-state="failed"
        actions={b.who !== 'member' && <Btn look="line" tipAt="end" off={off} onClick={() => setParams({ tab: 'payment', view: null, pay: 'card' })} data-banner-update>Update card</Btn>}>
        {b.who === 'member' ? 'The card on file' : <>Your {b.card?.brand} <Dots /> {b.card?.last4}</>} was declined for the {b.plan.name} renewal ({b.due.number}). We’ll try it again on <B className="!font-semibold">{shortDate(b.retryOn)}</B>. Update your card before then, or pay now.
      </Banner>
    )
  }
  if (b.scheduled) {
    const to = b.scheduled.plan
    const u = promptUsage()
    // what changes, as now → then (only the counts that move)
    const diffs = [['prompts', b.plan.prompts, to.prompts], ['competitors', b.plan.competitors, to.competitors], ['logins', b.plan.logins, to.logins]].filter(([, a, z]) => a !== z)
    return (
      <Banner data-state="scheduled" mark={<span className="grid size-9 place-items-center rounded-full" style={{ background: tierSoft(to.id, 18) }}><TierMark planId={to.id} /></span>}
        title={<Pending n="decision 9">Switching to {to.name} on <DateTip iso={b.scheduled.starts} /></Pending>} actions={<KeepBtn b={b} off={off} scheduled />}>
        You keep everything on {b.plan.name} until then, and nothing is charged today.
        {diffs.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] leading-[18px]">
            {diffs.map(([k, a, z]) => <span key={k}><span className="text-stone-500">{a} →</span> <span className="font-semibold text-stone-900">{z}</span> {k}</span>)}
          </span>
        )}
        {u.real > to.prompts && (
          <Pending as="span" n="Q7 · conflict 5" className="mt-2 block text-[13px] leading-[18px]">You’re using <B className="!font-semibold">{u.real}</B> prompts; {to.name} has <B className="!font-semibold">{to.prompts}</B>. Nothing is removed, but you can’t add more until you’re under it.</Pending>
        )}
      </Banner>
    )
  }
  if (b.status === 'cancelling') {
    return (
      <Banner icon={Ban} title="Your plan is cancelled" data-state="cancelled" actions={b.who !== 'member' && <KeepBtn b={b} off={off} />}>
        You keep {b.plan.name} and everything in it until <B className="!font-semibold">{shortDate(b.paidThrough)}</B>. Nothing more will be charged, and your invoices stay available.
      </Banner>
    )
  }
  return null
}

// ---------------------------------------------------------------- Cancel plan (a muted link at the end)
function CancelLink({ off }) {
  return (
    <p className="-mt-4 text-[13px] leading-[18px]">
      {off ? <Btn look="quiet" size="sm" off={off} className="!px-2">Cancel plan</Btn>
        : <button type="button" data-cancel-plan onClick={() => setParams({ cancel: '1' })} className="rounded text-stone-500 underline-offset-2 outline-none transition-colors duration-150 hover:text-stone-900 hover:underline focus-visible:ring-2 focus-visible:ring-focus">Cancel plan</button>}
    </p>
  )
}

// ---------------------------------------------------------------- ended (screen 6): the ended hero and "Your data"
function EndedHero({ b, off }) {
  const p = b.plan.name
  const why = {
    nonpay: <>We couldn’t collect your {monthName('2026-12-27')} payment, so {p} ended on <span className="whitespace-nowrap"><DateTip iso={b.endedOn} bold />.</span> The unpaid invoice was cancelled.</>,
    cancel: <>You cancelled {p}. It ended on <span className="whitespace-nowrap"><DateTip iso={b.endedOn} bold />.</span></>,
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
      <div className="mt-auto pt-5 text-[13px] leading-[18px] text-stone-500"><p>Ended <B className="!font-normal">{shortDate(b.endedOn)}</B> · {b.invoices.length} invoices kept for good</p></div>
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
          <Btn look="ink" onClick={() => setParams(now ? { cancel: null, sub: 'ended', ended: 'cancel', tab: 'billing', days: null } : { cancel: null, sub: 'cancelling', msg: 'cancelled', bye: '1' })}>{now ? 'Cancel plan now' : 'Cancel plan'}</Btn>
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

// ---------------------------------------------------------------- the header (breadcrumb, title, actions)
// No line under the title (round 7, as on Plans). Who can't act still reads why.
// The header's buttons, by state. The page's one black button lives here, except on the Overview of a scheduled or a
// cancelled plan, where the notice's "Keep …" holds it.
function HeaderActions({ b, off, dead, view }) {
  const [confirm, setConfirm] = useState(null)
  const [opening, setOpening] = useState(false)
  const paused = b.seller === 'paused'
  const offAll = off ?? (dead ? MEMBER_OFF : null)
  const changeOff = offAll ?? (paused ? NOT_NOW : b.status === 'pastdue' ? 'Pay the overdue invoice to switch plans.' : null)
  const leave = () => { setOpening(true); setTimeout(() => navigate(`/plans/pay?kind=invoice&plan=${b.plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  const toPlans = () => setParams({ tab: 'plans', view: null, row: null })
  if (b.status === 'ended') return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {b.status === 'active' && !b.scheduled && <Btn look="quiet" size="lg" onClick={toPlans}>Compare plans</Btn>}
      {b.status === 'cancelling' && <Btn look="quiet" size="lg" onClick={toPlans}>Compare plans</Btn>}
      {b.status === 'active' && <Btn look={b.scheduled ? 'line' : 'ink'} size="lg" tipAt="end" off={changeOff} onClick={() => setParams({ change: b.scheduled?.plan.id ?? 'pick' })}>Change plan</Btn>}
      {b.status === 'cancelling' && view !== 'overview' && <Btn look="ink" size="lg" tipAt="end" off={offAll} onClick={(e) => setConfirm(e.currentTarget)}>Keep my plan</Btn>}
      {b.status === 'pastdue' && (
        <>
          <Btn look="line" size="lg" tipAt="end" off={changeOff} onClick={() => setParams({ change: 'pick' })}>Change plan</Btn>
          <Btn look="ink" size="lg" tipAt="end" off={offAll ?? (paused ? NOT_NOW : null)} busy={opening} onClick={leave}>Pay {money(b.due.amount)} now</Btn>
        </>
      )}
      {confirm && (
        <ConfirmPopover anchor={confirm} title={`Keep ${b.plan.name}?`} body={`It renews ${shortDate(b.paidThrough)} at ${money(b.price)} per month.`} confirmLabel="Keep my plan" cancelLabel="Not now"
          onConfirm={() => { setConfirm(null); setParams({ sub: 'active', msg: 'resumed' }) }} onCancel={() => setConfirm(null)} />
      )}
    </div>
  )
}

// MOCK ONLY (not for the app): the design round's state switcher (round 7, owner: "States (add to the mock demo-state
// switcher…)"). A dashed chip beside the bell, in the look of Trends' "Sample data" tag; each state is an address, so
// it can be linked and screenshotted. /billing-states lists the same addresses.
const DEMO = [
  { id: 'active', label: 'Active', set: { sub: 'active' } },
  { id: 'processing', label: 'Payment processing', set: { sub: 'processing' } },
  { id: 'failed', label: 'Payment failed', set: { sub: 'pastdue' } },
  { id: 'scheduled', label: 'Downgrade scheduled', set: { sub: 'scheduled', to: 'growth' } },
  { id: 'near', label: 'Near limit', set: { sub: 'active', usage: '282' } },
  { id: 'expiring', label: 'Card expiring', set: { sub: 'active', card: 'expiring' } },
  { id: 'cancelled', label: 'Cancelled', set: { sub: 'cancelling' } },
]
function DemoState({ b }) {
  const params = useParams()
  if (b.status === 'ended') return null
  const now = b.processing ? 'processing' : b.status === 'pastdue' ? 'failed' : b.scheduled ? 'scheduled' : b.status === 'cancelling' ? 'cancelled' : params.get('usage') === '282' ? 'near' : params.get('card') === 'expiring' ? 'expiring' : 'active'
  const pick = (id) => { const s = DEMO.find((d) => d.id === id); if (s) setParams({ sub: null, to: null, usage: null, card: null, msg: null, bye: null, pay: null, change: null, cancel: null, inv: null, tab: billingView() === 'overview' ? 'billing' : billingView(), view: null, ...s.set }) }
  return (
    <span data-demo-state className="max-sm:hidden">
      <MenuSelect prefix="Demo state" value={now} onChange={pick} groups={[{ items: DEMO.map((d) => ({ id: d.id, label: d.label })) }]} listLabel="Demo state (mock only)" align="right" width="w-56"
        triggerClassName="inline-flex h-8 items-center gap-2 rounded-lg border border-dashed border-[var(--dashed-border)] px-2.5 text-[13px] leading-[18px] outline-none transition-colors duration-150 hover:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus" />
    </span>
  )
}

// The Plans / Billing switch (owner: keep it reachable): the breadcrumb pill, "Plans" a link back to the Plans tab.
// The demo-state menu (mock only) and the bell sit across from it.
function BillingHeader({ b, bell, testMode, off, dead, loading, view }) {
  const params = useParams()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-1 text-[13px] leading-[18px]">
          <button type="button" onClick={() => setParams({ tab: 'plans', view: null, row: null, msg: null })} className="rounded-md px-2 py-1 text-stone-500 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">Plans</button>
          <span aria-hidden className="text-stone-400">/</span>
          <span aria-current="page" className="px-2 font-medium text-stone-900">Billing</span>
        </nav>
        <div className="flex items-center gap-3"><DemoState b={b} />{bell}</div>
      </div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="min-w-0">
          <h1 id="billing-first" tabIndex={-1} className={`flex flex-wrap items-center gap-x-3 gap-y-1 outline-none ${T.page}`}>
            Billing
            {testMode && <span className="tracking-normal"><StatusPill>Test mode</StatusPill></span>}
          </h1>
          {b.status === 'ended' && !loading && <p className={`mt-1 ${T.label} tabular-nums`}>Your plan ended <B className="!font-semibold">{shortDate(b.endedOn)}</B>.</p>}
          {b.who === 'viewas' && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">Viewing as a client, so the plan can’t be changed here.</p>}
          {dead && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">Only the account owner can manage billing. You can read everything here and download invoices.</p>}
          {params.get('save') === 'fail' && !params.get('change') && <InlineError className="mt-2" onRetry={() => setParams({ save: null })}>Couldn’t save that change. Nothing was changed.</InlineError>}
        </div>
        {!loading && <HeaderActions b={b} off={off} dead={dead} view={view} />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- the tab
// Sub-tabs (?tab=): Overview · Usage · Invoices · Payment & details. Ended: Overview · Invoices (no usage or card left).
const VIEWS = [['overview', 'Overview'], ['usage', 'Usage'], ['invoices', 'Invoices'], ['payment', 'Payment & details']]
// the first-load motion plays once per page load, on the tab that is open then (never again on a tab switch, or when
// Plans ↔ Billing swap)
let introPlayed = false
export default function BillingTab({ b, bell = null, testMode = false, notice = null }) {
  const params = useParams()
  const show = params.get('show')
  const off = b.who === 'viewas' ? whyOff(b) : b.who === 'member' ? MEMBER_OFF : null
  const viewOff = b.who === 'viewas' ? off : null
  const dead = b.who === 'member'
  const [cards, setCards] = useState({ main: null, backup: null })
  const c = useCardOnFile(b, cards)
  const u = promptUsage()
  const ended = b.status === 'ended'
  const views = ended ? VIEWS.filter(([v]) => v === 'overview' || v === 'invoices') : VIEWS
  const asked = billingView(`?${params.toString()}`)
  const view = views.some(([v]) => v === asked) ? asked : 'overview'
  const usageOff = off ?? (b.seller === 'paused' ? NOT_NOW : null)
  const [intro, setIntro] = useState(() => !introPlayed && !reducedMotion())
  const [introView] = useState(view)
  const [toastNode, toast] = useToast({ position: 'center' })
  useEffect(() => { introPlayed = true }, [])
  useEffect(() => { if (view !== introView) setIntro(false) }, [view, introView])
  const playing = intro && view === introView
  const saveCard = (what, card) => { setCards((x) => ({ ...x, [what === 'backup' ? 'backup' : 'main']: card })); toast(what === 'backup' ? 'Backup method added' : 'Card updated') }

  return (
    <IntroCtx.Provider value={playing}>
      <ToastCtx.Provider value={toast}>
        <Body {...{ b, bell, testMode, notice, show, off, viewOff, dead, c, u, ended, views, view, usageOff }} />
        {!ended && b.canAct && <CardDialog onSave={saveCard} />}
        {toastNode}
      </ToastCtx.Provider>
    </IntroCtx.Provider>
  )
}
function Body({ b, bell, testMode, notice, show, off, viewOff, dead, c, u, ended, views, view, usageOff }) {
  const params = useParams()
  const at = useEnter()
  const stack = 'flex flex-col gap-10 md:gap-12'
  let body
  if (show === 'loading') body = <BillingLoading view={view} />
  else if (show === 'error') body = <section className={`${CARD} ${PAD}`}><InlineError onRetry={() => setParams({ show: null })}>Your billing details couldn’t be loaded.</InlineError></section>
  else if (view === 'usage') {
    body = (
      <>
        <div {...at(1)}><LimitsTable b={b} u={u} off={usageOff} /></div>
        <div {...at(2)}><Topics b={b} u={u} /></div>
        <div {...at(3)}><MonthTable b={b} u={u} /></div>
      </>
    )
  } else if (view === 'invoices') {
    body = <div {...at(1)}><InvoiceTable b={b} off={off} /></div>
  } else if (view === 'payment') {
    // two columns that end on the same line: each closes with one hairline at the grid's bottom
    body = (
      <div className="grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-2">
        <div className="flex flex-col gap-10 border-b border-line pb-6">
          <div {...at(1)}><PaymentMethod b={b} c={c} off={viewOff} /></div>
          <div {...at(2)} className={`flex flex-1 flex-col ${at(2).className ?? ''}`}><BillingDetails b={b} off={viewOff} /></div>
        </div>
        <div {...at(3)} className={`border-b border-line pb-6 ${at(3).className ?? ''}`}><Activity b={b} /></div>
      </div>
    )
  } else if (ended) {
    body = (
      <>
        <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div {...at(1)}><EndedHero b={b} off={off} /></div>
          <div {...at(2)}><YourData b={b} /></div>
        </div>
        <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div {...at(3)}><InvoiceTable b={b} off={off} /></div>
          <div {...at(4)}><Activity b={b} /></div>
        </div>
      </>
    )
  } else {
    const state = <StateNotice b={b} off={off} />
    body = (
      <>
        {/* the state's notice sits tight above the hero */}
        <div {...at(1)} className={`flex flex-col gap-4 ${at(1).className ?? ''}`}>{state}<Hero b={b} c={c} /></div>
        <div {...at(2)}><UsageSummary b={b} u={u} /></div>
        <div {...at(3)}><HistoryChart b={b} u={u} /></div>
        <div {...at(4)}><LatestInvoice b={b} /></div>
        {b.status !== 'cancelling' && b.who !== 'member' && <div {...at(5)}><CancelLink off={off} /></div>}
      </>
    )
  }
  return (
    <>
      <div {...at(0)}><BillingHeader b={b} bell={bell} testMode={testMode} off={viewOff} dead={dead} loading={show === 'loading'} view={view} /></div>
      <div {...at(0)}>
        <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Tabs slide id="bill-view" label="Billing" value={view} onChange={(v) => setParams({ tab: v === 'overview' ? 'billing' : v, view: null, row: null, msg: null })} tabs={views} />
        </div>
      </div>
      {notice}
      {/* a tab's content fades in where the last one was (no slide); the height it leaves is held so the page doesn't jump */}
      <div key={view} id="bill-view-panel" role="tabpanel" aria-labelledby={`bill-view-tab-${view}`} className={`${stack} bill-fade min-h-[60vh] pt-2`}>{body}</div>
      <InvoiceDrawer b={b} />
      {!ended && b.canAct && <ChangePlan b={b} />}
      {!ended && b.canAct && <CancelPlan b={b} />}
      {/* after cancelling: the calm ink screen (checkout/CalmMoment.jsx), "Authority ends Dec 27" */}
      {b.status === 'cancelling' && params.get('bye') === '1' && PLANS.some((p) => p.id === b.plan.id) && (
        <Calm mode="cancel" from={PLANS.find((p) => p.id === b.plan.id)} date={b.paidThrough} email={WORKSPACE.owner} price={b.price != null ? money(b.price) : null}
          onPlan={() => setParams({ bye: null })} onKeep={() => setParams({ bye: null, sub: 'active', msg: 'resumed' })} />
      )}
    </>
  )
}
