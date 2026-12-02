import { Suspense, lazy, useEffect, useState } from 'react'
import { shortDate } from '../../../billing/format.js'
import { reducedMotion } from '../../../lib/motionTokens'

// Done. An upgrade (or a first subscription): the Done moment, the product's one heavy animation (DoneMoment.jsx,
// GSAP + Flip), loaded only here so the checkout's bundle doesn't carry it; Checkout calls preloadDone() on Pay, so
// it's ready by the time the payment goes through.
// A downgrade: the calm screen (CalmMoment.jsx, owner 2026-11-29), the same family without the celebration. QuietDone
// (below) is left only as a fallback for a downgrade with no current plan to show.
const load = () => import('./DoneMoment')
const DoneMoment = lazy(load)
export const preloadDone = () => { load().catch(() => {}) }
// design preview (/plans/checkout?step=cards): every plan's card side by side, still (PlanCard.jsx)
export const CardsPreview = lazy(() => import('./PlanCard').then((m) => ({ default: m.CardsPreview })))

// the calm screens (CalmMoment.jsx): a downgrade booked for the renewal, a plan cancelled (the Billing tab), a bank
// payment on its way (mode "processing")
const loadCalm = () => import('./CalmMoment')
const CalmMoment = lazy(loadCalm)
export const preloadCalm = () => { loadCalm().catch(() => {}) }
export function Calm(props) {
  return <Suspense fallback={props.handoff ? null : <div className="fixed inset-0 z-[60] bg-[var(--done-ink)]" />}><CalmMoment {...props} /></Suspense>
}

export default function Done(props) {
  // paid from a bank account (a delayed payment): the calm "Payment on its way" screen, never the celebration
  if (props.processing) {
    return <Calm mode="processing" from={props.current} to={props.plan} date={props.clears} email={props.email} amount={props.amount} last4={props.last4} handoff={props.handoff} onPlan={props.onPlan} onDashboard={props.onDashboard} />
  }
  // a downgrade: the calm screen (the quiet confirmation below stays for reduced data cases only: no old plan)
  if (props.change.deferred) {
    if (!props.current) return <QuietDone {...props} />
    return <Calm mode="downgrade" from={props.current} to={props.plan} date={props.change.startsOn} email={props.email} usage={props.usage} kept={props.kept} handoff={props.handoff} onPlan={props.onPlan} onKeep={props.onKeep} />
  }
  // while the code arrives: nothing over a handoff (the page is still under it), else the ink
  return <Suspense fallback={props.handoff ? null : <div className="fixed inset-0 z-[60] bg-[var(--done-ink)]" />}><DoneMoment {...props} /></Suspense>
}

function useCountFromTo(from, to, at, skip) {
  const [n, setN] = useState(reducedMotion() || from == null ? to : from)
  useEffect(() => {
    if (skip || reducedMotion() || from == null) { setN(to); return undefined }
    setN(from)
    let raf, t0
    const tick = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / 800); setN(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick) }
    const timer = setTimeout(() => { raf = requestAnimationFrame(tick) }, at)
    return () => { clearTimeout(timer); cancelAnimationFrame(raf) }
  }, [from, to, at, skip])
  return n
}
function Gain({ label, from, to, skip, at, count }) {
  const n = useCountFromTo(count ? from : null, to, at, skip)
  const delta = from == null ? null : to - from
  return (
    <div className="flex min-w-0 flex-col items-center">
      <span className="text-[13px] leading-[18px] text-[var(--moment-muted)]">{label}</span>
      <span className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2">
        <span className="text-[32px] leading-9 font-bold tracking-[-0.035em] tabular-nums md:text-[48px] md:leading-[52px]">{n}</span>
        {count && delta > 0 && <span className="mo-fade text-[15px] leading-5 font-semibold tabular-nums text-[var(--moment-up)]" style={{ '--d': `${at + 820}ms` }}>+{delta}</span>}
        {!count && delta != null && delta < 0 && <span className="text-[15px] leading-5 font-medium tabular-nums text-[var(--moment-muted)]">−{-delta}</span>}
      </span>
    </div>
  )
}

function QuietDone({ plan, current, change, email, renews, onPlan, onDashboard }) {
  const [skip, setSkip] = useState(false)
  const down = change.deferred
  const was = current && current.id !== plan.id ? current : null
  const words = down ? [plan.name, 'starts', shortDate(change.startsOn)] : ['You’re', 'on', plan.name]
  const stop = (fn) => (e) => { e.stopPropagation(); fn(e) }
  return (
    <div role="status" data-skip={skip ? '' : undefined} onClick={() => setSkip(true)} aria-label={down ? `${plan.name} starts ${shortDate(change.startsOn)}` : `You’re on ${plan.name}`}
      className="moment ck-done relative mx-auto flex min-h-[560px] max-w-[1040px] flex-col items-center justify-center overflow-hidden rounded-[24px] border border-[var(--moment-edge)] bg-[var(--moment-bg)] px-6 py-14 text-center text-[var(--moment-fg)]">
      <span aria-hidden className="mo-pulse pointer-events-none absolute left-1/2 top-[124px] h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--moment-faint)]" style={{ '--mo-reach': 14 }} />
      <svg viewBox="0 0 40 40" width="96" height="96" aria-hidden className="relative">
        <circle cx="20" cy="20" r="17" fill="none" stroke="var(--moment-faint)" strokeWidth="2.5" />
        <circle cx="20" cy="20" r="17" fill="none" stroke="var(--moment-fg)" strokeWidth="2.5" strokeLinecap="round" pathLength="100" transform="rotate(-90 20 20)" className="ck-ring-draw" />
        <circle cx="20" cy="20" r="18.5" fill="var(--moment-fg)" className="mo-disc ck-late" />
        <path d="M13 20.5l4.6 4.6L27.5 15" fill="none" stroke="var(--moment-bg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength="30" className="mo-check ck-late" />
      </svg>
      <h1 className="relative mt-8 text-[40px] leading-[44px] font-bold tracking-[-0.04em] md:text-display">{words.map((w, i) => <span key={w}>{i > 0 && ' '}<span className="mo-word" style={{ '--d': `${780 + i * 80}ms` }}>{w}</span></span>)}</h1>
      <p className="mo-fade relative mt-5 text-[15px] leading-[22px] text-[var(--moment-muted)]" style={{ '--d': '1050ms' }}>
        {down ? <>You keep {current?.name} until then. Nothing was charged today.</> : <>Payment received. Your new limits are live{was ? ', right now' : ''}.</>}
      </p>
      <div className="mo-rise relative mt-9 grid w-full max-w-[600px] grid-cols-3 gap-4" style={{ '--d': '1150ms' }}>
        {[['Prompts', 'prompts'], ['Competitors', 'competitors'], ['Logins', 'logins']].map(([l, k], i) => (
          <Gain key={k} label={l} from={was ? was[k] : null} to={plan[k]} skip={skip} at={1250 + i * 90} count={!down} />
        ))}
      </div>
      <div className="mo-fade relative mt-10 flex flex-col items-center gap-5" style={{ '--d': '2250ms' }}>
        <p className="max-w-[460px] text-[14px] leading-5 text-[var(--moment-muted)] text-pretty">Your receipt is on its way to {email}. {down ? <>{plan.name} renews monthly from {shortDate(change.startsOn)}.</> : <>Renews {shortDate(renews)}.</>}</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" onClick={stop(onDashboard)} className="inline-flex h-11 items-center justify-center rounded-full border border-[var(--moment-faint)] px-5 text-[14px] font-medium outline-none transition-colors duration-150 hover:bg-[var(--moment-faint)] focus-visible:ring-2 focus-visible:ring-[var(--moment-fg)]">Go to the dashboard</button>
          <button type="button" data-cx-see-plan onClick={stop(onPlan)} className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--moment-fg)] px-5 text-[14px] font-medium text-[var(--moment-bg)] outline-none transition-transform duration-150 active:scale-[.97] focus-visible:ring-2 focus-visible:ring-[var(--moment-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--moment-bg)]">See my plan</button>
        </div>
      </div>
    </div>
  )
}
