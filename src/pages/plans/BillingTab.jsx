import { useEffect, useState } from 'react'
import { AlertCircle, Ban, Clock, Gauge, Landmark } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import { MenuSelect } from '../../components/ui/MenuSelect'
import ConfirmPopover from '../../components/prompts/ConfirmPopover'
import { useToast } from '../../components/dashboard/overlays'
import { navigate } from '../../router'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { PLANS } from '../../plan/catalog.js'
import { promptUsage } from '../../plan/plan.js'
import { reducedMotion } from '../../lib/motionTokens'
import { TODAY, addMonths, daysUntil, fullDate, money, monthName, shortDate } from '../../billing/format.js'
import { WORKSPACE, billingView, dueToday, priceOf, whyOff } from '../../billing/state.js'
import { wasEndingParts } from '../../billing/change.js'
import { noticeOf } from '../../billing/notice.js'
import { keepFor, keepHref, scheduledKeep } from '../../plan/keepState.js'
import { KIND_WORDS } from '../../plan/keep.js'
import { B, Btn, DateTip, InlineError, Pending, PerMonth, StatusPill, Tabs, TextLink } from '../../billing/ui.jsx'
import { Calm } from './checkout/Done'
import { Banner, BillingLoading, CARD, HERO, IntroCtx, PAD, T, TierMark, ToastCtx, tierSoft, useEnter } from './BillingParts'
import { CardBadge, Hero, HistoryChart, LatestInvoice, UsageSummary } from './BillingOverview'
import PlanCard from './checkout/PlanCard'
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
// InvPill; owner, 2026-12-01): green = Paid and a payment that went through, nothing else · amber = a meter at 75–90%
// of its limit and the card-expiring note, nothing else · red = a failed payment or 90% and over · ink for the rest.
// Green: Paid, Active and a payment that went through. A number is printed once per screen: a banner names only dates.
// A scheduled change puts its banner above the hero. Ended: Overview (the ended hero, invoices, activity) and
// Invoices. 390: one column.
// Motion, once, on the first load only (BillingParts IntroCtx): blocks rise 60ms apart, numbers count up, meters and
// bars fill. A tab opened after that shows its final state; only the underline moves. Reduced motion: no movement.
// Who (owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it). Before: the owner did everything; a team member read (and saw "Card on file", no brand or digits, here and in the
// activity); an admin viewing as a client reads. For both every money action is disabled with its reason in the dark
// tip. Both can download invoices.
// Previews: ?show=loading|error (the whole tab) · ?card=loading|error|none|expired|expiring (the card on file, read
// live each time the tab opens, so it loads and fails on its own) · ?invoices=none|many|error · ?meters=error ·
// ?activity=error · ?dl=fail · ?save=fail · ?change=pick|<plan> · ?cancel=1 · ?usage=warn|near · ?inv=<number>|upcoming
// · ?now=growth (the account before the Nov 29 upgrade)
// ROUND 7 (owner, 2026-11-30: "it still looks like a template … Rebuild all 4 tabs to a finished, premium standard").
// What changed in this file: no line under the title (as on Plans); the sub-tab is in ?tab= (usage | invoices |
// payment; ?tab=billing is the Overview; the older ?view= links still open their tab); a tab's content fades in place;
// one notice above the Overview, the first that applies of seven (StateNotice); the payment provider's card dialog (?pay=card|backup, a mock); the
// page's toast; a mock-only "Demo state" menu beside the bell that switches between the states.
// Sections sit on the page as on Sentiment and Trends; only the hero (and the card on file) is a surface.
const NOT_NOW = 'Not available right now. Try again later.'
// a bank payment is processing: the app's own words (app repo, components/dashboard-redesign/billing/billing-ui.tsx BANK_TIP_CHANGE)
const BANK_HOLD = 'Your bank payment is processing. Your plan changes once it clears; nothing else can be changed until then.'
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
  return { state, retry, none: preview === 'none' && !cards.main, exp, expEnd: end, expiry, member: false /* owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it */, paused: b.seller === 'paused', card, backup: cards.backup }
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

// ---------------------------------------------------------------- the state's notice (above the Overview)
// One banner at a time, by the owner's priority (owner, 2026-12-01; billing/notice.js noticeOf, tested): Paused,
// Failed, Processing, Cancelled, Downgrade scheduled, Card expiring, Near limit. The words are the owner's, the values
// the account's. Colour: red for a failed payment (Paused, Failed), amber for the card expiring, neutral for the rest.
function KeepBtn({ b, off, scheduled }) {
  const [anchor, setAnchor] = useState(null)
  const label = 'Keep my plan' // owner, 2026-11-30: the undo of a cancellation or a booked change reads "Keep my plan" everywhere
  // the calm screens' own words (checkout/CalmMoment.jsx)
  const body = scheduled ? `Your change to ${b.scheduled.plan.name} will be withdrawn.` : `It renews ${shortDate(b.paidThrough)}${b.price != null ? ` at ${money(b.price)} per month` : ''}.`
  return (
    <>
      <Btn look="ink" tipAt="end" off={off} data-withdraw onClick={(e) => setAnchor(e.currentTarget)} className="max-md:w-full">{label}</Btn>
      {anchor && (
        <ConfirmPopover anchor={anchor} title="Keep my plan?" body={body} confirmLabel={label} cancelLabel="Not now"
          onConfirm={() => { setAnchor(null); setParams({ sub: 'active', to: null, msg: scheduled ? 'withdrawn' : 'resumed' }) }} onCancel={() => setAnchor(null)} />
      )}
    </>
  )
}
function StateNotice({ b, off, c, u }) {
  const [opening, setOpening] = useState(false)
  const owner = true // owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it
  // the card's own details are only named to someone who is shown them
  const cardShown = !c.member && !c.paused && c.state === 'ok' && !c.none && Boolean(c.card)
  const kind = noticeOf({ b, cardExpiry: cardShown ? c.expiry : null, used: u.used, limit: u.limit })
  const S = ({ children }) => <B className="!font-semibold">{children}</B>
  const updateCard = (look = 'line') => owner && <Btn look={look} tipAt="end" off={off} onClick={() => setParams({ tab: 'payment', view: null, pay: 'card' })} data-banner-update>Update card</Btn>
  // a banner never repeats a figure the screen already shows (owner, 2026-12-01): the amounts are the hero's and the
  // invoice's, the prompts the Usage item's; a banner names only dates
  if (kind === 'ended') {
    return (
      <Banner tone="red" icon={AlertCircle} data-state="ended">
        Your plan ended because the payment failed. Choose a plan to start again.
      </Banner>
    )
  }
  if (kind === 'failed') {
    // "Pay now" pays the overdue invoice in the page (the payment page); "Update card" is the second way
    const payOff = off ?? (b.seller === 'paused' ? NOT_NOW : null)
    const pay = () => { setOpening(true); setTimeout(() => navigate(`/plans/pay?kind=invoice&plan=${b.plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
    return (
      <Banner tone="red" icon={AlertCircle} data-state="failed"
        actions={owner && <><Btn look="ink" tipAt="end" off={payOff} busy={opening} onClick={pay} data-banner-pay>Pay now</Btn>{updateCard()}</>}>
        We couldn’t take your payment.{b.retryOn && <> We’ll try again on <S>{shortDate(b.retryOn)}</S>.</>} Your plan stays active until <S>{shortDate(b.graceEnd)}</S>.
      </Banner>
    )
  }
  if (kind === 'processing') {
    const p = b.processing
    return (
      <Banner icon={Landmark} data-state="processing">
        Your bank payment is on its way. It usually clears by <S>{shortDate(p.clears)}</S>. {p.first ? 'Your plan starts once it clears.' : 'Your plan changes once it does.'}
      </Banner>
    )
  }
  if (kind === 'cancelled') {
    return (
      <Banner icon={Ban} data-state="cancelled" actions={owner && <KeepBtn b={b} off={off} />}>
        Your plan ends on <S>{shortDate(b.paidThrough)}</S>. You keep full access until then.
      </Banner>
    )
  }
  if (kind === 'scheduled') {
    const to = b.scheduled.plan
    // Choose what to keep (owner, 2026-12-02): while the booked plan is under what the account uses, the choice can
    // change until the renewal. This replaces the old over-limit line
    const keep = scheduledKeep(b)
    return (
      <Banner data-state="scheduled" mark={<span className="grid size-9 place-items-center rounded-full" style={{ background: tierSoft(to.id, 18) }}><TierMark planId={to.id} /></span>}
        actions={<>{keep && <TextLink data-keep-change onClick={() => navigate(keepHref({ mode: 'change', plan: to.id, back: '/plans?tab=billing' }))} className="max-md:self-start">Change what you keep, until {shortDate(b.scheduled.starts)}</TextLink>}<KeepBtn b={b} off={off} scheduled /></>}>
        You’re switching to <S>{to.name}</S> on <S>{shortDate(b.scheduled.starts)}</S>. You keep {b.plan.name} until then.
      </Banner>
    )
  }
  if (kind === 'expiring') {
    return (
      <Banner tone="amber" icon={Clock} data-state="expiring" actions={updateCard()}>
        Your {c.card.brand} ending <S>{c.card.last4}</S> expires <S>{monthName(c.expEnd)} {c.expEnd.slice(0, 4)}</S>. Update it before your next charge on <S>{shortDate(b.renews)}</S>.
      </Banner>
    )
  }
  if (kind === 'near') {
    return (
      <Banner icon={Gauge} data-state="near"
        actions={b.canAct && !off && <TextLink data-need-more onClick={() => setParams({ change: 'pick' })}>Need more? Change plan</TextLink>}>
        You’re close to this month’s prompt limit.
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

// ---------------------------------------------------------------- ended (screen 6)
// Final pass (owner, 2026-11-30: "bring it into the round-2 language: hero as the one strong surface, flush sections,
// same type, keeping its content"). One hero in the live hero's own grid: the plan's card as an outline on the ink (the
// cancel screen's "Access ends" card: the plan, its limits and its engines, no longer live) with "Ended" on it; beside
// it the date the data is kept until as the big number, why the plan ended, one button "Choose a plan" (owner,
// 2026-12-01: the only button on the ended screen; the banner above it is text only), and one line with what
// the plan gave and how long they were with us. "Your data" is no longer a second card. Invoices and Activity sit flush
// under it (BillingInvoices, BillingPayment).
function EndedHero({ b, off }) {
  const p = b.plan.name
  const why = {
    nonpay: <>We couldn’t collect your {monthName('2026-12-27')} payment, so {p} ended on <span className="whitespace-nowrap"><DateTip iso={b.endedOn} bold />.</span> The unpaid invoice was cancelled.</>,
    cancel: <>You cancelled {p}. It ended on <span className="whitespace-nowrap"><DateTip iso={b.endedOn} bold />.</span></>,
    refund: <Pending n="decision C">{p} ended on <DateTip iso={b.endedOn} bold /> after the last payment was returned.</Pending>,
  }[b.endedWhy]
  const paused = b.seller === 'paused'
  const first = [...(b.activity ?? [])].reverse().find((a) => a.kind === 'plan' && !a.from)
  const text = 'text-[14px] leading-5 text-stone-600 text-pretty'
  return (
    <section aria-label={`${p}, ended`} data-ended-hero className={`${HERO} grid grid-cols-1 items-center gap-6 p-5 md:grid-cols-[340px_minmax(0,1fr)] md:gap-10 md:p-6 xl:grid-cols-[380px_minmax(0,1fr)] xl:gap-12`}>
      <div className="mx-auto w-full max-w-[380px] rounded-[20px] bg-[var(--done-ink)]"><PlanCard plan={b.plan} outline badge={<CardBadge b={b} />} /></div>
      <div className="min-w-0">
        <p className={T.cap}>{b.pastKept ? 'Your data was kept until' : 'Your data is kept until'}</p>
        <p className="mt-2"><BigDate iso={b.keptUntil} muted={b.pastKept} /></p>
        {/* the 90-day date is recorded only; nothing is deleted automatically: "kept until", never "will be deleted on" */}
        <div className="mt-4 flex max-w-[620px] flex-col gap-1.5">
          <Pending as="p" n="decision 12" className={`block ${text}`}>{b.pastKept
            ? <>Your dashboard was kept until then. Talk to us if you need it back.</>
            : <>Your dashboard and history are kept until then. Choose a plan before then to pick up where you left off.</>}</Pending>
          <p className={text}>{why} Your invoices stay available here.</p>
          {paused && <p className={text}>Online payment isn’t available right now. Talk to us and we’ll set up your plan.</p>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Btn look="ink" size="lg" off={off} onClick={() => setParams({ tab: 'plans', view: null, row: null })} data-choose-plan>Choose a plan</Btn>
        </div>
        {/* what the plan gave beyond the card's own limits and engines, and how long they were with us */}
        <ul className={`mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[var(--div)] pt-4 ${T.label} tabular-nums`}>
          {[b.plan.refresh, b.plan.call].filter(Boolean).slice(0, 2).map((f) => <li key={f}>{f}</li>)}
          {first && <li>With us since <B className="!font-semibold">{monthName(first.date)} {first.date.slice(0, 4)}</B></li>}
          <li><B className="!font-semibold">{b.invoices.length}</B> invoices kept for good</li>
        </ul>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- dialogs
// Change plan: a Modal with two steps (pick → confirm), the step motion between them. A change always starts at the
// next renewal, with no part charge (pending decision 9).
// "prompts and engines", "prompts, engines, competitors and logins"
const listWords = (kinds) => { const w = kinds.map((k) => KIND_WORDS[k][1]); return w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` }
const Parts = ({ parts }) => parts.map((x, i) => (typeof x === 'string' ? x : <B key={i}>{x.b}</B>))
function ChangePlan({ b }) {
  const params = useParams()
  const id = params.get('change')
  const open = Boolean(id)
  const picked = PLANS.find((p) => p.id === id) ?? null
  const close = () => setParams({ change: null })
  const options = PLANS.filter((p) => p.group === b.plan.group && priceOf(p.id) != null)
  // owner, 2026-11-29: an upgrade starts today and charges only the prorated difference; a downgrade starts at the
  // renewal with no charge today
  const upgrade = picked && rank(picked.name) > rank(b.plan.name)
  // a downgrade under what the account uses: the Choose what to keep step comes next (owner, 2026-12-02)
  const keep = picked && !upgrade ? keepFor(picked) : null
  // every plan change walks the four steps (owner, 2026-12-03): a downgrade is scheduled by their last button, an
  // upgrade goes on to the payment
  const toKeep = () => navigate(keepHref({ mode: upgrade ? 'upgrade' : 'downgrade', plan: picked.id, from: b.plan.id, next: upgrade ? null : 'schedule', back: '/plans?tab=billing' }))
  const due = picked && b.renews ? dueToday(b.plan.id, picked.id, daysUntil(b.renews), daysUntil(b.renews, addMonths(b.renews, -1))) : 0
  return (
    <Modal open={open} onClose={close} size={picked ? 'md' : 'lg'} stepKey={picked ? 'confirm' : 'pick'}
      title={picked ? `${upgrade ? 'Upgrade' : 'Switch'} to ${picked.name}?` : 'Change plan'}
      footer={picked ? (
        // owner, 2026-12-01 (as the app's "Review your plan"): Back left, the primary right, on one row; the note under it
        <>
          <div className="flex w-full items-center justify-between gap-2" data-review-actions>
            <Btn look="quiet" onClick={() => setParams({ change: 'pick' })}>Back</Btn>
            <Btn look="ink" onClick={toKeep} data-keep-next>{keep?.over.length ? 'Choose what to keep' : 'Continue'}</Btn>
          </div>
          <p className="w-full text-left text-[12px] leading-4 text-stone-500" data-review-note>{upgrade ? 'Next: check what you track, then pay. Card details go straight to our payment provider.' : keep?.over.length ? 'Nothing is scheduled until the last step.' : 'Next: check what you track, then schedule the change.'}</p>
        </>
      ) : <Btn look="quiet" onClick={close}>Close</Btn>}>
      {picked ? (
        <div className="flex flex-col gap-3 text-[14px] leading-5 text-stone-700 text-pretty">
          {/* the plan was set to end (owner, 2026-12-03): the first thing said is what happens to that */}
          {b.status === 'cancelling' && <p data-change-was-ending><Parts parts={wasEndingParts({ current: b.plan.name, endsLabel: shortDate(b.paidThrough), picked: picked.name, upgrade })} /></p>}
          {upgrade
            ? <p><B>{picked.name}</B> starts today. Due today <B>{money(due)}</B>, prorated for the rest of this month · Renews <B>{shortDate(b.renews)}</B> at <B>{money(priceOf(picked.id))}</B>.</p>
            : <Pending as="p" n="decision 9">Starts <B>{shortDate(b.renews)}</B> · no charge today. Until then you stay on {b.plan.name}; from {shortDate(b.renews)} you pay <B>{money(priceOf(picked.id))}</B> per month.</Pending>}
          {/* over the new plan's limits (owner, 2026-12-02; replaces open conflict 5): the next step chooses what stays
              active; words only, never a "used of limit" pair */}
          {keep?.over.length > 0 && (
            <p className="rounded-xl bg-tint px-4 py-3" data-keep-ahead>
              {picked.name} includes fewer {listWords(keep.over)} than you use now. Next, choose what to keep. The rest is paused from {shortDate(b.renews)}, not deleted.
            </p>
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
          : <p>You keep everything until <B>{shortDate(b.renews)}</B>. After that: scans stop, <Pending n="decision 12">your dashboard is kept for 90 days</Pending>, and your invoices stay available. You can keep your plan any time before {shortDate(b.renews)}.</p>}
        {b.scheduled && <p>Your switch to {b.scheduled.plan.name} is withdrawn too.</p>}
        {b.seller === 'paused' && <Pending as="p" n="owner sign-off" className="text-stone-600">We’ve received your cancellation. We’ll confirm it by email as soon as it’s in place.</Pending>}
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- the header (breadcrumb, title, actions)
// No line under the title (round 7, as on Plans).
// The header's buttons, by state. The page's one black button lives here, except on the Overview of a scheduled or a
// cancelled plan, where the notice's "Keep …" holds it.
function HeaderActions({ b, off, dead, view }) {
  const [confirm, setConfirm] = useState(null)
  const paused = b.seller === 'paused'
  const offAll = off
  const changeOff = offAll ?? (paused ? NOT_NOW : b.processing ? BANK_HOLD : b.status === 'pastdue' ? 'Pay the overdue invoice to switch plans.' : null)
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
          {/* "Pay now" lives in the Failed banner (owner, 2026-12-01), not here */}
          <Btn look="line" size="lg" tipAt="end" off={changeOff} onClick={() => setParams({ change: 'pick' })}>Change plan</Btn>
        </>
      )}
      {confirm && (
        <ConfirmPopover anchor={confirm} title="Keep my plan?" body={`It renews ${shortDate(b.paidThrough)} at ${money(b.price)} per month.`} confirmLabel="Keep my plan" cancelLabel="Not now"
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
  { id: 'processing-first', label: 'Processing, first plan', set: { sub: 'processing', first: '1' } },
  { id: 'failed', label: 'Payment failed', set: { sub: 'pastdue' } },
  { id: 'scheduled', label: 'Downgrade scheduled', set: { sub: 'scheduled', to: 'growth' } },
  { id: 'near', label: 'Near limit', set: { sub: 'active', usage: '282' } },
  { id: 'expiring', label: 'Card expiring', set: { sub: 'active', card: 'expiring' } },
  { id: 'cancelled', label: 'Cancelled', set: { sub: 'cancelling' } },
  { id: 'ended', label: 'Ended, payment failed', set: { sub: 'ended', ended: 'nonpay' } },
]
function DemoState({ b }) {
  const params = useParams()
  const unpaid = b.status === 'ended' && b.endedWhy === 'nonpay'
  if (b.status === 'ended' && !unpaid) return null
  const now = unpaid ? 'ended' : b.processing?.first ? 'processing-first' : b.processing ? 'processing' : b.status === 'pastdue' ? 'failed' : b.scheduled ? 'scheduled' : b.status === 'cancelling' ? 'cancelled' : params.get('usage') === '282' ? 'near' : params.get('card') === 'expiring' ? 'expiring' : 'active'
  const pick = (id) => { const s = DEMO.find((d) => d.id === id); if (s) setParams({ sub: null, to: null, ended: null, first: null, usage: null, card: null, msg: null, bye: null, pay: null, change: null, cancel: null, inv: null, tab: billingView() === 'overview' ? 'billing' : billingView(), view: null, ...s.set }) }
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
          {/* ended: no "Your plan ended {date}." here; the hero says it once (owner, 2026-12-02) */}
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
  // everyone signed in can change the plan (owner, 2026-12-02: anyone signed in can change the plan, except a read-only preview, which the mock doesn't model);
  // the card on file and the billing details too (owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it)
  const off = whyOff(b)
  const viewOff = null
  const dead = false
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
        {/* ended for non-payment: the text-only banner sits tight above the hero, as on a live plan */}
        <div {...at(1)} className={`flex flex-col gap-4 ${at(1).className ?? ''}`}><StateNotice b={b} off={off} c={c} u={u} /><EndedHero b={b} off={off} /></div>
        <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div {...at(2)}><InvoiceTable b={b} off={off} /></div>
          <div {...at(3)}><Activity b={b} /></div>
        </div>
      </>
    )
  } else {
    const state = <StateNotice b={b} off={off} c={c} u={u} />
    body = (
      <>
        {/* the state's notice sits tight above the hero */}
        <div {...at(1)} className={`flex flex-col gap-4 ${at(1).className ?? ''}`}>{state}<Hero b={b} c={c} /></div>
        <div {...at(2)}><UsageSummary b={b} u={u} /></div>
        <div {...at(3)}><HistoryChart b={b} u={u} /></div>
        <div {...at(4)}><LatestInvoice b={b} /></div>
        {b.status !== 'cancelling' && <div {...at(5)}><CancelLink off={off} /></div>}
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
      <InvoiceDrawer b={b} off={off} />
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
