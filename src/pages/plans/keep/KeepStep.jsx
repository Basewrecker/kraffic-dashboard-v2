import { wasEndingParts } from '../../../billing/change.js'
import { useMemo } from 'react'
import { navigate } from '../../../router'
import { setParams, useParams } from '../../../components/audit/parts'
import { Btn } from '../../../billing/ui.jsx'
import { shortDate } from '../../../billing/format.js'
import { billingState } from '../../../billing/state.js'
import { activePlan } from '../../../plan/plan.js'
import { preselect, ranked, restorePreselect } from '../../../plan/keep.js'
import { flowFor, pausedState, planById, saveChoice, setPaused } from '../../../plan/keepState.js'
import { Shell } from '../checkout/parts'
import KeepFlow from './KeepFlow'

// Choose what to keep: the mock's page around the flow (KeepFlow.jsx is the flow itself: props in, one callback out;
// the app renders it with its own data and save). /plans/keep?mode=…
//   downgrade  a plan change to a smaller plan (Plans, or Billing's Change plan): ?plan=<new>&from=<now>. Every step
//              shows; the last button is "Schedule change", then the calm screen (or Billing with ?next=schedule)
//   upgrade    a plan change to a bigger plan: the same four steps, with what the new plan has room to add; the last
//              button is "Continue to payment" → the checkout
//   change     the booked downgrade, until the renewal ("Change what you keep, until Dec 27"): Save choices
//   swap       after it took effect: which items are active, within the plan's limit (paused ones can be swapped in)
//   restore    after an upgrade: "Turn paused items back on", up to the new limits
// ?back=<path> where leaving and the last button return to (change, swap, restore) · ?tab=<kind> the step it opens on.
// Mock-only switches: ?topics=0 no prompt has a topic (the Topic column is hidden) · ?save=fail the last button's save fails · ?save=reason it fails with the server's reason.
// Phones: the same flow full-screen, the lists stacked, Back and the button in a bar at the bottom.
const MODES = ['downgrade', 'upgrade', 'change', 'swap', 'restore']
const wait = (ms) => new Promise((r) => { setTimeout(r, ms) })

export default function KeepStep() {
  const params = useParams()
  const b = billingState()
  const mode = MODES.includes(params.get('mode')) ? params.get('mode') : 'downgrade'
  const back = params.get('back')
  // what the flow is about: the plan whose limits apply, the steps, what it opens with and what Reset goes back to
  const model = useMemo(() => {
    if (mode === 'swap' || mode === 'restore') {
      const st = pausedState()
      if (!st) return null
      const kinds = mode === 'swap' ? st.kinds : st.restorable
      const tabs = kinds.map((k) => {
        const list = ranked(k, mode === 'swap' ? st.items[k] : st.items[k].filter((x) => st.paused[k].includes(x.id)), st.plan)
        const limit = mode === 'swap' ? st.limits[k] : st.room[k]
        return { kind: k, limit: limit === Infinity ? null : limit, count: list.length, items: list, pick: true }
      })
      const pre = Object.fromEntries(tabs.map((t) => [t.kind, mode === 'swap' ? preselect(t.kind, t.items, st.plan, t.limit) : restorePreselect(t.kind, t.items, st.plan, t.limit ?? Infinity)]))
      const keep = mode === 'swap' ? Object.fromEntries(tabs.map((t) => [t.kind, t.items.filter((x) => !st.paused[t.kind].includes(x.id)).map((x) => x.id)])) : pre
      return { plan: st.plan, tabs, pre, start: { keep }, st }
    }
    const plan = planById(params.get('plan')) ?? b.scheduled?.plan ?? null
    if (!plan) return null
    const f = flowFor(plan)
    const tabs = params.get('topics') === '0' ? f.tabs.map((t) => (t.kind === 'prompts' ? { ...t, items: t.items.map((p) => ({ ...p, topic: null })) } : t)) : f.tabs
    return { plan, tabs, pre: f.pre, start: { keep: f.choice, add: f.add }, suggestions: f.suggestions, roles: f.roles, own: f.own }
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const from = planById(params.get('from')) ?? planById(activePlan().id)
  const renews = b.scheduled?.starts ?? b.renews
  const day = renews ? shortDate(renews) : 'your renewal'
  const plans = mode === 'downgrade' || mode === 'upgrade'
  // the plan was set to end (owner, 2026-12-03): the flow says first what happens to that
  const wasEnding = plans && b.status === 'cancelling' && from
    ? wasEndingParts({ current: from.name, endsLabel: shortDate(b.paidThrough), picked: model?.plan.name, upgrade: mode === 'upgrade' }).map((x, i) => (typeof x === 'string' ? x : <span key={i} className="font-semibold">{x.b}</span>))
    : null
  const leave = () => navigate(back ?? (plans ? '/plans?tab=plans' : '/plans?tab=billing'))

  if (!model || !model.tabs.length) {
    // nothing paused (swap, restore) or no plan to move to: the flow has nothing to ask
    return (
      <Shell onBack={leave} title={plans ? 'Checkout' : 'Plans'} backLabel="Back">
        <div className="mx-auto mt-10 max-w-[480px] text-center md:mt-20">
          <h1 className="text-[28px] leading-8 font-semibold tracking-[-0.02em] text-stone-900">Nothing to choose</h1>
          <p className="mt-3 text-[14px] leading-5 text-stone-600 text-pretty">Everything you use fits your plan.</p>
          <div className="mx-auto mt-8 max-w-[280px]"><Btn look="ink" size="lg" full onClick={leave}>Back</Btn></div>
        </div>
      </Shell>
    )
  }
  const { plan, tabs } = model
  // the last button: the one place anything is saved (the mock: this tab's session; the app: one request)
  const finish = async ({ keep, add }) => {
    await wait(500)
    if (params.get('save') === 'fail') throw new Error('The choice could not be saved')
    if (params.get('save') === 'reason') throw Object.assign(new Error('refused'), { reason: 'Your plan changed in another tab, so this choice is out of date.' })
    if (mode === 'downgrade' || mode === 'change' || mode === 'upgrade') saveChoice(plan.id, keep, add)
    if (mode === 'swap') tabs.forEach((t) => setPaused(t.kind, t.items.filter((x) => !keep[t.kind].includes(x.id)).map((x) => x.id)))
    if (mode === 'restore') tabs.forEach((t) => setPaused(t.kind, model.st.paused[t.kind].filter((id) => !keep[t.kind].includes(id))))
    const q = `plan=${plan.id}&from=${from?.id ?? ''}&kept=1`
    if (mode === 'upgrade') navigate(`/plans/checkout?${q}`)
    else if (mode === 'downgrade' && params.get('next') === 'schedule') navigate(`/plans?billing=live&sub=scheduled&to=${plan.id}&tab=billing&msg=scheduled`)
    else if (mode === 'downgrade') navigate(`/plans/checkout?billing=live&sub=active&${q}&step=done`)
    else navigate(back ?? '/plans?tab=billing')
  }

  return (
    <KeepFlow
      key={mode} tabs={tabs} mode={mode} planName={plan.name} day={day} suggestions={model.suggestions} roles={model.roles} own={model.own}
      start={model.start} pre={model.pre} before={wasEnding} initialTab={params.get('tab')} onStep={(kind) => setParams({ tab: kind })}
      onFinish={finish} onLeave={leave} shellTitle={plans ? 'Checkout' : 'Plans'} backLabel={plans ? 'Back to Plans' : 'Back'}
    />
  )
}
