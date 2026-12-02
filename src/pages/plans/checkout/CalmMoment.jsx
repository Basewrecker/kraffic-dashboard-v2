import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { PlatformIcon } from '../../../components/dashboard/icons'
import { shortDate } from '../../../billing/format.js'
import { reducedMotion } from '../../../lib/motionTokens'
import PlanCard, { PerplexityMark } from './PlanCard'
import { flyToPlans } from './fly.js'
import { BANK_NOTICE_CHANGE, BANK_WAIT } from './PayMethods'

// The calm Done screens (owner, 2026-11-29): a downgrade booked for the renewal, and a plan cancelled. The upgrade
// screen's family (the ink, our type, the plan cards) but calm and reassuring, not a celebration: no seal, no flood,
// no shockwaves, no numbers rolling down. ~3s; a click, tap or Escape anywhere jumps to the end.
// A timeline is the hero: a thin line drawing from "Today" to the change's date. Today: the plan they keep lands
// first ("You keep Authority until Dec 27"). The date: the next plan slides in, smaller and dimmer ("Starts Dec 27");
// for a cancellation the same card, fading to its outline ("Access ends"). A small marker travels the line once.
// Downgrade: the usage against the new limits ("152 of 200") with the change as a small muted "−100" (owner,
// 2026-11-30: no "was 300"; never green or red); over a new limit the column
// turns amber and one line says what to do. The engines that leave sit dimmed at the end of the row ("Not on Growth
// from Dec 27"). Buttons: "Keep my plan" (owner, 2026-11-30: the undo reads "Keep my plan" everywhere; an inline
// confirm, "Keep my plan? Your change to Growth will be withdrawn.", withdraws the change) and "See my plan" (both cards
// shrink into Plans). Cancel: one line on what's kept (the cancel dialog's own words); "Keep my plan" (resumes, with
// a confirm) and "See billing".
// Processing (owner, 2026-11-30: a bank payment takes days, and nothing changes until it clears): "Payment on its way".
// Today → around the expected clear date. A subscriber changing plans: the plan they stay on today, the new one at the
// date ("Authority starts when it clears"). A new signup: the plan's card as an outline today ("Payment processing"),
// solid at the date. One line with the amount and the account, "See billing" and "Go to the dashboard". No "Keep".
// Timeline (ms from the button's check): 0–650 the summary panel opens to the screen and the ink fades in · 450–1050
// the headline rises word by word, the line under it · 850–1650 the line draws, Today's card lands (950–1650) · 1550–2250
// the date's card slides in and settles · 1700–2700 the marker travels Today → date · 2000–2600 usage, engines (cancel:
// at 2200–2800 the card fades to its outline) · 2600–3050 the confirmation line and the buttons; focus on the white
// button. Reduced motion: the final screen with one fade, no travelling marker.

const METRICS = [['prompts', 'prompt', 'Prompts'], ['competitors', 'competitor', 'Competitors'], ['logins', 'login', 'Logins']]
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const Grain = () => (
  <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full mix-blend-overlay opacity-[0.07]">
    <filter id="calm-grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" /></filter>
    <rect width="100%" height="100%" filter="url(#calm-grain)" />
  </svg>
)
const EngineMark = ({ e }) => (
  <span className="grid size-6 place-items-center" style={{ '--color-icon-mono': 'var(--done-fg)' }}>
    {e.engine ? <PlatformIcon id={e.engine} size={24} /> : <PerplexityMark />}
  </span>
)
const btn = 'inline-flex h-11 items-center justify-center rounded-full px-6 text-small font-medium outline-none'
const white = `${btn} bg-[var(--done-fg)] text-[var(--done-ink)] transition-transform duration-150 active:scale-[.97] focus-visible:ring-2 focus-visible:ring-[var(--done-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--done-ink)]`
const outlined = `${btn} border border-[var(--done-faint)] transition-colors duration-150 hover:bg-[var(--done-faint)] focus-visible:ring-2 focus-visible:ring-[var(--done-fg)]`

// mode 'downgrade': from (the plan they keep until `date`) → to · mode 'cancel': from ends on `date`
// mode 'processing': a bank payment for `to` (amount, last4), expected to clear on `date`; from: the plan they stay on
// until then, or null for a new signup · onDashboard()
// usage { prompts, competitors, logins } (downgrade) · price (cancel: the renewal price, for the "Keep my plan" confirm)
// onPlan({ defer, kept }) · onKeep() (the change is withdrawn / the plan resumed; called when they leave)
export default function CalmMoment({ mode, from, to = null, date, email, usage = null, kept = false, price = null, amount = null, last4 = null, handoff = null, onPlan, onKeep, onDashboard }) {
  const root = useRef(null)
  const tlRef = useRef(null)
  const [said, setSaid] = useState('')
  const [step, setStep] = useState('done') // done · confirm · kept
  const reduce = reducedMotion()
  const down = mode === 'downgrade'
  const proc = mode === 'processing'
  const cancel = mode === 'cancel'
  const day = shortDate(date)
  const head = proc ? 'Payment on its way' : step === 'kept' ? (down ? `You’re staying on ${from.name}` : 'Your plan is back on') : down ? `${to.name} starts ${day}` : `${from.name} ends ${day}`
  const sub = proc ? (from ? BANK_NOTICE_CHANGE : BANK_WAIT) : step === 'kept' ? `Nothing changes. It renews ${day}.` : down ? 'Nothing changes today. You won’t be charged until then.' : 'You keep everything until then. Nothing more will be charged.'
  // kept.engines (Choose what to keep): the engines the client kept, and the ones paused from the date
  const kept_ = kept?.engines ?? null
  const leaving = kept_ ? kept_.off : down ? from.engines.filter((e) => !to.engines.some((o) => o.label === e.label)) : []
  const staying = kept_ ? kept_.on : to?.engines ?? []
  const rows = down ? METRICS.filter(([k]) => to[k] != null).map(([k, word, label]) => ({ k, word, label, used: usage?.[k] ?? 0, limit: to[k], was: from[k] })) : []
  // kept (Choose what to keep, owner 2026-12-02): the client chose what stays, so nothing reads as over
  const over = kept ? [] : rows.filter((r) => r.used > r.limit)
  const hand = !reduce && handoff ? handoff : null

  useLayoutEffect(() => {
    const el = root.current
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    const sayT = setTimeout(() => setSaid(proc ? `Payment submitted. ${to.name} starts when it clears, around ${day}.` : down ? `Change scheduled. ${to.name} starts ${day}.` : `Plan cancelled. ${from.name} ends ${day}.`), 120)
    const focusMain = () => el.querySelector('[data-calm-main]')?.focus({ preventScroll: true })
    // the timeline's line: between the two points, whichever way the layout runs (across on wide screens, down on phones)
    const q = gsap.utils.selector(el)
    const placeLine = () => {
      const box = q('[data-d="tl"]')[0]?.getBoundingClientRect()
      const line = q('[data-d="line"]')[0]
      if (!box || !line) return null
      const [a, b] = q('[data-d="pt"]').map((p) => { const r = p.getBoundingClientRect(); return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top } })
      if (!a || !b) return null
      const across = Math.abs(b.x - a.x) > Math.abs(b.y - a.y)
      Object.assign(line.style, across ? { left: `${a.x}px`, top: `${a.y - 0.5}px`, width: `${b.x - a.x}px`, height: '1px', transformOrigin: '0 50%' } : { left: `${a.x - 0.5}px`, top: `${a.y}px`, width: '1px', height: `${b.y - a.y}px`, transformOrigin: '50% 0' })
      return { a, b, across }
    }
    const geo = placeLine()
    window.addEventListener('resize', placeLine)
    const ctx = gsap.context(() => {
      if (reduce) { gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none', onComplete: focusMain }); return undefined }
      const vw = window.innerWidth
      const vh = window.innerHeight
      const tl = gsap.timeline({ onComplete: focusMain })
      tlRef.current = tl
      // 1. the handoff: the panel opens to the screen, the ink fades in over it
      if (hand) {
        const p = hand.panel
        const copy = hand.panelEl?.cloneNode(true)
        if (copy) {
          copy.removeAttribute('data-cx-summary')
          copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
          Object.assign(copy.style, { position: 'absolute', left: `${p.left}px`, top: `${p.top}px`, width: `${p.width}px`, height: `${p.height}px`, margin: '0' })
          q('[data-d="ghost"]')[0].append(copy)
          tl.to(copy, { opacity: 0, duration: 0.25, ease: 'power1.in' }, 0.1)
        }
        tl.fromTo('[data-d="ghost"]', { clipPath: `inset(${p.top}px ${vw - p.right}px ${vh - p.bottom}px ${p.left}px round 16px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.55, ease: 'power3.inOut' }, 0)
          .fromTo('[data-d="ink"]', { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power1.inOut' }, 0.06)
          .set('[data-d="ghost"]', { autoAlpha: 0 }, 0.7)
      } else tl.fromTo('[data-d="ink"]', { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, 0)
      // 2. the headline, word by word; the line under it
      const H = hand ? 0.45 : 0.15
      tl.fromTo('[data-d="w"]', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05 }, H)
        .fromTo('[data-d="sub"]', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, H + 0.25)
      // 3. the timeline: the points, the line drawing, Today's card, then the date's card
      const T = H + 0.4
      tl.fromTo('[data-d="pt"], [data-d="when"]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'none', stagger: 0.1 }, T)
        .fromTo('[data-d="line"]', geo?.across === false ? { scaleY: 0 } : { scaleX: 0 }, geo?.across === false ? { scaleY: 1, duration: 0.8, ease: 'power2.inOut' } : { scaleX: 1, duration: 0.8, ease: 'power2.inOut' }, T)
        .fromTo('[data-d="card-a"]', { autoAlpha: 0, y: 28, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' }, T + 0.1)
        .fromTo('[data-d="cap-a"]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'none' }, T + 0.5)
        .fromTo('[data-d="card-b"]', geo?.across === false ? { autoAlpha: 0, y: 40 } : { autoAlpha: 0, x: 60 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.7, ease: 'power3.out' }, T + 0.7)
        .fromTo('[data-d="cap-b"]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'none' }, T + 1.1)
      if (geo) {
        tl.fromTo('[data-d="marker"]', { x: geo.a.x, y: geo.a.y, autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: 'none' }, T + 0.85)
          .to('[data-d="marker"]', { x: geo.b.x, y: geo.b.y, duration: 1, ease: 'power2.inOut' }, T + 0.85)
          .to('[data-d="marker"]', { autoAlpha: 0, duration: 0.25, ease: 'none' }, T + 1.8)
      }
      // cancel: the date's card fades to its outline
      if (cancel) tl.fromTo('[data-d="solid-b"]', { opacity: 1 }, { opacity: 0, duration: 0.6, ease: 'power1.inOut' }, T + 1.35)
      // 4. usage and engines (downgrade); the end
      const U = T + 1.15
      tl.fromTo('[data-d="row"]', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.1 }, U)
        .fromTo('[data-d="end"]', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: 0.08 }, U + 0.6)

      // the spotlight follows the pointer (not on touch)
      if (!window.matchMedia('(pointer: coarse)').matches) {
        const spot = q('[data-d="spot"]')[0]
        const half = spot.offsetWidth / 2
        gsap.set(spot, { x: vw / 2 - half, y: vh * 0.3 - half })
        const sx = gsap.quickTo(spot, 'x', { duration: 0.9, ease: 'power3' })
        const sy = gsap.quickTo(spot, 'y', { duration: 0.9, ease: 'power3' })
        let raf = 0
        let last = null
        const apply = () => { raf = 0; sx(last.clientX - half); sy(last.clientY - half) }
        const onMove = (e) => { last = e; if (!raf) raf = requestAnimationFrame(apply) }
        window.addEventListener('pointermove', onMove, { passive: true })
        return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
      }
      return undefined
    }, el)
    const onKey = (e) => { if (e.key === 'Escape') skip() }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(sayT); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', placeLine); ctx.revert(); tlRef.current = null; html.style.overflow = overflow }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const skip = () => { const tl = tlRef.current; if (tl && tl.progress() < 1) tl.progress(1) }
  const stop = (fn) => (e) => { e.stopPropagation(); skip(); fn() }
  const focusSoon = (sel) => requestAnimationFrame(() => root.current?.querySelector(sel)?.focus({ preventScroll: true }))
  const ask = () => { setStep('confirm'); focusSoon('[data-calm-confirm]') }
  const keep = () => {
    setStep('kept'); setSaid(down ? `Change withdrawn. You’re staying on ${from.name}.` : `Your plan is back on. It renews ${day}.`)
    if (!reduce) gsap.to(root.current.querySelectorAll('[data-d="col-b"], [data-d="marker"], [data-d="row"]'), { autoAlpha: 0, duration: 0.3, ease: 'power1.out' })
    else root.current.querySelectorAll('[data-d="col-b"], [data-d="row"]').forEach((n) => { n.style.visibility = 'hidden' })
    focusSoon('[data-calm-main]')
  }
  const leave = () => {
    const el = root.current
    const kept = step === 'kept'
    if (kept) onKeep?.()
    // downgrade: both cards shrink into their plans on Plans (only the kept one after a withdraw); cancel: a fade
    const faces = down && !reduce ? [['[data-d="face-a"]', from.id], ...(kept ? [] : [['[data-d="face-b"]', to.id]])].map(([s, planId]) => ({ face: el.querySelector(s), planId })) : []
    if (!down && !reduce) { gsap.to(el, { opacity: 0, duration: 0.35, ease: 'power1.inOut', onComplete: () => onPlan({ kept }) }); return } // cancel, processing: the ink fades off
    if (!faces.length || faces.some((f) => !f.face)) { onPlan({ kept }); return }
    gsap.to(el.querySelectorAll('h1, [data-d="sub"], [data-d="tl-ui"], [data-d="cap-a"], [data-d="cap-b"], [data-d="row"], [data-d="end"], [data-d="confirm"]'), { autoAlpha: 0, duration: 0.25, ease: 'power1.out' })
    flyToPlans(faces, () => onPlan({ defer: true, kept }), 0.25)
  }

  const words = head.replace(day, day.replace(' ', '\u00a0')).split(' ') // the date never breaks
  return (
    <div ref={root} onClick={skip} className="done fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden font-sans text-[var(--done-fg)]">
      <p role="status" aria-live="polite" className="sr-only">{said}</p>
      {hand && <div data-d="ghost" aria-hidden className="pointer-events-none fixed inset-0 bg-[var(--cx-panel)]" style={{ clipPath: `inset(${hand.panel.top}px ${window.innerWidth - hand.panel.right}px ${window.innerHeight - hand.panel.bottom}px ${hand.panel.left}px round 16px)` }} />}
      <div data-d="ink" aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden bg-[var(--done-ink)]" style={hand ? { opacity: 0 } : undefined}>
        <div data-d="spot" className="absolute left-0 top-0 size-[760px] rounded-full bg-[var(--done-spot)] blur-[110px] will-change-transform" />
        <Grain />
      </div>

      <div className="relative mx-auto flex min-h-full w-full max-w-[980px] flex-col items-center justify-center px-6 py-10 text-center">
        <h1 aria-label={head} className="text-headline md:text-display">
          {words.map((w, i) => <span key={`${step}-${i}`} aria-hidden>{i > 0 && ' '}<span data-d="w" className="inline-block">{w}</span></span>)}
        </h1>
        <p data-d="sub" className="mt-4 text-body text-[var(--done-muted)]">{sub}</p>

        {/* the timeline */}
        <div data-d="tl" className="relative mt-10 grid w-full grid-cols-1 gap-y-10 text-left md:mt-12 md:grid-cols-2 md:gap-x-16 md:text-center">
          <span data-d="line" aria-hidden className="absolute bg-[var(--done-tl-line)]" />
          <span data-d="marker" aria-hidden className="absolute left-0 top-0 -ml-[5px] -mt-[5px] size-2.5 rounded-full bg-[var(--done-fg)] opacity-0 shadow-[0_0_0_4px_var(--done-ink)]" />
          <div data-d="col-a" className="relative flex flex-col pl-8 md:items-center md:pl-0">
            <div data-d="tl-ui" className="flex items-center gap-3 md:flex-col md:gap-2">
              <span data-d="pt" aria-hidden className="absolute left-[3px] top-[5px] size-2.5 rounded-full bg-[var(--done-fg)] md:static" />
              <span data-d="when" className="text-small font-medium">Today</span>
            </div>
            <div data-d="card-a" className="relative z-[1] mt-4 w-full max-w-[360px] md:mt-5"><div data-d="face-a">{proc && !from ? <PlanCard plan={to} outline /> : <PlanCard plan={from} />}</div></div>
            <p data-d="cap-a" className="relative z-[2] mt-3 text-small text-[var(--done-cap)]">{proc ? (from ? `You stay on ${from.name} until it clears` : 'Payment processing') : step === 'kept' ? `You’re on ${from.name}` : `You keep ${from.name} until ${day}`}</p>
          </div>
          <div data-d="col-b" className="relative flex flex-col pl-8 md:items-center md:pl-0">
            <div data-d="tl-ui" className="flex items-center gap-3 md:flex-col md:gap-2">
              <span data-d="pt" aria-hidden className="absolute left-[3px] top-[5px] size-2.5 rounded-full border border-[var(--done-fg)] bg-[var(--done-ink)] md:static" />
              <span data-d="when" className="text-small font-medium">{proc ? `Around ${day}` : day}</span>
            </div>
            <div data-d="card-b" className="mt-4 w-full max-w-[360px] md:mt-5">
              {proc && !from ? <PlanCard plan={to} />
                : down || proc
                ? <div className="origin-top-left scale-[0.9] opacity-60 md:origin-center"><div data-d="face-b"><PlanCard plan={to} /></div></div>
                : <div className="relative"><PlanCard plan={from} outline /><div data-d="solid-b" aria-hidden className="absolute inset-0 opacity-0"><PlanCard plan={from} /></div></div>}
            </div>
            <p data-d="cap-b" className="relative z-[2] mt-3 text-small text-[var(--done-cap)]">{proc ? `${to.name} starts when it clears` : down ? `Starts ${day}` : 'Access ends'}</p>
          </div>
        </div>

        {/* what changes, with the usage (downgrade) */}
        {down && (
          <div data-d="row" className="mt-10 w-full max-w-[600px]">
            <div className="grid grid-cols-3 divide-x divide-[var(--done-line)]">
              {rows.map((r) => {
                const isOver = !kept && r.used > r.limit
                return (
                  <div key={r.k} className="flex min-w-0 flex-col items-center px-2">
                    <span className={`tabular-nums ${isOver ? 'text-[var(--done-warn)]' : ''}`}><span className="text-kpi">{r.used}</span> <span className={`text-small ${isOver ? '' : 'text-[var(--done-muted)]'}`}>of {r.limit}</span>{r.was != null && r.was !== r.limit && <span data-calm-delta className="ml-1.5 text-small font-medium text-[var(--done-muted)]"><span className="sr-only">, </span>{r.limit < r.was ? '−' : '+'}{Math.abs(r.limit - r.was)}</span>}</span>
                    <span className="mt-1 text-small text-[var(--done-muted)]">{r.label}</span>
                  </div>
                )
              })}
            </div>
            {kept && <p data-calm-kept className="mx-auto mt-5 max-w-[520px] text-small text-[var(--done-muted)] text-pretty">What you didn’t keep is paused from {day}, not deleted. You can change what you keep until then.</p>}
            {over.length > 0 && (
              <p className="mx-auto mt-5 max-w-[520px] text-small text-[var(--done-warn)] text-pretty">
                You’ll keep {over.map((r) => plural(r.used, r.word)).join(' and ')} on {to.name}, but can’t add more. Remove {over.map((r) => plural(r.used - r.limit, r.word)).join(' and ')} before {day}, or stay on {from.name}.
              </p>
            )}
          </div>
        )}
        {down && (
          <div data-d="row" className="mt-8 flex flex-col items-center">
            <ul aria-label={`AI engines on ${to.name}: ${staying.map((e) => e.label).join(', ')}${leaving.length ? `. Not on ${to.name} from ${day}: ${leaving.map((e) => e.label).join(', ')}` : ''}`} className="flex flex-wrap items-start justify-center gap-5">
              {staying.map((e) => <li key={e.label} title={e.label}><EngineMark e={e} /></li>)}
              {leaving.length > 0 && (
                <li className="flex flex-col items-center">
                  <span className="flex gap-5 opacity-35">{leaving.map((e) => <span key={e.label} title={`${e.label}: not on ${to.name} from ${day}`}><EngineMark e={e} /></span>)}</span>
                </li>
              )}
            </ul>
            <span className="mt-3 text-small text-[var(--done-muted)]">{kept_ ? <>{staying.map((e) => e.label).join(' and ')} kept{leaving.length > 0 && <> · {leaving.map((e) => e.label).join(', ')} paused from {day}</>}</> : <>{to.enginesLabel}{leaving.length > 0 && <> · {leaving.map((e) => e.label).join(' and ')} not on {to.name} from {day}</>}</>}</span>
          </div>
        )}
        {proc && (
          <p data-d="row" data-calm-processing className="mt-10 max-w-[600px] text-small text-[var(--done-muted)] text-pretty">
            <span className="font-medium text-[var(--done-fg)] tabular-nums">{amount}</span> from your bank account ending <span className="tabular-nums">{last4}</span>. {from ? 'Until then nothing changes, and no other plan change can be made.' : 'Until then nothing changes.'} We’ll email you either way.
          </p>
        )}
        {cancel && <p data-d="row" className="mt-10 max-w-[520px] text-small text-[var(--done-muted)] text-pretty">After {day}: scans stop, your dashboard is kept for 90 days, and your invoices stay available.</p>}

        {/* the confirmation line and the way on; Keep … asks first, right here */}
        <p data-d="end" className="mt-8 text-small text-[var(--done-muted)]">We’ve sent a confirmation to {email}.</p>
        {step === 'confirm' ? (
          <div data-d="confirm" role="group" aria-label="Keep my plan?" className="mt-5 flex w-full max-w-[420px] flex-col items-center gap-4 rounded-2xl border border-[var(--done-line)] px-5 py-4">
            <p className="text-small"><span className="font-medium">Keep my plan?</span> <span className="text-[var(--done-muted)]">{down ? `Your change to ${to.name} will be withdrawn.` : `It renews ${day}${price != null ? ` at ${price} per month` : ''}.`}</span></p>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row-reverse">
              <button type="button" data-calm-confirm onClick={stop(keep)} className={white}>Keep my plan</button>
              <button type="button" onClick={stop(() => { setStep('done'); focusSoon('[data-calm-keep]') })} className={outlined}>Not now</button>
            </div>
          </div>
        ) : (
          <div data-d="end" className="mt-5 flex w-full max-w-[342px] flex-col gap-2 sm:w-auto sm:max-w-none sm:flex-row-reverse">
            <button type="button" data-calm-main data-cx-see-plan onClick={stop(leave)} className={white}>{down ? 'See my plan' : 'See billing'}</button>
            {proc && <button type="button" data-calm-dashboard onClick={stop(() => onDashboard?.())} className={outlined}>Go to the dashboard</button>}
            {!proc && step !== 'kept' && <button type="button" data-calm-keep onClick={stop(ask)} className={outlined}>Keep my plan</button>}
          </div>
        )}
      </div>
    </div>
  )
}
