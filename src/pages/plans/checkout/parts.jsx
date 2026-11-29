import { useLayoutEffect, useRef } from 'react'
import { AlertCircle, ArrowLeft, Lock, UserRound } from 'lucide-react'
import { motionMs, motionValue, reducedMotion } from '../../../lib/motionTokens'
import Logo from '../../../components/ui/Logo'
import { PlatformIcon } from '../../../components/dashboard/icons'
import SiteLogo from '../../../components/ui/SiteLogo'

// The checkout's shared pieces (billing round 2). Steps, inputs, the step's pill button, engine marks, chips, the frame.
export const STEPS = [['plan', 'Plan'], ['details', 'Details'], ['payment', 'Payment'], ['done', 'Done']]
export const stepIndex = (s) => STEPS.findIndex(([x]) => x === s)
export const digits = (s) => s.replace(/\D/g, '')

// ---------------------------------------------------------------- the stepper (round 3)
// advancing: the line to the next step draws (transform), then that step's dot fills with ink from the centre; a
// finished step's number gives way to a check that draws in (stroke). Reduced motion: the final state at once
export function Stepper({ at, onGo }) {
  const i = stepIndex(at)
  return (
    <>
      <ol className="hidden items-center md:flex" aria-label="Checkout steps">
        {STEPS.map(([id, label], k) => {
          const done = k < i || at === 'done'
          const filled = k <= i
          return (
            <li key={id} className="flex items-center">
              {k > 0 && (
                <span aria-hidden className="relative mx-3 h-[2px] w-16 overflow-hidden rounded-full bg-[var(--color-line)]">
                  <span className="absolute inset-0 origin-left rounded-full bg-ink transition-transform duration-[var(--motion-morph-long)] ease-[var(--motion-ease-out)] motion-reduce:transition-none" style={{ transform: `scaleX(${k <= i ? 1 : 0})`, transitionDelay: k <= i ? '0ms' : '160ms' }} />
                </span>
              )}
              <button type="button" disabled={k >= i || at === 'done'} onClick={() => onGo(id)} aria-current={k === i ? 'step' : undefined}
                className="flex items-center gap-2 rounded-full text-[13px] leading-[18px] outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default enabled:hover:[&>span:last-child]:text-stone-900">
                <span className={`relative grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums transition-shadow duration-200 ${k === i && at !== 'done' ? 'shadow-[0_0_0_4px_var(--ck-ring)]' : ''}`}>
                  <span aria-hidden className={`absolute inset-0 rounded-full border ${filled ? 'border-ink' : 'border-[var(--color-line-strong)]'}`} />
                  {/* the ink fill grows from the centre once the line has reached it */}
                  <span aria-hidden className="absolute inset-0 rounded-full bg-ink transition-transform duration-[var(--motion-morph-long)] ease-[var(--motion-spring)] motion-reduce:transition-none" style={{ transform: `scale(${filled ? 1 : 0})`, transitionDelay: filled ? '260ms' : '0ms' }} />
                  {done
                    ? <svg viewBox="0 0 14 14" width="13" height="13" aria-label="Done" className="relative text-on-ink"><path d="M3 7.4l2.6 2.6L11 4.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="ck3-draw" style={{ '--d': k === i - 1 ? '120ms' : '0ms' }} /></svg>
                    : <span className={`relative transition-colors duration-200 ${filled ? 'text-on-ink delay-200' : 'text-stone-500'}`}>{k + 1}</span>}
                </span>
                <span className={`transition-colors duration-150 ${k === i ? 'font-semibold text-stone-900' : k < i ? 'text-stone-700' : 'text-stone-500'}`}>{label}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {/* phones: "Step 2 of 4" and a bar */}
      <div className="w-full md:hidden">
        <p className="text-[13px] leading-[18px] text-stone-600">Step <span className="font-semibold text-stone-900 tabular-nums">{i + 1}</span> of 4 · {STEPS[i][1]}</p>
        <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-tint">
          <span className="block h-full origin-left rounded-full bg-ink transition-transform duration-[var(--motion-morph-long)] ease-[var(--motion-ease-out)] motion-reduce:transition-none" style={{ transform: `scaleX(${(i + 1) / 4})` }} />
        </span>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- inputs: label above, a rounded field
export const fieldCls = (err) => `h-11 w-full rounded-xl border bg-[var(--color-surface-raised)] px-3.5 text-[15px] leading-5 text-stone-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-stone-400 disabled:cursor-not-allowed disabled:opacity-60 focus:ring-[3px] focus:ring-[var(--ck-ring)] ${err ? 'border-negative' : 'border-line hover:border-[var(--color-line-strong)] focus:border-[var(--ck-focus-line)]'}`
export function Field({ id, label, optional, hint, account, error, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] leading-[18px] font-medium text-stone-700">
        <span>{label}{optional && <span className="font-normal text-stone-500"> (optional)</span>}</span>
        {/* prefilled from the account: a small hint, gone once they edit it */}
        {account && <span className="ck-fade inline-flex items-center gap-1 text-[12px] leading-4 font-normal text-stone-500"><UserRound size={12} aria-hidden />From your account</span>}
      </label>
      {children}
      {error ? <p className="mt-1.5 flex items-center gap-1.5 text-[12px] leading-4 text-negative"><AlertCircle size={13} aria-hidden />{error}</p>
        : hint ? <p className="mt-1.5 text-[12px] leading-4 text-stone-500 text-pretty">{hint}</p> : null}
    </div>
  )
}

// the step's heading: the page title (40px) and one line under it
export const Heading = ({ children, sub, aside, i = 0 }) => (
  <div className="enter mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between" style={{ '--i': i }}>
    <div className="min-w-0">
      <h1 className="text-[32px] leading-9 font-semibold tracking-[-0.03em] text-stone-900 md:text-[40px] md:leading-[44px]">{children}</h1>
      {sub && <p className="mt-2 text-[15px] leading-[22px] text-stone-600 text-pretty">{sub}</p>}
    </div>
    {aside}
  </div>
)

// the step's pill button: press 0.97; while paying it fills left to right as a progress bar; once paid (`done`) the
// bar completes, the pill closes into a circle (clip-path) and a check draws in, then the Done step takes over
export function PillButton({ label, onClick, busy, busyLabel = 'Processing payment…', off, full = true, big = false, done = false }) {
  const h = big ? 'h-12 text-[16px]' : 'h-11 text-[15px]'
  if (off) {
    return (
      <span tabIndex={0} aria-label={`${label}. ${off}`} className="group/pb relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus">
        <button type="button" disabled className={`${h} w-full cursor-not-allowed rounded-full bg-ink px-5 font-medium text-on-ink opacity-40`}>{label}</button>
        <span role="tooltip" className="tip-dark pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-max max-w-[280px] -translate-x-1/2 opacity-0 transition-opacity duration-150 group-hover/pb:opacity-100 group-focus-visible/pb:opacity-100">{off}</span>
      </span>
    )
  }
  return (
    <button type="button" onClick={onClick} disabled={busy || done} aria-busy={(busy && !done) || undefined} data-ck-primary data-done={done ? '' : undefined}
      className={`ck3-morph relative inline-flex ${h} items-center justify-center overflow-hidden rounded-full bg-ink px-5 leading-5 font-medium text-on-ink outline-none transition-[background-color,transform] duration-150 hover:bg-ink-hover active:scale-[.97] focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-default motion-reduce:transform-none ${full ? 'w-full' : ''}`}>
      <span aria-hidden data-run={busy && !done ? '' : undefined} data-done={done ? '' : undefined} className="pay-bar ck-pay-bar absolute inset-0 bg-[var(--ck-pay-fill)] motion-reduce:hidden" />
      {done
        ? <span role="status" className="relative grid place-items-center"><span className="sr-only">Paid</span><svg aria-hidden viewBox="0 0 20 20" width="22" height="22"><path d="M4.5 10.4l3.6 3.6 7.4-7.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="ck3-draw" style={{ '--d': '180ms' }} /></svg></span>
        : <span className="relative inline-flex items-center gap-2 tabular-nums">{busy && <span aria-hidden className="ck-spin h-4 w-4 rounded-full border-2 border-[var(--ck-pay-fill)] border-t-[var(--on-ink)]" />}{busy ? busyLabel : label}</span>}
    </button>
  )
}

// an engine's mark (Perplexity is a site logo)
export function EngineMark({ e, size = 16 }) {
  if (e.engine) return <PlatformIcon id={e.engine} size={size} />
  return <SiteLogo domain={e.domain} name={e.label} className={`shrink-0 rounded-[4px] ${size >= 20 ? 'h-5 w-5' : size >= 16 ? 'h-4 w-4' : 'h-3.5 w-3.5'}`} initialClass="text-[8px]" />
}
// a row of engine marks; `fresh` ones slide in (their key changes with the plan, so they replay on a new pick)
export function EngineRow({ engines, fresh = [], gone = [], size = 16, pick = '', slide = true }) {
  const is = (list, e) => list.some((x) => x.label === e.label)
  return (
    <span className="inline-flex items-center gap-1.5">
      {engines.map((e, k) => (
        <span key={`${pick}-${e.label}`} title={e.label} data-eng={e.label} className={`grid place-items-center ${is(fresh, e) ? `${slide ? 'slide-in ' : ''}rounded-full ring-2 ring-[var(--ck-ring)] ring-offset-1 ring-offset-[var(--color-surface)]` : ''} ${is(gone, e) ? 'opacity-35' : ''}`} style={{ '--i': k }}>
          <EngineMark e={e} size={size} />
        </span>
      ))}
    </span>
  )
}

// the summary's engine marks (round 3): on a new pick the row re-arranges itself. The marks both plans have glide to
// their new places, the new ones pop in one by one, and the count beside them slides with the row's end (FLIP: the
// old place measured inside the row, then a transform back to none). Reduced motion: the new row at once
export function FlipEngines({ engines, size = 14, label }) {
  const row = useRef(null)
  const was = useRef(null)
  const key = engines.map((e) => e.label).join('|')
  useLayoutEffect(() => {
    const el = row.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const now = new Map([...el.querySelectorAll('[data-flip]')].map((n) => { const r = n.getBoundingClientRect(); return [n.dataset.flip, { x: r.left - box.left, y: r.top - box.top }] }))
    const before = was.current
    was.current = now
    if (!before || reducedMotion()) return
    let fresh = 0
    el.querySelectorAll('[data-flip]').forEach((n) => {
      const a = before.get(n.dataset.flip), b = now.get(n.dataset.flip)
      if (a) {
        if (a.x !== b.x || a.y !== b.y) n.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], { duration: motionMs('--motion-morph-long'), easing: motionValue('--motion-spring') })
      } else {
        n.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 120 + fresh++ * 60, easing: motionValue('--motion-spring'), fill: 'backwards' })
      }
    })
  }, [key])
  return (
    <span ref={row} className="relative inline-flex flex-wrap items-center gap-1.5">
      {engines.map((e) => <span key={e.label} data-flip={e.label} title={e.label} className="grid place-items-center"><EngineMark e={e} size={size} /></span>)}
      <span data-flip="__count" className="ml-1">{label}</span>
    </span>
  )
}

// a difference chip: "+100 prompts" — the number bold, the word regular. Neutral (tint): the green is the Done moment's
export const Chip = ({ children, strong = false, className = '', style }) => (
  <span style={style} className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[13px] leading-[18px] tabular-nums ${strong ? 'bg-ink text-on-ink' : 'bg-tint text-stone-700'} ${className}`}>{children}</span>
)

// the frame: no sidebar; back arrow + mark + "Checkout" left, the stepper centred, "Secure checkout" right
export function Shell({ step, onBack, onGo, children }) {
  return (
    <div className="min-h-screen bg-page">
      <header className="sticky top-0 z-30 border-b border-[var(--div)] bg-[color-mix(in_srgb,var(--color-page)_88%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-3 md:h-16 md:flex-row md:items-center md:px-8 md:py-0">
          <div className="flex items-center gap-2.5 md:w-56">
            <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 grid h-9 w-9 place-items-center rounded-lg text-stone-700 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus"><ArrowLeft size={18} aria-hidden /></button>
            <Logo size={24} />
            <span className="text-[16px] leading-6 font-semibold tracking-[-0.01em] text-stone-900">Checkout</span>
          </div>
          <div className="flex flex-1 justify-center"><Stepper at={step} onGo={onGo} /></div>
          <div className="hidden items-center justify-end gap-1.5 text-[13px] leading-[18px] text-stone-500 md:flex md:w-56"><Lock size={13} aria-hidden />Secure checkout</div>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] px-4 pb-44 pt-8 md:px-8 lg:pb-20 lg:pt-10">{children}</main>
    </div>
  )
}
