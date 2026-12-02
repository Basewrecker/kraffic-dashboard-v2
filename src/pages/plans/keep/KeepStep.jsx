import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Check, Lock } from 'lucide-react'
import { navigate } from '../../../router'
import { useParams } from '../../../components/audit/parts'
import PromptTable from '../../../components/dashboard/PromptTable'
import { PlatformIcon } from '../../../components/dashboard/icons'
import { MenuSelect } from '../../../components/ui/MenuSelect'
import Checkbox from '../../../components/ui/Checkbox'
import { TopicChip } from '../../../components/prompts/TopicChip'
import SiteLogo from '../../../components/ui/SiteLogo'
import LimitTip from '../../../plan/LimitTip'
import { Btn, Tabs, TextLink } from '../../../billing/ui.jsx'
import { shortDate } from '../../../billing/format.js'
import { billingState } from '../../../billing/state.js'
import { activePlan } from '../../../plan/plan.js'
import { canContinue, droppedInvites, inviteNote, lockedIds, overBy, preselect, ranked, restorePreselect, toggle, topByVisibility, withLocked, withinLimit, word } from '../../../plan/keep.js'
import { keepFor, pausedState, planById, saveChoice, setPaused } from '../../../plan/keepState.js'
import { initials, lastActive } from '../../team/team'
import { Shell } from '../checkout/parts'

// Choose what to keep (owner, 2026-12-02). One full-screen step, like the checkout: a tab per limit that is over
// (Prompts · Engines · Competitors · Logins), each with a live counter and an over / within mark in its label; Continue
// only when every tab is within its limit. The pre-selection is ticked when it opens, and one line says it applies at
// the renewal if the client never confirms. /plans/keep?mode=…
//   downgrade  from a plan change (Plans → the checkout, or Billing's Change plan): ?plan=<new>&from=<now>; Continue →
//              the checkout's "Schedule change" (next=checkout, the default) or schedules it here (next=schedule)
//   change     the booked downgrade, until the renewal ("Change what you keep, until Dec 27"): Save choices
//   swap       after it took effect: which items are active, within the plan's limit (paused ones can be swapped in)
//   restore    after an upgrade: "Turn paused items back on", up to the new limits
// ?back=<path> where Back and the last button return to (change, swap, restore) · ?tab=<kind> the tab it opens on.
// Phones: the same step full-screen, the lists stacked, the counter and the button in a bar at the bottom.
const NOW = Date.parse('2026-11-29T12:00:00Z') // the mock's today (billing/format.js TODAY), for "Last seen …"
const TAB_LABEL = { prompts: 'Prompts', engines: 'Engines', competitors: 'Competitors', logins: 'Logins' }
const fmtSince = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const n = (x) => x.toLocaleString('en-US')

// the step's words, per mode and tab (docs/downgrade-choice.md lists every one)
function lineFor(mode, kind, { limit, have, brand, pending = 0 }) {
  const w = word(kind, limit)
  if (mode === 'restore') return `Your plan has room for ${n(limit)} more ${w}. Choose up to ${n(limit)} to turn back on.`
  const lead = mode === 'swap' ? 'Your plan includes' : 'Your new plan includes'
  if (kind === 'prompts') return `${lead} ${n(limit)} ${w}. You have ${n(have)}. Choose the ${n(limit)} to keep tracking.`
  if (kind === 'engines') return `${lead} ${n(limit)} ${w}. Choose ${n(limit)} of your ${n(have)} engines.`
  if (kind === 'competitors') return `${lead} ${n(limit)} ${w} per brand. ${brand} has ${n(have)}. Choose the ${n(limit)} to keep tracking.`
  return `${lead} ${n(limit)} ${w}. Your team has ${n(have)}${pending ? ', counting pending invites' : ''}. Choose who keeps access.`
}

// the tab's label: name, the count against the limit, and a mark (a tick within the limit, the alert icon over it)
function TabLabel({ kind, count, limit }) {
  const ok = withinLimit(count, limit)
  return (
    <span className="inline-flex items-center gap-2" data-keep-tab={kind} data-ok={ok ? '' : undefined}>
      {TAB_LABEL[kind]}
      <span className={`text-[13px] leading-[18px] font-normal tabular-nums ${ok ? 'text-stone-500' : 'text-negative'}`}>{count}/{limit}</span>
      {ok ? <Check size={14} className="text-stone-500" aria-label="within the limit" /> : <AlertCircle size={14} className="text-negative" aria-label="over the limit" />}
    </span>
  )
}

// "8 of 10 selected", live; over the limit it says by how much (red: Continue waits)
function Counter({ kind, count, limit, className = '' }) {
  const over = overBy(count, limit)
  return (
    <p aria-live="polite" data-keep-counter className={`text-[14px] leading-5 font-medium tabular-nums ${over ? 'text-negative' : 'text-stone-900'} ${className}`}>
      {n(count)} of {n(limit)} selected{over > 0 && <span className="font-normal"> · {n(over)} over</span>}
      <span className="sr-only"> {TAB_LABEL[kind].toLowerCase()}</span>
    </p>
  )
}

// a selectable card / row: the whole surface toggles; the box is the real checkbox (Space)
const pickCls = (on) => `flex cursor-pointer items-center gap-3 rounded-xl border bg-surface px-4 outline-none transition-[border-color,background-color] duration-150 ${on ? 'border-ink' : 'border-line hover:border-[var(--color-line-strong)]'}`

function EnginePanel({ list, ids, onToggle }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Engines">
      {list.map((e) => {
        const on = ids.includes(e.id)
        return (
          <li key={e.id}>
            <label className={`${pickCls(on)} h-[76px]`} data-keep-item={e.id}>
              <PlatformIcon id={e.id} size={24} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] leading-5 font-medium text-stone-900">{e.label}</span>
                <span className="block truncate text-[13px] leading-[18px] text-stone-500 tabular-nums">{e.named == null ? 'No result in the latest sync' : `Named you in ${n(e.named)} ${e.named === 1 ? 'prompt' : 'prompts'}`}</span>
              </span>
              <Checkbox checked={on} onChange={() => onToggle(e.id)} label={`Keep ${e.label}`} />
            </label>
          </li>
        )
      })}
    </ul>
  )
}

function CompetitorPanel({ list, ids, onToggle }) {
  const brands = [...new Set(list.map((c) => c.brand))]
  return (
    <div className="flex flex-col gap-4">
      {brands.map((b) => (
        <section key={b} aria-label={`${b}’s competitors`}>
          {brands.length > 1 && <h3 className="mb-2 text-[14px] leading-5 font-semibold text-stone-900">{b}</h3>}
          <ul className="flex flex-col gap-2">
            {list.filter((c) => c.brand === b).map((c) => {
              const on = ids.includes(c.id)
              return (
                <li key={c.id}>
                  <label className={`${pickCls(on)} h-[60px]`} data-keep-item={c.id}>
                    <Checkbox checked={on} onChange={() => onToggle(c.id)} label={`Keep ${c.label}`} />
                    <SiteLogo domain={c.domain} name={c.label} className="h-6 w-6 shrink-0 rounded-md" initialClass="text-[10px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] leading-5 font-medium text-stone-900">{c.label}</span>
                      <span className="block truncate text-[12.5px] leading-[18px] text-stone-500">{c.domain}</span>
                    </span>
                    <span className="shrink-0 text-[13px] leading-[18px] text-stone-600 tabular-nums">Mentioned in {n(c.mentions)} {c.mentions === 1 ? 'answer' : 'answers'}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

// the owner's row: ticked and locked, the reason in the dark tip (hover and keyboard focus)
export const OWNER_LOCK = 'The account owner always keeps access.'
function LoginPanel({ list, ids, locked, onToggle }) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Logins">
      {list.map((m) => {
        const on = ids.includes(m.id)
        const lock = locked.includes(m.id)
        const seen = lastActive({ ...m, you: m.you }, NOW)
        const avatar = <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--ink)_7%,var(--color-surface))] text-[12px] leading-none font-semibold tracking-[0.02em] text-stone-700">{initials({ name: m.label, email: m.email })}</span>
        const body = (
          <>
            {avatar}
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-2"><span className="truncate text-[14px] leading-5 font-medium text-stone-900">{m.label}</span>{m.you && <span className="shrink-0 rounded bg-tint px-1.5 text-[11px] leading-[18px] font-medium text-stone-600">You</span>}</span>
              <span className="block truncate text-[12.5px] leading-[18px] text-stone-500">{m.email}</span>
            </span>
            {m.pending ? <span className="shrink-0 text-[13px] leading-[18px] text-stone-500">Invite pending</span>
              : seen && <span className="hidden shrink-0 text-[13px] leading-[18px] text-stone-500 sm:inline">{seen}</span>}
            {lock && <span className="shrink-0 text-[13px] leading-[18px] text-stone-500">Owner</span>}
          </>
        )
        return (
          <li key={m.id}>
            {lock ? (
              <div className={`${pickCls(true)} h-[64px] cursor-default`} data-keep-item={m.id} data-locked="">
                <LimitTip reason={OWNER_LOCK} align="left" className="rounded-[4px]">
                  <span className="relative grid size-4 place-items-center"><Checkbox checked disabled onChange={() => {}} label={`${m.label}, owner: always keeps access`} /><Lock size={9} aria-hidden className="pointer-events-none absolute -bottom-1.5 -right-1.5 rounded-full bg-surface text-stone-600" /></span>
                </LimitTip>
                {body}
              </div>
            ) : (
              <label className={`${pickCls(on)} h-[64px]`} data-keep-item={m.id}>
                <Checkbox checked={on} onChange={() => onToggle(m.id)} label={`Keep access for ${m.label}`} />
                {body}
              </label>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function PromptPanel({ list, ids, setIds, limit }) {
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('all')
  const topics = useMemo(() => [...new Set(list.map((p) => p.topic).filter(Boolean))].sort(), [list])
  const rows = useMemo(() => (topic === 'all' ? list : list.filter((p) => p.topic === topic)), [list, topic])
  const selected = useMemo(() => new Set(ids), [ids])
  const setSelected = (fn) => { const next = typeof fn === 'function' ? fn(selected) : fn; setIds(list.filter((p) => next.has(p.id)).map((p) => p.id)) }
  const columns = [
    { key: 'label', label: 'Prompt', skeleton: '60%', sort: { value: (r) => r.label.toLowerCase(), first: 'asc' }, cell: (r) => <span className="block truncate text-[14px] leading-5 text-stone-900" title={r.label}>{r.label}</span> },
    { key: 'topic', label: 'Topic', width: 200, colClass: 'max-lg:hidden', cell: (r) => (r.topic ? <TopicChip topic={r.topic} /> : <span className="text-small text-stone-400">—</span>) },
    { key: 'since', label: 'Tracked since', width: 140, sort: { value: (r) => Date.parse(r.since), first: 'asc' }, mobileText: (r) => `Since ${fmtSince(r.since)}`, cell: (r) => <span className="whitespace-nowrap text-[13px] leading-[18px] text-stone-600 tabular-nums">{fmtSince(r.since)}</span> },
    { key: 'visibility', label: 'Visibility', width: 116, align: 'right', sort: { value: (r) => r.visibility, first: 'desc' }, mobileText: (r) => `${r.visibility}% visibility`, cell: (r) => <span className="text-[13px] leading-[18px] text-stone-900 tabular-nums">{r.visibility}%</span> },
  ]
  const topicGroups = [{ items: [{ id: 'all', label: 'All topics' }] }, { divider: true, items: topics.map((t) => ({ id: t, label: t })) }]
  return (
    <PromptTable
      id="keep-prompts" rows={rows} columns={columns} count={null} filterKeys={['label', 'topic']} query={query} onQuery={setQuery}
      selection={{ selected, setSelected }} resetKey={`${topic}`} rowHover="hover:bg-tint" csvName="prompts-to-keep.csv"
      onRowClick={(r) => setSelected((s) => { const x = new Set(s); if (x.has(r.id)) x.delete(r.id); else x.add(r.id); return x })}
      emptyMessage="No prompts match these filters"
      toolbar={({ search }) => (
        <div className="flex flex-wrap items-center gap-2">
          <div className="max-md:w-full max-md:[&>*]:w-full">{search}</div>
          {topics.length > 0 && <MenuSelect listLabel="Topic" value={topic} onChange={setTopic} groups={topicGroups} align="left" search={topics.length > 8}
            triggerClassName={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border ${topic === 'all' ? 'border-line' : 'border-ink'} bg-raised px-2.5 text-small font-medium text-stone-900 outline-none focus-visible:ring-2 focus-visible:ring-focus`} />}
          <span className="ml-auto" />
          <Btn look="line" size="sm" onClick={() => setIds(topByVisibility(list, limit))} data-keep-top>Select top {n(limit)} by visibility</Btn>
        </div>
      )}
    />
  )
}

export default function KeepStep() {
  const params = useParams()
  const b = billingState()
  const mode = ['downgrade', 'change', 'swap', 'restore'].includes(params.get('mode')) ? params.get('mode') : 'downgrade'
  const back = params.get('back')
  // what the step is about: the plan whose limits apply, the lists, the limits, the pre-selection and where it starts
  const model = useMemo(() => {
    if (mode === 'swap' || mode === 'restore') {
      const st = pausedState()
      if (!st) return null
      const kinds = mode === 'swap' ? st.kinds : st.restorable
      const lists = Object.fromEntries(kinds.map((k) => [k, ranked(k, mode === 'swap' ? st.items[k] : st.items[k].filter((x) => st.paused[k].includes(x.id)), st.plan)]))
      const limits = Object.fromEntries(kinds.map((k) => [k, mode === 'swap' ? st.limits[k] : st.room[k]]))
      const pre = Object.fromEntries(kinds.map((k) => [k, mode === 'swap' ? preselect(k, lists[k], st.plan, limits[k]) : restorePreselect(k, lists[k], st.plan, limits[k])]))
      const start = mode === 'swap' ? Object.fromEntries(kinds.map((k) => [k, lists[k].filter((x) => !st.paused[k].includes(x.id)).map((x) => x.id)])) : pre
      return { plan: st.plan, kinds, lists, limits, pre, start, st }
    }
    const plan = planById(params.get('plan')) ?? b.scheduled?.plan ?? null
    if (!plan) return null
    const k = keepFor(plan)
    // each list in the pre-selection's order, so what is ticked comes first
    const lists = Object.fromEntries(k.over.map((kind) => [kind, ranked(kind, k.items[kind], plan)]))
    return { plan, kinds: k.over, lists, limits: k.limits, pre: k.pre, start: k.choice }
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState(() => model?.start ?? {})
  const [tab, setTab] = useState(() => (model?.kinds.includes(params.get('tab')) ? params.get('tab') : model?.kinds[0]))
  const [busy, setBusy] = useState(false)
  // phones: the picked tab scrolls into view in its sideways row
  useEffect(() => { document.getElementById(`keep-tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [tab])
  const from = planById(params.get('from')) ?? planById(activePlan().id)
  const renews = b.scheduled?.starts ?? b.renews
  const day = renews ? shortDate(renews) : 'your renewal'
  const leave = () => navigate(back ?? (mode === 'downgrade' ? '/plans?tab=plans' : '/plans?tab=billing'))

  if (!model || !model.kinds.length) {
    // nothing over a limit (or nothing paused): the step has nothing to ask
    return (
      <Shell onBack={leave} title={mode === 'downgrade' ? 'Checkout' : 'Plans'} backLabel="Back">
        <div className="mx-auto mt-10 max-w-[480px] text-center md:mt-20">
          <h1 className="text-[28px] leading-8 font-semibold tracking-[-0.02em] text-stone-900">Nothing to choose</h1>
          <p className="mt-3 text-[14px] leading-5 text-stone-600 text-pretty">Everything you use fits your plan.</p>
          <div className="mx-auto mt-8 max-w-[280px]"><Btn look="ink" size="lg" full onClick={leave}>Back</Btn></div>
        </div>
      </Shell>
    )
  }
  const { plan, kinds, lists, limits, pre } = model
  const locked = (k) => (mode === 'restore' ? [] : lockedIds(k, lists[k]))
  const set = (k, ids) => setSel((s) => ({ ...s, [k]: ids }))
  const flip = (k) => (id) => set(k, toggle(sel[k], id, locked(k)))
  const ok = canContinue(sel, limits, kinds)
  const firstOver = kinds.find((k) => !withinLimit(sel[k].length, limits[k]))
  const offWhy = firstOver ? `Choose ${n(limits[firstOver])} or fewer ${word(firstOver, limits[firstOver])} to continue.` : null
  const isPre = (k) => sel[k].length === pre[k].length && sel[k].every((id) => pre[k].includes(id))
  const next = params.get('next') === 'schedule' ? 'schedule' : 'checkout'
  const label = mode === 'downgrade' ? (next === 'schedule' ? 'Schedule change' : 'Continue') : mode === 'change' ? 'Save choices' : mode === 'swap' ? 'Save' : 'Turn back on'
  const finish = () => {
    if (!ok) return
    setBusy(true)
    if (mode === 'downgrade' || mode === 'change') saveChoice(plan.id, sel)
    if (mode === 'swap') kinds.forEach((k) => setPaused(k, lists[k].filter((x) => !sel[k].includes(x.id)).map((x) => x.id)))
    if (mode === 'restore') kinds.forEach((k) => setPaused(k, model.st.paused[k].filter((id) => !sel[k].includes(id))))
    setTimeout(() => {
      if (mode === 'downgrade' && next === 'checkout') navigate(`/plans/checkout?billing=live&sub=active&plan=${plan.id}&from=${from?.id ?? ''}&kept=1`)
      else if (mode === 'downgrade') navigate(`/plans?billing=live&sub=scheduled&to=${plan.id}&tab=billing&msg=scheduled`)
      else navigate(back ?? '/plans?tab=billing')
    }, 500)
  }

  const title = mode === 'restore' ? 'Turn paused items back on' : mode === 'swap' ? 'Choose what’s active' : 'Choose what to keep'
  const intro = mode === 'restore'
    ? <>You’re on {plan.name} now. Paused items you turn back on are tracked from the next sync.</>
    : mode === 'swap'
      ? <>{plan.name} includes less than you track. Paused items stay listed and keep their history; swap them in any time.</>
      : <>{plan.name} starts <span className="font-semibold text-stone-900 tabular-nums">{day}</span> and includes less than you use now. What you don’t keep is paused, not deleted.</>
  const preLine = mode === 'downgrade' || mode === 'change'
    ? `We’ve ticked a starting set. If you don’t confirm, it applies on ${day}.`
    : null
  const brand = lists.competitors?.[0]?.brand
  const panel = (k) => {
    const common = { list: lists[k], ids: sel[k], onToggle: flip(k) }
    if (k === 'prompts') return <PromptPanel list={lists[k]} ids={sel[k]} setIds={(ids) => set(k, ids)} limit={limits[k]} />
    if (k === 'engines') return <EnginePanel {...common} />
    if (k === 'competitors') return <CompetitorPanel {...common} />
    return <LoginPanel {...common} locked={locked(k)} />
  }
  const button = <Btn look="ink" size="lg" off={offWhy} tipAt="end" busy={busy} busyLabel="Saving…" onClick={finish} data-keep-continue className="max-md:w-full">{label}</Btn>

  return (
    <Shell onBack={leave} title={mode === 'downgrade' ? 'Checkout' : 'Plans'} backLabel={mode === 'downgrade' ? 'Back to Plans' : 'Back'}>
      <div className="cx-enter mx-auto flex max-w-[1040px] flex-col pb-28 md:pb-32" data-keep-step={mode}>
        <h1 className="text-[28px] leading-8 font-semibold tracking-[-0.02em] text-stone-900 md:text-[32px] md:leading-10">{title}</h1>
        <p className="mt-2 max-w-[720px] text-[15px] leading-[22px] text-stone-600 text-pretty">{intro}</p>
        {preLine && <p className="mt-1 text-[13px] leading-[18px] text-stone-500 tabular-nums" data-keep-preline>{preLine}</p>}

        <div className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Tabs slide id="keep" label="What to keep" value={tab} onChange={setTab} tabs={kinds.map((k) => [k, <TabLabel key={k} kind={k} count={sel[k].length} limit={limits[k]} />])} />
        </div>
        {kinds.map((k) => (
          <div key={k} id={k === tab ? 'keep-panel' : undefined} role="tabpanel" aria-labelledby={`keep-tab-${k}`} hidden={k !== tab} className="pt-5">
            <p className="text-[15px] leading-[22px] text-stone-900 text-pretty" data-keep-line>{lineFor(mode, k, { limit: limits[k], have: lists[k].length, brand, pending: k === 'logins' ? lists[k].filter((m) => m.pending).length : 0 })}</p>
            {k === 'logins' && mode !== 'restore' && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">{OWNER_LOCK} People you don’t keep lose access from {mode === 'swap' ? 'now' : day}; nothing they made is removed.{mode !== 'swap' && inviteNote(droppedInvites(lists.logins ?? [], sel.logins ?? []), day) ? ` ${inviteNote(droppedInvites(lists.logins ?? [], sel.logins ?? []), day)}` : ''}</p>}
            <div className="mt-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
              {/* phones: the counter is in the bottom bar */}
              <Counter kind={k} count={sel[k].length} limit={limits[k]} className="max-md:hidden" />
              {!isPre(k) && <TextLink onClick={() => set(k, mode === 'swap' || mode === 'restore' ? pre[k] : withLocked(pre[k], locked(k)))} data-keep-reset>Reset to our picks</TextLink>}
            </div>
            {panel(k)}
          </div>
        ))}
      </div>

      {/* the bar: Back and the step's button (desktop); the tab's counter and the button (phones) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1104px] items-center gap-4 px-4 py-3 md:px-8 md:py-4">
          <div className="min-w-0 flex-1 md:hidden"><Counter kind={tab} count={sel[tab].length} limit={limits[tab]} className="!text-[13px]" /></div>
          {/* desktop: why the button waits, in words (the tabs and the counter already carry the numbers) */}
          <p className="hidden min-w-0 flex-1 text-[13px] leading-[18px] text-stone-600 tabular-nums md:block" data-keep-why>{offWhy ?? ''}</p>
          <Btn look="quiet" size="lg" onClick={leave} className="max-md:hidden">Back</Btn>
          <div className="shrink-0 max-md:w-[46%]">{button}</div>
        </div>
      </div>
    </Shell>
  )
}
