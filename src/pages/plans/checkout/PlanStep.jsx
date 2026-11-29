import { useLayoutEffect } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import RollNumber from '../../../plan/RollNumber'
import { deltaLabel } from '../../../billing/change.js'
import { money, shortDate, signedMoney } from '../../../billing/format.js'
import { TRACKED_COMPETITORS, billingState, priceOf } from '../../../billing/state.js'
import SiteLogo from '../../../components/ui/SiteLogo'
import { motionValue, reducedMotion } from '../../../lib/motionTokens'
import { Pending } from '../../../billing/ui.jsx'
import { GroupSwitch } from '../PlansPage'
import { Chip, EngineRow, Heading } from './parts'

// Step 1 · Choose your plan (billing round 2). Large plan cards with the price in display size, who each is for, the
// difference from the client's plan as chips, then "What you get with <plan>": their real usage before → after, the
// engines added, refresh and the review call. The summary sits beside it.

const D = ({ d }) => (d ? <><b className="font-semibold text-stone-900">{d.sign}{d.n}</b> {d.word}</> : null)

function PlanCard({ plan, on, mine, tag, change, current, locked, gone, readOnly, onPick, renews }) {
  const price = priceOf(plan.id)
  const d = change.deltas
  const chips = change.kind === 'upgrade' || change.kind === 'downgrade'
    ? [deltaLabel(d.prompts, 'prompt'), deltaLabel(d.competitors, 'competitor'), deltaLabel(d.engines, 'engine')].filter(Boolean)
    : []
  const disabled = locked || gone || readOnly
  const rows = [[plan.prompts, ' prompts'], [plan.competitors, ' competitors'], [plan.logins, ` login${plan.logins === 1 ? '' : 's'}`]]
  return (
    <button type="button" role="radio" aria-checked={on} aria-disabled={disabled || undefined} disabled={disabled} data-ck-plan={plan.id} data-on={on ? '' : undefined} onClick={() => onPick(plan.id)}
      className={`lift ck-card group relative flex min-w-0 flex-col rounded-[20px] border bg-surface p-6 text-left outline-none transition-[border-color,transform,opacity] duration-200 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-page)] disabled:cursor-default ${on ? 'border-ink shadow-[inset_0_0_0_1px_var(--ink)]' : 'border-line enabled:hover:border-[var(--color-line-strong)]'} ${gone ? 'opacity-50' : ''}`}>
      <span className="flex items-center gap-2 pr-9">
        <span className="truncate text-[18px] leading-6 font-semibold tracking-[-0.01em] text-stone-900">{plan.name}</span>
        {tag && <span className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[12px] leading-4 font-medium ${mine ? 'border border-[var(--color-line-strong)] text-stone-700' : 'bg-tint text-stone-600'}`}>{tag}</span>}
      </span>
      {/* the radio: an ink check once picked */}
      <span aria-hidden className={`absolute right-5 top-5 grid h-6 w-6 place-items-center rounded-full transition-[background-color,border-color,transform] duration-200 ease-[var(--motion-ease-out)] ${on ? 'scale-100 bg-ink text-on-ink' : locked ? 'hidden' : 'scale-90 border border-[var(--color-line-strong)]'}`}>{on && <Check size={14} strokeWidth={3} className="ck-pop" />}</span>
      <Pending as="span" n="decision 6" className="mt-4 flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[44px] leading-[48px] font-bold tracking-[-0.04em] tabular-nums text-stone-900 xl:text-display-sm">{money(price)}</span>
        <span className="text-[15px] leading-5 text-stone-500">/mo</span>
      </Pending>
      <span className="mt-2 text-[14px] leading-5 text-stone-600 text-pretty">{plan.for}</span>
      {/* how it differs from your plan */}
      <span className="mt-5 flex flex-wrap content-start gap-1.5 md:min-h-[64px]">
        {mine ? <span className="text-[13px] leading-[18px] text-stone-500">{locked ? 'You’re on this plan now.' : 'Your demo runs on this plan.'}</span>
          : gone ? <span className="text-[13px] leading-[18px] text-stone-500">No longer offered</span>
            : <>
              {/* picked: the chips pop in one by one (60ms apart); the key replays them on each new pick */}
              {chips.map((c, k) => <Chip key={`${on}-${c.word}`} className={on ? 'ck3-pop' : ''} style={{ '--i': k }}><D d={c} /></Chip>)}
              {d.price != null && d.price !== 0 && <Chip key={`${on}-price`} className={on ? 'ck3-pop' : ''} style={{ '--i': chips.length }}><b className="font-semibold text-stone-900">{signedMoney(d.price)}</b>/mo</Chip>}
              {change.deferred && <Chip key={`${on}-starts`} className={`border border-[var(--color-line-strong)] !bg-transparent ${on ? 'ck3-pop' : ''}`} style={{ '--i': chips.length + 1 }}>Starts <b className="font-semibold text-stone-900">{shortDate(renews)}</b></Chip>}
            </>}
      </span>
      <span aria-hidden className="mt-4 h-px bg-line" />
      <span className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[14px] leading-5 text-stone-600 tabular-nums">
        {rows.map(([n, w]) => <span key={w}><b className="font-semibold text-stone-900">{n}</b>{w}</span>)}
        <span className="truncate">{plan.call}</span>
      </span>
      <span className="mt-3 flex items-center justify-between gap-3 text-[14px] leading-5 text-stone-600">
        <span><b className="font-semibold text-stone-900">{plan.engines.length}</b> AI engines</span>
        <EngineRow engines={plan.engines} fresh={on && !mine ? change.added : []} pick={on ? 'on' : 'off'} size={16} />
      </span>
    </button>
  )
}

// the usage bars: the plan's room on one scale, so a bigger plan's bar is longer. Layers grow with transform only
function Bar({ used, limit, from = null, scale, tone = 'now' }) {
  const f = (x) => Math.max(0, Math.min(1, x / scale))
  const over = Math.max(0, used - limit)
  return (
    <span className="relative block h-3 w-full">
      {/* the plan's room; on the new plan the part beyond the old limit is the highlighted new headroom */}
      <span className={`ck-bar absolute inset-0 rounded-full ${tone === 'next' && from != null && limit > from ? 'bg-[var(--ck-headroom)]' : 'bg-[var(--ck-room)]'}`} style={{ transform: `scaleX(${f(limit)})` }} />
      {tone === 'next' && from != null && limit > from && <span className="ck-bar absolute inset-0 rounded-full bg-[var(--ck-room)]" style={{ transform: `scaleX(${f(from)})` }} />}
      {/* above the new limit (a downgrade): kept, but no room to add */}
      {over > 0 && <span className="ck-fade absolute inset-y-0 rounded-r-full border-[1.5px] border-dashed border-[var(--ck-focus-line)]" style={{ left: `${f(limit) * 100}%`, width: `${(f(used) - f(limit)) * 100}%` }} />}
      {/* what's in use */}
      <span className="ck-bar absolute inset-0 rounded-full bg-ink" style={{ transform: `scaleX(${f(Math.min(used, limit))})` }} />
      {/* the old limit, marked on the new plan's bar */}
      {tone === 'next' && from != null && from < limit && from > used && (
        <span aria-hidden className="ck-bar-tick absolute -inset-y-1.5 left-0 w-full" style={{ transform: `translateX(${(f(from) * 100).toFixed(2)}%)` }}><span className="absolute inset-y-0 left-0 w-[2px] -translate-x-1/2 rounded-full bg-[var(--color-page)]" /></span>
      )}
    </span>
  )
}

const ROWS = [
  ['Logins', (p) => p.logins, 'login'],
]

// the competitor slots (round 3): one slot per competitor the plan allows, on one row. The ones tracked today carry
// their logos (the 4 on the busiest brand, billing/state.js); a slot free on today's plan is outlined; the slots the
// new plan adds are dashed and pop in. So Growth 5 (4 tracked, 1 free) → Authority 10, and "Room for 6 more" spans the
// free slot and the 5 new ones. A smaller plan: the tracked ones past its limit are dimmed and dashed ("above the new limit")
function Slots({ plan, current, used }) {
  const tracked = TRACKED_COMPETITORS.slice(0, used)
  const n = Math.max(plan.competitors, used)
  const room = Math.max(0, plan.competitors - used)
  const over = Math.max(0, used - plan.competitors)
  const slots = Array.from({ length: n }, (_, k) => (k < used ? { c: tracked[k], over: k >= plan.competitors } : { fresh: k >= current.competitors }))
  const dl = deltaLabel(plan.competitors - current.competitors, 'competitor')
  return (
    <div className="mt-6 border-t border-line pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-[14px] leading-5 font-medium text-stone-900">Competitors <span className="ml-1 font-normal text-stone-500 tabular-nums">{current.competitors} → <b className="font-semibold text-stone-900"><RollNumber value={plan.competitors} /></b> per brand</span></p>
        {dl ? <Chip key={plan.id} className="ck3-pop"><D d={dl} /></Chip> : <span className="text-[13px] text-stone-500">Same</span>}
      </div>
      <ul className="mt-4 grid grid-cols-5 gap-2.5 md:grid-cols-10" aria-label={`${used} competitors tracked, room for ${room} more`}>
        {slots.map((s, k) => (
          <li key={s.fresh ? `${plan.id}-${k}` : k} className={`relative grid aspect-square place-items-center rounded-2xl ${s.c ? `border bg-[var(--color-surface-raised)] ${s.over ? 'border-dashed border-[var(--ck-focus-line)]' : 'border-line'}` : s.fresh ? 'ck3-pop border-[1.5px] border-dashed border-[var(--ck-focus-line)] bg-[var(--ck3-slot)]' : 'border-[1.5px] border-[var(--color-line-strong)]'}`}
            style={s.fresh ? { '--i': k - current.competitors, animationDelay: `calc(200ms + ${k - current.competitors} * 60ms)` } : undefined} title={s.c?.name}>
            {s.c && <span className={`flex min-w-0 flex-col items-center gap-1.5 px-1 ${s.over ? 'opacity-45' : ''}`}><SiteLogo domain={s.c.domain} name={s.c.name} className="h-8 w-8 rounded-lg md:h-9 md:w-9" /><span className="hidden max-w-full truncate text-[11px] leading-[14px] text-stone-600 md:block">{s.c.name}</span></span>}
            {s.c && <span className="sr-only md:hidden">{s.c.name}</span>}
          </li>
        ))}
      </ul>
      {/* the bracket under the slots: what's tracked, and the room left (it spans exactly the empty slots) */}
      <div className="mt-2.5 hidden grid-cols-10 gap-2.5 md:grid" aria-hidden>
        {used > 0 && <span className="text-[12px] leading-4 text-stone-500" style={{ gridColumn: `1 / span ${Math.min(used, plan.competitors)}` }}><span className="mb-1.5 block h-1.5 rounded-b-md border-x border-b border-[var(--color-line-strong)]" />{Math.min(used, plan.competitors)} tracked today</span>}
        {room > 0 && <span className="text-center text-[12px] leading-4 font-medium text-stone-900" style={{ gridColumn: `${used + 1} / span ${room}` }}><span className="mb-1.5 block h-1.5 rounded-b-md border-x border-b border-dashed border-[var(--ck-focus-line)]" />Room for {room} more</span>}
        {over > 0 && <span className="text-center text-[12px] leading-4 text-stone-600" style={{ gridColumn: `${plan.competitors + 1} / span ${over}` }}><span className="mb-1.5 block h-1.5 rounded-b-md border-x border-b border-dashed border-[var(--ck-focus-line)]" />Above the new limit</span>}
      </div>
      <p className="mt-2.5 text-[13px] leading-[18px] text-stone-600 md:hidden">{Math.min(used, plan.competitors)} tracked · {room > 0 ? <b className="font-semibold text-stone-900">Room for {room} more</b> : over > 0 ? <>{over} above the new limit</> : 'No room left'}</p>
    </div>
  )
}

// the engines the new plan adds fly from the picked plan card's engine row into this one (transform only, 60ms apart)
function useEngineFly(plan, added) {
  useLayoutEffect(() => {
    if (!added.length || reducedMotion()) return
    added.forEach((e, k) => {
      const from = document.querySelector(`[data-ck-plan="${plan.id}"] [data-eng="${e.label}"]`)
      const to = document.querySelector(`[data-ck-wyg] [data-eng="${e.label}"]`)
      if (!from || !to) return
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
      to.animate([
        { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`, opacity: 0.9 },
        { transform: 'translate(0, -10px) scale(1.15)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 },
      ], { duration: 720, delay: 140 + k * 60, easing: motionValue('--motion-ease-out'), fill: 'backwards' })
    })
  }, [plan.id]) // eslint-disable-line react-hooks/exhaustive-deps
}
function WhatYouGet({ plan, current, change, used, scale, renews }) {
  useEngineFly(plan, current && change.kind === 'upgrade' ? change.added : [])
  if (!current || change.kind === 'same' || change.kind === 'new') return null
  const down = change.kind === 'downgrade'
  const added = change.added.map((e) => e.label)
  const removed = change.removed.map((e) => e.label)
  const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0])
  return (
    <section data-ck-wyg aria-label={`What you get with ${plan.name}`} className="rounded-[20px] border border-line bg-surface p-6 shadow-[var(--shadow-card)] md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.015em] text-stone-900">{down ? <>What changes with {plan.name}</> : <>What you get with {plan.name}</>}</h2>
        <p className="text-[13px] leading-[18px] text-stone-500">Compared with your {current.name} plan{down && <>, from <b className="font-semibold text-stone-900">{shortDate(renews)}</b></>}</p>
      </div>

      {/* prompts: their real usage, before → after */}
      <p className="mt-6 text-[14px] leading-5 font-medium text-stone-900">Prompts</p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-2 md:grid-cols-[132px_minmax(0,1fr)_112px] md:items-center md:gap-y-4">
        {[[current, current.name, 'Today', 'now', null], [plan, plan.name, down ? `From ${shortDate(renews)}` : 'From today', 'next', current.prompts]].map(([p, name, when, tone, from]) => (
          <div key={tone} className="contents">
            <p className={`flex items-baseline gap-2 md:block ${tone === 'now' ? 'md:row-start-1' : 'md:row-start-2'}`}><span className="block text-[14px] leading-5 font-semibold text-stone-900">{name}</span><span className="block text-[12px] leading-4 text-stone-500">{when}</span></p>
            <p className={`whitespace-nowrap text-[15px] leading-5 text-stone-500 tabular-nums md:col-start-3 md:text-right ${tone === 'now' ? 'md:row-start-1' : 'md:row-start-2'}`}><b className="text-[20px] leading-6 font-bold tracking-[-0.02em] text-stone-900"><RollNumber value={Math.min(used, p.prompts)} /></b> / <RollNumber value={p.prompts} /></p>
            <span className={`col-span-2 mb-2 md:col-span-1 md:col-start-2 md:mb-0 ${tone === 'now' ? 'md:row-start-1' : 'md:row-start-2'}`}><Bar used={used} limit={p.prompts} from={from} scale={scale} tone={tone} /></span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {down
          ? <Pending as="p" n="Q7" className="text-[15px] leading-[22px] text-stone-700 text-pretty">{change.over > 0 ? <>You keep all <b className="font-semibold text-stone-900">{used}</b> prompts. Adding new ones pauses until you’re under <b className="font-semibold text-stone-900">{plan.prompts}</b>.</> : <>You’ll still have room for <b className="font-semibold text-stone-900"><RollNumber value={change.room} /></b> more prompts.</>}</Pending>
          : <p className="text-[15px] leading-[22px] text-stone-700">You’ll have room for <b className="font-semibold text-stone-900"><RollNumber value={change.room} /></b> more prompts.</p>}
        <p aria-hidden className="flex items-center gap-4 text-[12px] leading-4 text-stone-500">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-ink" />In use</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--ck-room)]" />Room today</span>
          {!down && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--ck-headroom)]" />New room</span>}
          {down && change.over > 0 && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full border-[1.5px] border-dashed border-[var(--ck-focus-line)]" />Above the new limit</span>}
        </p>
      </div>

      {/* a demo has no usage yet: its plan's competitors, at most the 4 sample ones */}
      <Slots plan={plan} current={current} used={billingState().usage?.competitors ?? Math.min(TRACKED_COMPETITORS.length, current.competitors)} />

      {/* the rest, side by side: today → with the new plan, and the change */}
      <dl className="mt-6 border-t border-line text-[14px] leading-5">
        {ROWS.map(([label, get, word]) => {
          const dl = deltaLabel(get(plan) - get(current), word)
          return (
            <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-[var(--div)] py-3 md:grid-cols-[132px_minmax(0,1fr)_112px]">
              <dt className="text-stone-600">{label}</dt>
              <dd className="flex items-center gap-2 tabular-nums text-stone-600 max-md:col-start-1 max-md:row-start-2"><span>{get(current)}</span><ArrowRight size={14} className="text-stone-400" aria-hidden /><b className="font-semibold text-stone-900"><RollNumber value={get(plan)} /></b></dd>
              <dd className="justify-self-end">{dl ? <Chip key={plan.id} className="ck3-pop"><D d={dl} /></Chip> : <span className="text-[13px] text-stone-500">Same</span>}</dd>
            </div>
          )
        })}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-[var(--div)] py-3 md:grid-cols-[132px_minmax(0,1fr)_112px]">
          <dt className="text-stone-600">AI engines</dt>
          <dd className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 max-md:col-start-1 max-md:row-start-2">
            <EngineRow key={plan.id} engines={down ? current.engines : plan.engines} fresh={change.added} gone={change.removed} pick={plan.id} size={20} slide={false} />
            <span className="text-[13px] leading-[18px] text-stone-500">{added.length ? <>Adds {list(added)}</> : removed.length ? <>Drops {list(removed)}</> : 'The same engines'}</span>
          </dd>
          <dd className="justify-self-end">{change.deltas.engines ? <Chip key={plan.id} className="ck3-pop" style={{ '--i': 1 }}><D d={deltaLabel(change.deltas.engines, 'engine')} /></Chip> : <span className="text-[13px] text-stone-500">Same</span>}</dd>
        </div>
        {[['Refresh', current.refresh, plan.refresh], ['Review call', current.call, plan.call]].map(([label, a, b]) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-[var(--div)] py-3 last:border-b-0 md:grid-cols-[132px_minmax(0,1fr)_112px]">
            <dt className="text-stone-600">{label}</dt>
            <dd className="flex min-w-0 items-center gap-2 text-stone-600 max-md:col-start-1 max-md:row-start-2">{a === b ? <span className="text-stone-900">{b}</span> : <><span className="truncate">{a}</span><ArrowRight size={14} className="shrink-0 text-stone-400" aria-hidden /><b className="truncate font-semibold text-stone-900">{b}</b></>}</dd>
            <dd className="justify-self-end">{a === b ? <span className="text-[13px] text-stone-500">Same</span> : <Chip>{down ? 'Less often' : 'More often'}</Chip>}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default function PlanStep({ plans, group, onGroup, picked, onPick, current, hasSub, changeOf, retired, readOnly, used, renews, summary, demo }) {
  const plan = plans.find((p) => p.id === picked) ?? plans[0]
  const change = changeOf(plan)
  const scale = Math.max(used, ...plans.map((p) => p.prompts), current?.prompts ?? 0)
  const sub = current
    ? <>{demo ? <>Your demo runs on <b className="font-semibold text-stone-900">{current.name}</b></> : <>You’re on <b className="font-semibold text-stone-900">{current.name}</b></>} · using <b className="font-semibold text-stone-900 tabular-nums">{Math.min(used, current.prompts)}</b> of <span className="tabular-nums">{current.prompts}</span> prompts</>
    : 'Pick the plan that fits. You can change it later from Billing.'
  return (
    <>
      <Heading sub={sub} aside={<div className="shrink-0"><GroupSwitch id="ck-group" value={group} onChange={onGroup} /></div>}>Choose your plan</Heading>
      <div role="radiogroup" aria-label="Plans" className="enter grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5" style={{ '--i': 1 }}>
        {plans.map((p) => {
          const mine = Boolean(current && p.id === current.id)
          return <PlanCard key={p.id} plan={p} on={p.id === picked} mine={mine} tag={mine ? (hasSub ? 'Current plan' : 'Your demo plan') : p.tag}
            change={changeOf(p)} current={current} locked={mine && hasSub} gone={retired === p.id} readOnly={readOnly} onPick={onPick} renews={renews} />
        })}
      </div>
      {retired && <p className="mt-4 text-[13px] leading-[18px] text-stone-600">This plan is no longer offered. Pick another plan to continue.</p>}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
        <div className="enter min-w-0" style={{ '--i': 2 }}><WhatYouGet plan={plan} current={current} change={change} used={used} scale={scale} renews={renews} /></div>
        {summary}
      </div>
    </>
  )
}
