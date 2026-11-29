import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ChevronDown } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { PLANS, planAction } from '../../plan/catalog.js'
import { activePlan, promptUsage } from '../../plan/plan.js'
import RollNumber from '../../plan/RollNumber'
import { TODAY, addMonths, money } from '../../billing/format.js'
import { billingState, dueToday, priceOf } from '../../billing/state.js'
import { planChange } from '../../billing/change.js'
import { setMoment, useMoment } from '../../billing/moment.js'
import { brandOf } from '../../billing/CardArt'
import { motionMs, motionValue, reducedMotion } from '../../lib/motionTokens'
import { PillButton, STEPS, Shell, digits, stepIndex } from './checkout/parts'
import PlanStep from './checkout/PlanStep'
import DetailsStep, { ACCOUNT } from './checkout/DetailsStep'
import PaymentStep from './checkout/PaymentStep'
import DoneStep from './checkout/DoneStep'
import Summary from './checkout/Summary'

// The checkout, round 2 (owner, 2026-11-28: "much more weight, detail and polish"). /plans/checkout?plan=<id>&from=<id>&step=…
//   frame   back arrow, mark + "Checkout"; a 4-step stepper centred (Plan · Details · Payment · Done) whose line fills
//           as you advance; "Secure checkout" on the right
//   1 Plan  "Choose your plan" (40px) and where they are now; the Customized / Self-serve switch; large plan cards
//           (display-size price, who it's for, the difference from their plan as chips, limits, engines; the current
//           plan marked and not selectable); "What you get with <plan>" with their real usage before → after; the summary
//   2 Details  the form, and a live invoice beside it that fills in as they type
//   3 Payment  Apple Pay / Google Pay, "or pay by card", the card picture as the hero beside the fields, "What happens
//           next"; the Pay button shows the amount and becomes a progress bar
//   4 Done  ring → check, one pulse, "You're on <plan>", limits counting old → new with green gains; "What's new for you"
// The summary (raised, right) stays mounted from step 2 on; its values roll. From step 1 the picked card travels into it.
// Coming from a plan card on Plans, that card flies into its place in step 1.
// An active subscriber can change plans here: an upgrade starts at once and charges only the prorated difference for
// the rest of this month (owner, 2026-11-29; replaces round 2's "charged in full"); a smaller plan charges nothing today
// and starts at the renewal. Round 3: the Pay button fills, closes into a check, then Done.
// 390: the summary is a bar at the bottom ("Due today $6,000 ▾" + the button); the stepper is "Step 2 of 4" + a bar.
// Test cards (as the provider's): 4242… pays · 4000 0000 0000 0002 declined · …9995 not enough funds · …0069 expired ·
// 4000 0025 0000 3155 needs the bank's approval.
// States by ?cshow=: declined · bank · price · retired · subscribed · error. A team member: read-only (?who=member);
// an admin's View as (?userId=): read-only with the reason in the button's tip.
const OLD_PRICE = { growth: 3200, visibility: 1800, authority: 5500, starter: 89, plus: 179, pro: 349 }
const DECLINE = {
  generic: 'Your bank didn’t approve the payment. Try another card or call your bank.',
  funds: 'The card doesn’t have enough funds.',
  expired: 'The card has expired.',
}
const TEST = { declined: '4000 0000 0000 0002', bank: '4000 0025 0000 3155' }

export default function Checkout() {
  const params = useParams()
  const b = billingState()
  const show = params.get('cshow')
  const step = STEPS.some(([s]) => s === params.get('step')) ? params.get('step') : 'plan'
  const hasSub = Boolean(b.hasSub && b.status === 'active')
  const current = PLANS.find((p) => p.id === (params.get('from') ?? activePlan().id)) ?? null
  const used = promptUsage().real
  const renews = b.renews ?? addMonths(TODAY, 1)
  // prorated: the sample's figure (billing/state.js dueToday: the owner's $2,480 for Growth → Authority); the app reads the provider's
  const changeOf = (p) => planChange(p, current, { price: priceOf(p.id), currentPrice: current ? priceOf(current.id) : null, hasSub, today: TODAY, renews, used,
    prorated: hasSub && current && p.id !== current.id ? dueToday(current.id, p.id) : null })

  // the group and the picked plan. A subscriber's own plan can't be picked: the default is the next plan up
  const groupOf = (id) => PLANS.find((p) => p.id === id)?.group
  const [group, setGroup] = useState(groupOf(params.get('plan')) ?? current?.group ?? 'dfy')
  const plans = PLANS.filter((p) => p.group === group && priceOf(p.id) != null)
  const pickable = (p) => !(hasSub && current && p.id === current.id)
  const defaultPick = (list) => {
    const asked = list.find((p) => p.id === params.get('plan') && pickable(p))
    if (asked) return asked.id
    const up = current && list.find((p) => pickable(p) && planAction(p, current) === 'Upgrade')
    return (up ?? list.find((p) => pickable(p) && p.tag) ?? list.find(pickable) ?? list[0]).id
  }
  const [picked, setPicked] = useState(() => defaultPick(plans))
  const plan = PLANS.find((p) => p.id === picked) ?? plans[0]
  const change = useMemo(() => changeOf(plan), [plan.id, current?.id, hasSub]) // eslint-disable-line react-hooks/exhaustive-deps
  const onGroup = (g) => { setGroup(g); setPicked(defaultPick(PLANS.filter((p) => p.group === g && priceOf(p.id) != null))) }

  const readOnly = b.who !== 'owner'
  const offWhy = b.who === 'viewas' ? 'Can’t change plans from this view' : b.who === 'member' ? 'Only the account owner can change the plan.' : null
  const [details, setDetails] = useState(ACCOUNT)
  const [card, setCard] = useState(TEST[show] ? { number: TEST[show], exp: '04/28', cvc: '123', name: 'Maya Chen' } : { number: '', exp: '', cvc: '', name: '' })
  const [useNew, setUseNew] = useState(false) // a downgrade: the card on file, unless they pick another
  const [errors, setErrors] = useState({})
  const [paying, setPaying] = useState(false)
  const [settled, setSettled] = useState(false) // paid: the button closes into a check before Done
  const [wallet, setWallet] = useState(null)
  const [decline, setDecline] = useState(show === 'declined' ? DECLINE.generic : null)
  const [bank, setBank] = useState(show === 'bank')
  const [failed, setFailed] = useState(show === 'error')
  const [dir, setDir] = useState(1)
  const [sheet, setSheet] = useState(false)
  const numberRef = useRef(null)
  const fly = useRef(null) // the picked card's box as step 1 is left: the summary arrives from it

  const go = (s) => {
    setDir(stepIndex(s) >= stepIndex(step) ? 1 : -1)
    if (step === 'plan' && s !== 'plan') fly.current = document.querySelector(`[data-ck-plan="${picked}"]`)?.getBoundingClientRect() ?? null
    setSheet(false)
    setParams({ step: s, cshow: null }, { push: true })
    window.scrollTo({ top: 0 })
  }

  // shared element: leaving step 1, the picked plan card travels into the summary's place
  useLayoutEffect(() => {
    const from = fly.current
    fly.current = null
    if (!from || step === 'plan' || reducedMotion()) return
    const el = document.querySelector('[data-ck-sum-card]')
    if (!el || el.offsetParent === null) return
    const to = el.getBoundingClientRect()
    const ms = motionMs('--motion-morph-long') + 100
    el.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, transformOrigin: '0 0', opacity: 0.6 },
      { transform: 'none', transformOrigin: '0 0', opacity: 1 },
    ], { duration: ms, easing: motionValue('--motion-spring') })
    // its words arrive a beat later, so nothing reads stretched in flight
    el.querySelectorAll(':scope > *').forEach((c) => c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: ms }))
  }, [step])

  // coming from a plan card on Plans: it lands in its place in step 1 (the Plans card lifted; here it flies in)
  const { pick } = useMoment()
  useLayoutEffect(() => {
    if (!pick || step !== 'plan' || reducedMotion()) { if (pick) setMoment({ pick: null }); return }
    const el = document.querySelector(`[data-ck-plan="${pick.planId}"]`)
    if (el) {
      const E = el.getBoundingClientRect(), C = pick.rect
      el.animate([{ transform: `translate(${C.left - E.left}px, ${C.top - E.top}px) scale(${C.width / E.width}, ${C.height / E.height})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }],
        { duration: motionMs('--motion-morph-long') + 60, easing: motionValue('--motion-spring') })
      el.querySelectorAll(':scope > *').forEach((c) => c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: motionMs('--motion-morph-long') + 60 }))
    }
    setMoment({ pick: null })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const validDetails = () => {
    const e = {}
    if (!details.name.trim()) e.name = 'Enter a billing name.'
    if (!/^\S+@\S+\.\S+$/.test(details.email)) e.email = 'Enter an email for receipts.'
    setErrors(e); return !Object.keys(e).length
  }
  const onFile = change.deferred && !useNew
  const validCard = () => {
    if (onFile) return true
    const e = {}, n = digits(card.number)
    if (n.length < (brandOf(n) === 'amex' ? 15 : 16)) e.number = 'Enter the full card number.'
    const [mm, yy] = card.exp.split('/').map(Number)
    if (!mm || mm > 12 || !yy || 2000 + yy < 2026 || (2000 + yy === 2026 && mm < 12)) e.exp = 'Enter a valid expiry date.'
    if (card.cvc.length < 3) e.cvc = 'Enter the security code.'
    if (!card.name.trim()) e.cname = 'Enter the name on the card.'
    setErrors(e); return !Object.keys(e).length
  }
  const succeed = () => { setSettled(true); setTimeout(() => { setSettled(false); setPaying(false); setWallet(null); setBank(false); go('done') }, reducedMotion() ? 250 : 760) }
  const pay = () => {
    if (!validCard()) return
    setDecline(null); setFailed(false); setPaying(true)
    const n = digits(card.number)
    setTimeout(() => {
      if (onFile) succeed()
      else if (n === '4000000000000002') { setPaying(false); setDecline(DECLINE.generic) }
      else if (n === '4000000000009995') { setPaying(false); setDecline(DECLINE.funds) }
      else if (n === '4000000000000069') { setPaying(false); setDecline(DECLINE.expired) }
      else if (n === '4000002500003155') { setPaying(false); setBank(true) }
      else succeed()
    }, 1600)
  }
  const onWallet = (w) => { setDecline(null); setWallet(w); setTimeout(succeed, 1600) }
  const tryAnother = () => { setDecline(null); setCard({ number: '', exp: '', cvc: '', name: card.name }); requestAnimationFrame(() => numberRef.current?.focus()) }
  const leave = () => navigate('/plans?billing=live')
  // after: the account is on the new plan (an upgrade, a demo subscribing) or has the change scheduled (a downgrade)
  const after = change.deferred ? `sub=scheduled&now=${current?.id ?? plan.id}` : `sub=active&now=${plan.id}`
  const toPlan = () => { navigate(`/plans?billing=live&${after}&tab=plans&msg=${change.deferred ? 'scheduled' : 'upgraded'}`); setMoment({ landed: change.deferred ? null : plan.id }); setTimeout(() => setMoment({ landed: null }), 700) }
  const toDashboard = () => navigate(`/overview?billing=live&${after}`)

  // states that replace the page: already subscribed (asked for, or a plan that is cancelling / past due)
  if (show === 'subscribed' || (b.hasSub && ['cancelling', 'pastdue'].includes(b.status) && step !== 'done')) {
    return (
      <Shell step="plan" onBack={leave} onGo={go}>
        <div className="enter mx-auto mt-16 max-w-[600px] rounded-[24px] border border-line bg-[var(--color-surface-raised)] px-8 py-12 text-center shadow-[var(--shadow-raised)]">
          <h1 className="text-[40px] leading-[44px] font-semibold tracking-[-0.03em] text-stone-900">You already have a plan</h1>
          <p className="mt-3 text-[15px] leading-[22px] text-stone-600 text-pretty">You’re on {b.plan.name}{b.status === 'cancelling' ? ', and it’s set to end. Resume it to change plans.' : b.status === 'pastdue' ? '. Pay the overdue invoice to change plans.' : '. To change it, open Billing.'}</p>
          {/* the plan they have, so the page says what they'd be managing */}
          <dl className="mx-auto mt-8 grid max-w-[400px] grid-cols-3 gap-4 rounded-2xl border border-line bg-surface px-5 py-4 text-left text-[12px] leading-4 tabular-nums">
            <div><dt className="text-stone-500">Plan</dt><dd className="mt-1 text-[15px] leading-5 font-semibold text-stone-900">{b.plan.name}</dd></div>
            <div><dt className="text-stone-500">Price</dt><dd className="mt-1 text-[15px] leading-5 text-stone-600"><b className="font-semibold text-stone-900">{money(b.price)}</b>/mo</dd></div>
            <div><dt className="text-stone-500">Prompts</dt><dd className="mt-1 text-[15px] leading-5 text-stone-600"><b className="font-semibold text-stone-900">{Math.min(used, b.plan.prompts)}</b> of {b.plan.prompts}</dd></div>
          </dl>
          <div className="mx-auto mt-6 max-w-[260px]"><PillButton label="Manage subscription" onClick={() => navigate('/plans?billing=live&tab=billing')} /></div>
          <button type="button" onClick={leave} className="mt-4 rounded text-[13px] font-medium text-stone-600 underline-offset-2 outline-none hover:text-stone-900 hover:underline focus-visible:ring-2 focus-visible:ring-focus">Compare plans</button>
        </div>
      </Shell>
    )
  }

  const due = change.dueToday ?? priceOf(plan.id)
  const priceChanged = show === 'price' ? OLD_PRICE[plan.id] ?? null : null
  const retired = show === 'retired' ? params.get('plan') ?? 'growth' : null
  const blocked = retired === picked
  const primary = step === 'done' ? null
    : step === 'plan' ? <PillButton big label="Continue" onClick={() => go('details')} off={offWhy ?? (blocked ? 'Pick another plan to continue.' : null)} />
      : step === 'details' ? <PillButton big label="Continue to payment" onClick={() => validDetails() && go('payment')} off={offWhy} />
        : <PillButton big label={change.deferred ? `Confirm switch to ${plan.name}` : `Pay ${money(due)}`} busyLabel={change.deferred ? 'Confirming…' : 'Processing payment…'} onClick={bank ? undefined : pay} busy={paying || Boolean(wallet)} done={settled} off={offWhy ?? (bank ? 'Approve the payment with your bank first.' : null)} />
  const err = failed && step === 'payment' && <p role="alert" className="mt-3 flex items-start gap-1.5 text-[13px] leading-[18px] text-negative"><AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden />Couldn’t take the payment. Nothing was charged. Try again.</p>
  const summary = (
    <aside data-ck-summary className={`${fly.current ? '' : 'enter'} ${step === 'done' ? 'block' : 'hidden lg:block'}`} style={{ '--i': step === 'plan' ? 2 : 1 }}>
      <div className="sticky top-24">
        <Summary plan={plan} current={current} change={change} primary={<>{primary}{err}</>} wasPrice={priceChanged} paid={step === 'done'} renews={renews} />
      </div>
    </aside>
  )
  const readNote = readOnly && step !== 'done' && <p className="mb-5 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] leading-[18px] text-stone-600">{offWhy} You can look but not change anything.</p>

  return (
    <Shell step={step} onBack={step === 'plan' || step === 'done' ? leave : () => go(STEPS[stepIndex(step) - 1][0])} onGo={go}>
      {step === 'plan' ? (
        <div key="plan" className="ck-step" style={{ '--ck-dir': dir }}>
          {readNote}
          <PlanStep plans={plans} group={group} onGroup={onGroup} picked={picked} onPick={setPicked} current={current} hasSub={hasSub} changeOf={changeOf}
            retired={retired} readOnly={readOnly} used={used} renews={renews} summary={summary} demo={b.status === 'demo'} />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
          {/* the left column moves in the direction of travel; the summary beside it stays */}
          <div key={step} className="ck-step min-w-0" style={{ '--ck-dir': dir }}>
            {readNote}
            {step === 'details' && <DetailsStep v={details} set={(p) => setDetails((d) => ({ ...d, ...p }))} errors={errors} readOnly={readOnly} plan={plan} change={change} invoices={hasSub ? b.invoices : null} current={current && current.id !== plan.id ? current : null} />}
            {step === 'payment' && <PaymentStep plan={plan} current={current} change={change} onFile={onFile} renews={renews} card={card}
              setCard={(p) => { setCard((c) => ({ ...c, ...p })); setDecline(null); setErrors({}) }} errors={errors} decline={decline} bank={bank} wallet={wallet} onWallet={onWallet}
              onTryAnother={tryAnother} onApprove={() => { setPaying(true); setBank(false); setTimeout(succeed, 1200) }} onCardFile={() => setUseNew(true)} readOnly={readOnly} numberRef={numberRef} />}
            {step === 'done' && <DoneStep plan={plan} current={current && current.id !== plan.id ? current : null} change={change} onDashboard={toDashboard} onPlan={toPlan} />}
          </div>
          {summary}
        </div>
      )}
      {/* phones: "Due today $6,000 ▾" + the button; the arrow opens the summary above it */}
      {step !== 'done' && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--color-surface-raised)] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[var(--shadow-raised)] lg:hidden">
          <div className={`grid transition-[grid-template-rows] duration-200 ease-[var(--motion-ease-out)] motion-reduce:transition-none ${sheet ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`} inert={sheet ? undefined : ''}>
            <div className="min-h-0 overflow-hidden"><div className="pb-4"><Summary plan={plan} current={current} change={change} wasPrice={priceChanged} renews={renews} compact /></div></div>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" aria-expanded={sheet} onClick={() => setSheet((o) => !o)} className="flex min-w-0 flex-1 flex-col items-start rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-focus">
              <span className="text-[12px] leading-4 text-stone-500">Due today</span>
              <span className="flex items-center gap-1 text-[20px] leading-7 font-bold tracking-[-0.02em] tabular-nums text-stone-900"><RollNumber value={due} format={money} />{priceChanged != null && <span className="text-[13px] font-normal text-stone-500 line-through">{money(priceChanged)}</span>}<ChevronDown size={16} aria-hidden className={`transition-transform duration-200 ${sheet ? 'rotate-180' : ''}`} /></span>
            </button>
            <div className="w-[58%]">{primary}</div>
          </div>
          {err}
        </div>
      )}
    </Shell>
  )
}
