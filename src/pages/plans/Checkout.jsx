import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { PLANS, planAction } from '../../plan/catalog.js'
import { activePlan, promptUsage } from '../../plan/plan.js'
import { TODAY, addMonths, money, shortDate } from '../../billing/format.js'
import { BANK_CLEARS, WORKSPACE, billingState, dueToday, invoicePreview, priceOf } from '../../billing/state.js'
import { planChange, wasEndingParts } from '../../billing/change.js'
import { getMoment, setMoment } from '../../billing/moment.js'
import { keepFor, keepHref, pausedState } from '../../plan/keepState.js'
import { addSummary } from '../../plan/keepFlow.js'
import { brandOf } from '../../billing/CardArt'
import { reducedMotion } from '../../lib/motionTokens'
import { PayButton, Shell, digits } from './checkout/parts'
import PayForm from './checkout/PayForm'
import { BANKS, SAMPLE_ACCOUNT, methodOf } from './checkout/PayMethods'
import Summary, { Footer, MobileBar, MobileHead } from './checkout/Summary'
import Done, { CardsPreview, preloadCalm, preloadDone } from './checkout/Done'

// The checkout, round 4 (owner, 2026-11-29): ONE page, as the payment provider's own Checkout (Semrush, Grok / X).
// "Clean beats full on a payment screen." /plans/checkout?plan=<id>&from=<id>
//   reached from a plan card's Upgrade / Switch / Subscribe on Plans: the plan is already chosen ("Change" in the
//   summary goes back to Plans, which carries the persuasion: the chips and the Compare plans table)
//   left   "Pay with": the wallet's official black button when the device has one, "or", the card block, Country,
//          then "Receipt to <email> · Edit" with "+ Add business details" on the same line
//   right  the summary, a quiet panel: plan + "300 prompts · 10 competitors · 5 logins" + Change (never an old → new
//          limits line: owner, 2026-11-30); "Due today" with the
//          amount big and "Prorated for the rest of this month"; "Then $6,000/mo from Dec 27"; the terms; the one black
//          button ("Pay $2,333.33"); "Payments secured by Stripe"
//   1040px wide, centred, 64px between the columns; the header on the same width (owner's polish pass, 2026-11-29)
//   phones the plan as a short strip on top, the form, the terms; the amount and the button in a bar at the bottom
// An active subscriber's upgrade starts today and charges only the prorated difference (owner, 2026-11-29); a smaller
// plan starts at the renewal, no charge today ("Confirm downgrade", the card on file as one line).
// Pay: a spinner, then a check, then Done (the flow's one big animation), then Plans with the card landing as the
// current plan. Test cards (as the provider's): 4242… pays · 4000 0000 0000 0002 declined · …9995 not enough funds ·
// …0069 expired · …0119 a processing error · 4000 0025 0000 3155 needs the bank's approval.
// States by ?cshow=: declined · bank · price · retired · subscribed · error. ?step=done: the Done moment. ?wallet=apple|
// google|none: the wallet button (default: Apple Pay on Safari, else Google Pay). Everyone signed in can pay (owner,
// 2026-12-02), a team member (?who=member) and an admin's View as (?userId=) too.
// Payment tabs (owner, 2026-11-30): Card · Bank · Link, remembered in ?method=card|bank|link (checkout/PayMethods.jsx;
// ?bankstep=manual|connected and ?linkstep=code|saved open a panel's own step). The button reads "Pay $…" for all
// three. A bank account is a delayed payment: it ends on the calm "Payment on its way" screen (?step=done&paid=bank,
// CalmMoment mode "processing"), never the celebration, and Billing is then in its processing state (?sub=processing).
// A downgrade ("Schedule change") keeps the card-on-file line and shows no tabs.
// the account's usage for the calm downgrade screen: prompts from the mock's count (152), competitors and logins from
// the billing sample's usage (4, 2; billing/state.js)
const TierSwatches = lazy(() => import('./checkout/TierSwatches'))
const usageNow = () => ({ prompts: promptUsage().real, competitors: billingState().usage?.competitors ?? 0, logins: billingState().usage?.logins ?? 0 })
// after Choose what to keep: a limit that was over now holds exactly what was kept (the rest is paused at the renewal)
const keptUsage = (usage, keep) => (keep?.over.length ? Object.fromEntries(Object.entries(usage).map(([k, v]) => [k, keep.over.includes(k) ? keep.choice[k].length : v])) : usage)
const OLD_PRICE = { growth: 3200, visibility: 1800, authority: 5500, starter: 89, plus: 179, pro: 349 }
const DECLINE = {
  generic: 'Your card was declined. Try another card or call your bank.',
  funds: 'Your card has insufficient funds.',
  expired: 'Your card has expired.',
}
const TEST = { declined: '4000 0000 0000 0002', bank: '4000 0025 0000 3155' }
export const ACCOUNT = { name: 'Maya Chen', email: WORKSPACE.owner }

const walletFor = (asked) => {
  if (asked === 'none') return null
  if (asked === 'apple' || asked === 'google') return asked
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  return /iPhone|iPad|Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox/.test(ua) ? 'apple' : 'google'
}

export default function Checkout() {
  const params = useParams()
  const b = billingState()
  const show = params.get('cshow')
  const isDone = params.get('step') === 'done'
  // a plan set to end can still be changed (owner, 2026-12-03): an upgrade is paid here and the plan keeps renewing
  const hasSub = Boolean(b.hasSub && (b.status === 'active' || b.status === 'cancelling'))
  const current = PLANS.find((p) => p.id === (params.get('from') ?? activePlan().id)) ?? null
  const priced = PLANS.filter((p) => priceOf(p.id) != null)
  // the plan from the card; else the next plan up from theirs
  const plan = priced.find((p) => p.id === params.get('plan'))
    ?? (current && priced.find((p) => p.group === current.group && planAction(p, current) === 'Upgrade'))
    ?? priced.find((p) => p.id === 'growth')
  const renews = b.renews ?? addMonths(TODAY, 1)
  const price = priceOf(plan.id)
  const change = planChange(plan, current, { price, currentPrice: current ? priceOf(current.id) : null, hasSub, today: TODAY, renews, used: promptUsage().real,
    // the sample's figure (billing/state.js: the owner's $2,333.33 for Growth → Authority); the app reads the provider's
    prorated: hasSub && current && plan.id !== current.id ? dueToday(current.id, plan.id) : null })
  // the receipt (owner, 2026-11-29): the payment provider's upcoming-invoice preview (a sample here); today's amount is
  // its total, never worked out in the browser. A demo subscribing pays the full first month (one line).
  const preview = invoicePreview({ fromId: current?.id, toId: plan.id, kind: hasSub ? change.kind : 'new', today: TODAY, renews })
  const due = preview.total

  const readOnly = false // everyone signed in can pay for a plan (owner, 2026-12-02: anyone signed in can change the plan, except a read-only preview, which the mock doesn't model)
  const [card, setCardState] = useState(TEST[show] ? { number: TEST[show], exp: '04 / 28', cvc: '123' } : { number: '', exp: '', cvc: '' })
  const [country, setCountry] = useState('US')
  const [biz, setBizState] = useState({ company: '', tax: '' })
  const [contact, setContactState] = useState(ACCOUNT)
  const [useNew, setUseNew] = useState(false) // a downgrade: the card on file, unless they change it
  // the payment tabs: the method is in the address; each panel's own fields live here (they survive a tab switch)
  const tabs = !change.deferred
  const method = tabs ? methodOf(params.get('method')) : 'card'
  const [bankAcct, setBankState] = useState(() => ({ picked: params.get('bankstep') === 'connected' ? BANKS[0].id : null, connecting: false, manual: params.get('bankstep') === 'manual', routing: '', account: '', holder: ACCOUNT.name }))
  const [link, setLinkState] = useState(() => ({ step: ['code', 'saved'].includes(params.get('linkstep')) ? params.get('linkstep') : 'email', email: ACCOUNT.email, code: '', busy: false }))
  const [errors, setErrors] = useState({})
  const [phase, setPhase] = useState(show === 'bank' ? 'busy' : 'idle') // idle · busy · paid
  const [walletBusy, setWalletBusy] = useState(false)
  const [decline, setDecline] = useState(show === 'declined' ? DECLINE.generic : null)
  const [bank, setBank] = useState(show === 'bank')
  const [failed, setFailed] = useState(show === 'error')
  // the price changed since the page opened: the old figures first, then they roll to the new ones
  const wasPrice = show === 'price' ? OLD_PRICE[plan.id] ?? null : null
  const [rolled, setRolled] = useState(wasPrice == null)
  useEffect(() => { if (rolled) return undefined; const t = setTimeout(() => setRolled(true), reducedMotion() ? 0 : 500); return () => clearTimeout(t) }, [rolled])
  const numberRef = useRef(null)
  const timers = useRef([])
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)) }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  // coming from a plan card: no hand-over animation on this page (round 4), so the lifted card is let go
  useEffect(() => { if (getMoment().pick) setMoment({ pick: null }) }, [])
  // Choose what to keep (owner, 2026-12-02; step by step for every plan change, 2026-12-03): a downgrade walks the four
  // steps first (/plans/keep), whose last button schedules it and lands on this page's calm screen (?kept=1&step=done).
  // An upgrade walks them from Plans and Billing and arrives here with ?kept=1; what it added is listed under the button
  const keep = change.deferred ? keepFor(plan) : null
  const mustChoose = Boolean(keep) && params.get('kept') !== '1' && !isDone
  const adds = !change.deferred && hasSub && params.get('kept') === '1' ? addSummary(keepFor(plan).add) : null
  useEffect(() => {
    if (!mustChoose) return
    window.history.replaceState(null, '', keepHref({ mode: 'downgrade', plan: plan.id, from: current?.id ?? null }))
    window.dispatchEvent(new Event('app:navigate'))
  }, [mustChoose]) // eslint-disable-line react-hooks/exhaustive-deps

  const setCard = (p) => { setCardState((c) => ({ ...c, ...p })); setDecline(null); setFailed(false); setErrors((e) => ({ ...e, number: null, exp: null, cvc: null })) }
  const setBiz = (p) => setBizState((x) => ({ ...x, ...p }))
  const setContact = (p) => { setContactState((x) => ({ ...x, ...p })); setErrors((e) => ({ ...e, name: null, email: null })) }
  const setBankAcct = (p) => { setBankState((x) => ({ ...x, ...p })); setFailed(false); setErrors((e) => ({ ...e, bank: null, routing: null, account: null, holder: null })) }
  const setLink = (p) => { setLinkState((x) => ({ ...x, ...p })); setFailed(false); setErrors((e) => ({ ...e, link: null })) }
  const setMethod = (m) => { setParams({ method: m, bankstep: null, linkstep: null }); setDecline(null); setFailed(false); setErrors({}) }

  const leave = () => navigate('/plans?tab=plans')
  // after: the account is on the new plan (an upgrade, a demo subscribing) or has the change booked (a downgrade)
  // items paused by an earlier downgrade stay paused through an upgrade (Plans then offers to turn them back on)
  const pausedFor = pausedState()?.pausedFor.id
  const after = (change.deferred ? `sub=scheduled&to=${plan.id}&now=${current?.id ?? plan.id}` : `sub=active&now=${plan.id}`) + (pausedFor ? `&paused=${pausedFor}` : '')
  // defer (the Done moment's "See my plan"): Plans draws now, the card lands when the flying card reaches it
  // kept: the calm screen's "Keep <plan>" withdrew the downgrade (back to the current plan, nothing scheduled)
  const toPlan = ({ defer = false, kept = false } = {}) => {
    if (kept) navigate(`/plans?billing=live&sub=active&now=${current?.id ?? plan.id}&tab=plans&msg=withdrawn`)
    else navigate(`/plans?billing=live&${after}&tab=plans&msg=${change.deferred ? 'scheduled' : 'upgraded'}`)
    const landedId = kept || change.deferred ? current?.id ?? null : plan.id
    const land = () => { setMoment({ landed: landedId }); setTimeout(() => setMoment({ landed: null }), 900) }
    if (defer === true) return land
    land()
    return null
  }
  const toDashboard = () => navigate(`/overview?billing=live&${after}`)
  // a bank payment on its way: Billing shows it processing (the mock's one processing sample, billing/state.js)
  const byBank = params.get('paid') === 'bank'
  const toProcessing = (where) => () => navigate(where === 'dashboard' ? '/overview?billing=live&sub=processing' : '/plans?billing=live&sub=processing&tab=billing')

  const onFile = Boolean(change.deferred && !useNew && b.card)
  const valid = () => {
    const e = {}
    if (method === 'bank') {
      if (bankAcct.manual) {
        if (bankAcct.routing.length < 9) e.routing = 'Your routing number is incomplete.'
        if (bankAcct.account.length < 4) e.account = 'Your account number is incomplete.'
        if (!bankAcct.holder.trim()) e.holder = 'Enter the account holder’s name.'
      } else if (!bankAcct.picked || bankAcct.connecting) e.bank = 'Choose your bank, or enter your bank details manually.'
    } else if (method === 'link') {
      if (link.step === 'email') e.link = 'Continue with Link to use your saved card.'
      else if (link.step === 'code') e.link = 'Enter the 6-digit code we emailed you.'
    } else if (!onFile) {
      const n = digits(card.number)
      const [mm, yy] = card.exp.split('/').map((x) => Number(x.trim()))
      if (n.length < (brandOf(n) === 'amex' ? 15 : 16)) e.number = 'Your card number is incomplete.'
      else if (digits(card.exp).length < 4 || !mm || mm > 12) e.exp = 'Your card’s expiration date is incomplete.'
      else if (2000 + yy < 2026 || (2000 + yy === 2026 && mm < 11)) e.exp = 'Your card’s expiration year is in the past.'
      else if (card.cvc.length < 3) e.cvc = 'Your card’s security code is incomplete.'
    }
    if (!contact.name.trim()) e.name = 'Enter a billing name.'
    if (!/^\S+@\S+\.\S+$/.test(contact.email)) e.email = 'Enter an email for receipts.'
    setErrors(e)
    return !Object.values(e).some(Boolean)
  }
  // the Done moment's handoff (an upgrade, with motion): the page stays under it, the summary panel and the Pay button's
  // places are handed over (the panel opens to the screen, the ink floods out of the button)
  const [handoff, setHandoff] = useState(null)
  useEffect(() => { if (!isDone && handoff) { setHandoff(null); setPhase('idle') } }, [isDone]) // eslint-disable-line react-hooks/exhaustive-deps
  const places = () => {
    const seen = (el) => el && el.getBoundingClientRect().width > 0
    const button = [...document.querySelectorAll('[data-cx-pay]')].find(seen)
    const panel = [document.querySelector('[data-cx-summary]'), button?.closest('.fixed')].find(seen)
    return button && panel ? { button: button.getBoundingClientRect(), panel: panel.getBoundingClientRect(), panelEl: panel } : null
  }
  const succeed = () => {
    setPhase('paid'); setBank(false)
    const heavy = !reducedMotion() // the upgrade's Done moment, or the calm screen for a downgrade
    later(() => {
      setWalletBusy(false)
      if (heavy) setHandoff(places() ?? { direct: true })
      else { setPhase('idle'); window.scrollTo({ top: 0 }) }
      setParams({ step: 'done', cshow: null }, { push: true })
    }, reducedMotion() ? 250 : 650)
  }
  const pay = () => {
    if (!valid()) return
    setDecline(null); setFailed(false); setPhase('busy')
    if (change.deferred || method === 'bank') preloadCalm(); else preloadDone() // the screen's code (GSAP) loads while the payment runs
    const n = digits(card.number)
    later(() => {
      // a bank account: the debit is submitted, not paid. No check on the button; the calm "on its way" screen
      if (method === 'bank') {
        if (!reducedMotion()) setHandoff(places() ?? { direct: true })
        else { setPhase('idle'); window.scrollTo({ top: 0 }) }
        setParams({ step: 'done', paid: 'bank', cshow: null }, { push: true })
        return undefined
      }
      if (onFile || method === 'link') return succeed()
      const stop = (fn) => { setPhase('idle'); fn() }
      if (n === '4000000000000002') stop(() => setDecline(DECLINE.generic))
      else if (n === '4000000000009995') stop(() => setDecline(DECLINE.funds))
      else if (n === '4000000000000069') stop(() => setDecline(DECLINE.expired))
      else if (n === '4000000000000119') stop(() => setFailed(true))
      else if (n === '4000002500003155') { setBank(true); later(succeed, 2600) } // the spinner stays while the bank's window is open
      else succeed()
    }, 1400)
  }
  const onWallet = () => { setDecline(null); setWalletBusy(true); if (change.deferred) preloadCalm(); else preloadDone(); later(succeed, 1400) }

  if (mustChoose) return null
  // design preview: the plan cards side by side (owner's round 2 comparison; not a product page)
  if (params.get('step') === 'cards') return <Suspense fallback={null}><CardsPreview /></Suspense>
  // design reference: the tier colours (the indigo ramp, as applied everywhere)
  if (params.get('step') === 'tiers') return <Suspense fallback={null}><TierSwatches /></Suspense>
  // states that replace the page
  const plain = (title, body, cta) => (
    <Shell onBack={leave}>
      <div className="cx-enter mx-auto mt-10 max-w-[480px] text-center md:mt-20">
        <h1 className="text-[28px] leading-8 font-semibold tracking-[-0.02em] text-stone-900">{title}</h1>
        <p className="mt-3 text-[14px] leading-5 text-stone-600 text-pretty">{body}</p>
        <div className="mx-auto mt-8 max-w-[280px]">{cta}</div>
      </div>
    </Shell>
  )
  if (show === 'subscribed' || (b.hasSub && b.status === 'pastdue' && !isDone) || (hasSub && current?.id === plan.id && !isDone)) {
    return plain('You already have a plan',
      <>You’re on {b.plan.name}{b.status === 'pastdue' ? '. Pay the overdue invoice to change plans.' : '. To change it, open Billing.'}</>,
      <PayButton label="Open Billing" onClick={() => navigate('/plans?tab=billing')} />)
  }
  if (show === 'retired') {
    return plain(`${plan.name} isn’t offered any more`, 'Nothing was charged. Pick another plan on Plans.', <PayButton label="Back to Plans" onClick={leave} />)
  }
  const account = bankAcct.manual && bankAcct.account.length >= 4 ? bankAcct.account.slice(-4) : SAMPLE_ACCOUNT.last4
  const done = isDone && byBank && !change.deferred
    ? <Done processing plan={plan} current={hasSub ? current : null} change={change} email={contact.email} amount={money(due)} last4={account} clears={BANK_CLEARS} onPlan={toProcessing('billing')} onDashboard={toProcessing('dashboard')} handoff={handoff?.panel ? handoff : null} />
    : isDone && <Done plan={plan} current={current} change={change} email={contact.email} renews={renews} onPlan={toPlan} onDashboard={toDashboard} handoff={handoff?.panel ? handoff : null} usage={keptUsage(usageNow(), keep)} kept={keep?.over.length ? { engines: keep.over.includes('engines') ? { on: keep.items.engines.filter((e) => keep.choice.engines.includes(e.id)).map((e) => ({ label: e.label, engine: e.id })), off: keep.items.engines.filter((e) => !keep.choice.engines.includes(e.id)).map((e) => ({ label: e.label, engine: e.id })) } : null } : null} />
  // a direct link to ?step=done (or reduced motion, or a downgrade): Done on its own; else it opens over the page
  if (isDone && !handoff) return <Shell onBack={byBank ? toProcessing('billing') : toPlan}>{done}</Shell>

  const shownPrice = rolled ? price : wasPrice
  const shownDue = rolled ? due : change.deferred ? 0 : change.prorated ? Math.max(0, due - (price - wasPrice)) : wasPrice
  const label = change.deferred ? 'Schedule change' : `Pay ${money(shownDue)}`
  const btn = (tall) => <PayButton tall={tall} label={label} onClick={pay} busy={phase === 'busy' || walletBusy} done={phase === 'paid'} off={readOnly || Boolean(walletBusy)} />
  const button = btn(false)
  const notes = (
    <>
      {failed && <p role="alert" className="mt-3 flex items-start gap-1.5 text-[14px] leading-5 text-negative"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden />Couldn’t take the payment. Nothing was charged. Try again.</p>}
      {/* an upgrade from a plan that was set to end (owner, 2026-12-03) */}
      {b.status === 'cancelling' && change.kind === 'upgrade' && current && (
        <p className="mt-3 text-[13px] leading-[18px] text-stone-600 tabular-nums text-pretty" data-checkout-was-ending>{wasEndingParts({ current: current.name, endsLabel: shortDate(b.paidThrough), upgrade: true }).map((x, i) => (typeof x === 'string' ? x : <span key={i} className="font-semibold text-stone-900">{x.b}</span>))}</p>
      )}
      {adds && (
        <p className="mt-3 text-[13px] leading-[18px] text-stone-600 tabular-nums" data-cx-adds>
          After payment: {adds} added. <button type="button" onClick={() => navigate(keepHref({ mode: 'upgrade', plan: plan.id, from: current?.id ?? null }))} className="rounded font-medium text-stone-900 underline decoration-[var(--color-line-strong)] underline-offset-[3px] outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-focus">Change</button>
        </p>
      )}
      {keep?.over.length > 0 && (
        <p className="mt-3 text-[13px] leading-[18px] text-stone-600" data-cx-kept>
          You’ve chosen what to keep. <button type="button" onClick={() => navigate(keepHref({ mode: 'downgrade', plan: plan.id, from: current?.id ?? null }))} className="rounded font-medium text-stone-900 underline decoration-[var(--color-line-strong)] underline-offset-[3px] outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-focus">Change</button>
        </p>
      )}
    </>
  )
  const sum = { plan, current, change, price: shownPrice, wasPrice, renews, preview, onChange: leave }

  return (
    <Shell onBack={leave}>
      <div className="cx-enter mx-auto grid max-w-[1040px] grid-cols-1 items-start gap-8 pb-24 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16 lg:pb-0">
        <div className="min-w-0 lg:pt-8">
          {/* phones: the plan as a short strip; the amount and the button sit in the bar at the bottom */}
          <div className="mb-8 lg:hidden"><MobileHead {...sum} /></div>
          <PayForm wallet={walletFor(params.get('wallet'))} walletBusy={walletBusy} onWallet={onWallet} onFile={onFile} cardOnFile={b.card && { brand: b.card.brand, last4: b.card.last4, exp: `${b.card.exp.slice(5, 7)}/${b.card.exp.slice(2, 4)}` }}
            onUseNew={() => { setUseNew(true); requestAnimationFrame(() => numberRef.current?.focus()) }} card={card} setCard={setCard} errors={errors} decline={decline} bank={bank}
            country={country} setCountry={setCountry} biz={biz} setBiz={setBiz} contact={contact} setContact={setContact} readOnly={readOnly} numberRef={numberRef}
            tabs={tabs} method={method} setMethod={setMethod} bankAcct={bankAcct} setBankAcct={setBankAcct} link={link} setLink={setLink} isNew={!hasSub} />
          <div className="mt-8 lg:hidden">{notes}<Footer /></div>
        </div>
        <aside className="hidden lg:sticky lg:top-8 lg:block">
          <Summary {...sum} due={shownDue} action={<div className="mt-6">{btn(true)}{notes}<Footer /></div>} />
        </aside>
      </div>
      <MobileBar due={shownDue} button={button} />
      {done}
    </Shell>
  )
}
