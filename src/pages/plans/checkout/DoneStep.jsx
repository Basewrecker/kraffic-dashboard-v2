import { useEffect, useState } from 'react'
import { ArrowRight, Cpu, MessagesSquare, PhoneCall, Swords, Users } from 'lucide-react'
import { navigate } from '../../../router'
import { addMonths, shortDate, TODAY } from '../../../billing/format.js'
import { WORKSPACE } from '../../../billing/state.js'
import { reducedMotion } from '../../../lib/motionTokens'
import { EngineRow } from './parts'

// Step 4 · Done (billing round 2). In the page, on ink: the ring closes into a check, one pulse, "You're on <plan>"
// rises word by word, then each limit counts from the old plan to the new with the gain in green (~2.5s; a click
// anywhere skips to the end). Under it, "What's new for you": each unlocked thing with its next step.
// A downgrade: "<plan> starts <date>", the new limits shown as they will be, nothing counted, no green.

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
        <span className="text-[32px] leading-9 md:text-[48px] md:leading-[52px] font-bold tracking-[-0.035em] tabular-nums">{n}</span>
        {count && delta > 0 && <span className="mo-fade text-[15px] leading-5 font-semibold tabular-nums text-[var(--moment-up)]" style={{ '--d': `${at + 820}ms` }}>+{delta}</span>}
      </span>
      {from != null && from !== to && <span className="mt-0.5 text-[12px] leading-4 text-[var(--moment-muted)] tabular-nums">was {from}</span>}
    </div>
  )
}

// what the new plan unlocks, each with the one thing to do next
function newFor(plan, current, change) {
  if (!current || change.kind !== 'upgrade') return []
  const d = change.deltas
  const names = change.added.map((e) => e.label)
  return [
    d.prompts > 0 && { icon: MessagesSquare, big: `+${d.prompts}`, what: 'prompts tracked', next: `Add ${change.room} prompts`, to: 'Prompt Hub', href: '/tracker' },
    d.competitors > 0 && { icon: Swords, big: `+${d.competitors}`, what: 'competitors per brand', next: `Track ${d.competitors} more competitors`, to: 'Brand Setup', href: '/brands' },
    change.added.length > 0 && { icon: Cpu, big: `+${change.added.length}`, what: names.join(' and '), engines: change.added, next: 'See them from the next refresh', to: 'Visibility Overview', href: '/overview' },
    d.logins > 0 && { icon: Users, big: `+${d.logins}`, what: `team login${d.logins === 1 ? '' : 's'}`, next: `Invite ${d.logins} teammate${d.logins === 1 ? '' : 's'}`, to: 'Team', href: '/team' },
    plan.call !== current.call && { icon: PhoneCall, big: plan.call.split(' ')[0], what: plan.call.split(' ').slice(1).join(' '), next: 'We’ll email you a time for the first one', to: null, href: null, wide: true },
  ].filter(Boolean)
}

export default function DoneStep({ plan, current, change, onDashboard, onPlan }) {
  const [skip, setSkip] = useState(false)
  const down = change.deferred
  const up = change.kind === 'upgrade' && current
  const words = down ? [plan.name, 'starts', shortDate(change.startsOn)] : ['You’re', 'on', plan.name]
  const stop = (fn) => (e) => { e.stopPropagation(); fn(e) }
  const items = newFor(plan, current, change)
  const go = (href) => navigate(`${href}?billing=live&sub=active&now=${plan.id}`)
  return (
    <>
      <div className="min-w-0">
        {/* the moment: ~2.5s; a click anywhere skips to the end */}
        <div role="status" data-skip={skip ? '' : undefined} onClick={() => setSkip(true)} aria-label={down ? `${plan.name} starts ${shortDate(change.startsOn)}` : `You’re on ${plan.name}`}
          className="moment ck-done relative flex min-h-[500px] flex-col items-center justify-center overflow-hidden rounded-[24px] border border-[var(--moment-edge)] bg-[var(--moment-bg)] px-6 py-14 text-center text-[var(--moment-fg)] shadow-[var(--shadow-raised)]">
          <span aria-hidden className="mo-pulse pointer-events-none absolute left-1/2 top-[124px] h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--moment-faint)]" style={{ '--mo-reach': 14 }} />
          <svg viewBox="0 0 40 40" width="96" height="96" aria-hidden className="relative">
            <circle cx="20" cy="20" r="17" fill="none" stroke="var(--moment-faint)" strokeWidth="2.5" />
            <circle cx="20" cy="20" r="17" fill="none" stroke="var(--moment-fg)" strokeWidth="2.5" strokeLinecap="round" pathLength="100" transform="rotate(-90 20 20)" className="ck-ring-draw" />
            <circle cx="20" cy="20" r="18.5" fill="var(--moment-fg)" className="mo-disc ck-late" />
            <path d="M13 20.5l4.6 4.6L27.5 15" fill="none" stroke="var(--moment-bg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength="30" className="mo-check ck-late" />
          </svg>
          <h1 className="relative mt-8 text-[40px] leading-[44px] font-bold tracking-[-0.04em] md:text-display">{words.map((w, i) => <span key={w} className="mo-word" style={{ '--d': `${780 + i * 80}ms` }}>{w}{i < words.length - 1 ? ' ' : ''}</span>)}</h1>
          <p className="mo-fade relative mt-5 text-[15px] leading-[22px] text-[var(--moment-muted)]" style={{ '--d': '1050ms' }}>
            {down ? <>You keep {current?.name} until then. Nothing was charged today.</> : <>Payment received. Your new limits are live{up ? ', right now' : ''}.</>}
          </p>
          <div className="mo-rise relative mt-9 grid w-full max-w-[600px] grid-cols-3 gap-4" style={{ '--d': '1150ms' }}>
            {[['Prompts', 'prompts'], ['Competitors', 'competitors'], ['Logins', 'logins']].map(([l, k], i) => (
              <Gain key={k} label={l} from={current && current.id !== plan.id ? current[k] : null} to={plan[k]} skip={skip} at={1250 + i * 90} count={!down} />
            ))}
          </div>
          <div className="mo-fade relative mt-10 flex flex-col items-center gap-5" style={{ '--d': '2250ms' }}>
            <p className="max-w-[460px] text-[14px] leading-5 text-[var(--moment-muted)] text-pretty">Your receipt is on its way to {WORKSPACE.owner}. {down ? <>{plan.name} renews monthly from {shortDate(change.startsOn)}.</> : <>Renews {shortDate(addMonths(TODAY, 1))}.</>}</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button type="button" onClick={stop(onPlan)} className="inline-flex h-11 items-center justify-center rounded-full border border-[var(--moment-faint)] px-5 text-[14px] font-medium outline-none transition-colors duration-150 hover:bg-[var(--moment-faint)] focus-visible:ring-2 focus-visible:ring-[var(--moment-fg)]">See my plan</button>
              <button type="button" onClick={stop(onDashboard)} className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--moment-fg)] px-5 text-[14px] font-medium text-[var(--moment-bg)] outline-none transition-transform duration-150 active:scale-[.97] focus-visible:ring-2 focus-visible:ring-[var(--moment-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--moment-bg)]">Go to the dashboard</button>
            </div>
          </div>
        </div>

        {/* what's new: each unlocked thing, with the next step */}
        {items.length > 0 && (
          <section aria-label="What’s new for you" className="mt-8">
            <h2 className="enter text-[20px] leading-7 font-semibold tracking-[-0.015em] text-stone-900" style={{ '--i': 0, '--d0': skip ? '0ms' : '2300ms' }}>What’s new for you</h2>
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {items.map((it, k) => {
                const I = it.icon
                const inner = (
                  <>
                    <span className="flex items-start justify-between gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-tint text-stone-700"><I size={18} strokeWidth={1.75} aria-hidden /></span>
                      {it.engines && <EngineRow engines={it.engines} size={18} pick="done" />}
                    </span>
                    <span className={`flex items-baseline gap-2 ${it.wide ? 'mt-4 sm:mt-0' : 'mt-4'}`}><b className="text-[28px] leading-8 font-bold tracking-[-0.02em] text-stone-900 tabular-nums">{it.big}</b><span className="text-[14px] leading-5 text-stone-600">{it.what}</span></span>
                    <span className={`flex items-center gap-1.5 text-[14px] leading-5 font-medium text-stone-900 ${it.wide ? 'pt-4 sm:ml-auto sm:pt-0' : 'mt-auto pt-4'}`}>
                      {it.next}{it.to && <><ArrowRight size={14} aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5" /><span className="font-normal text-stone-500">{it.to}</span></>}
                    </span>
                  </>
                )
                return (
                  <li key={it.what} className={`enter flex ${it.wide ? 'sm:col-span-2' : ''}`} style={{ '--i': k + 1, '--d0': skip ? '0ms' : '2300ms' }}>
                    {it.href
                      ? <button type="button" onClick={() => go(it.href)} className="lift group flex w-full flex-col rounded-[20px] border border-line bg-surface p-5 text-left outline-none transition-[border-color,transform] duration-200 hover:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus">{inner}</button>
                      : <div className={`flex w-full flex-col rounded-[20px] border border-line bg-surface p-5 ${it.wide ? 'sm:flex-row sm:items-center sm:gap-4' : ''}`}>{inner}</div>}
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
