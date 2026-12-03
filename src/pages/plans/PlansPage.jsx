import { useLayoutEffect, useRef, useState } from 'react'
import { Check, File, Info, Mail, Server } from 'lucide-react'
import { navigate } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import ConfirmPopover from '../../components/prompts/ConfirmPopover'
import { billingState, priceOf, tabFor, WORKSPACE } from '../../billing/state.js'
import { money, shortDate } from '../../billing/format.js'
import { endingLabel, handSetParts } from '../../billing/change.js'
import { B, Btn, DateTip, Pending, RenewalTerms, Skeleton, StatusPill, Tabs, TextLink } from '../../billing/ui.jsx'
import { changeHref, keepHref, pausedState } from '../../plan/keepState.js'
import BillingTab from './BillingTab'
import SiteLogo from '../../components/ui/SiteLogo'
import { PlatformIcon } from '../../components/dashboard/icons'
import HeaderBell from '../../notifications/NotificationsBell'
import { account } from '../../data/mock'
import { PLAN, activePlan, isSuperadmin, promptUsage } from '../../plan/plan.js'
import { PLAN_ROW_GRID, planCols, withPreviewPlans } from '../../plan/planCols.js'
import { cardRows } from '../../plan/cardRows.js'
import { setMoment, useMoment } from '../../billing/moment.js'
import { reducedMotion } from '../../lib/motionTokens'
import { FOOT_NOTE, GROUPS, PLANS, SECTIONS, TRUSTED, planAction, planNote } from '../../plan/catalog.js'

// Plans (/plans; the old /billing address lands here). As the app's page (components/dashboard-redesign/plans.tsx,
// 2026-11-27; live, 2026-11-28): the title (no limits line), a compact "Trusted by" row, a "Customized / Self-serve"
// switch (no counts), the plan cards (one column on phones, 2 per row to 1100px, then at most 4 across), then the compare table (no heading). No prices anywhere. A click on a card's
// button sends a request email; it never changes the plan.
// Previews: ?plan=none (an account with no package of its own: every card reads "Talk to us") · ?request=sending|sent|
// failed (the button's slot) · ?userId=… (an admin's View as: buttons off, with the reason) · ?group=self · ?more=N (N
// extra sample plans in the tab on show, to see how a tab of more than 4 wraps).

// the small icon before a list item: an engine mark, a site's logo, or a plain file / server / mail glyph
function Mark({ item, size = 14 }) {
  if (item.engine) return <PlatformIcon id={item.engine} size={size} />
  if (item.domain) return <SiteLogo domain={item.domain} name={item.label} className="h-3.5 w-3.5 shrink-0 rounded-[3px]" initialClass="text-[8px]" />
  const I = { file: File, server: Server, mail: Mail }[item.icon]
  return I ? <I size={size} strokeWidth={1.5} className="shrink-0 text-stone-500" aria-hidden /> : null
}

// the segmented switch with a sliding ink fill
export function GroupSwitch({ value, onChange, id }) {
  const refs = useRef({})
  const [pill, setPill] = useState(null)
  useLayoutEffect(() => {
    const el = refs.current[value]
    if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth })
  }, [value])
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const i = GROUPS.findIndex((g) => g.id === value)
    const next = GROUPS[(i + step + GROUPS.length) % GROUPS.length]
    onChange(next.id); refs.current[next.id]?.focus()
  }
  return (
    <div role="radiogroup" aria-label="Plan type" onKeyDown={onKey} className="relative inline-flex h-9 shrink-0 items-center rounded-lg bg-tint p-1">
      {pill && <span aria-hidden className="absolute bottom-1 left-0 top-1 rounded-md bg-ink transition-[transform,width] duration-[250ms] ease-[var(--motion-ease-out)] motion-reduce:transition-none" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} />}
      {GROUPS.map((g) => {
        const on = g.id === value
        return (
          <button key={g.id} ref={(el) => { refs.current[g.id] = el }} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} id={`${id}-${g.id}`} onClick={() => onChange(g.id)}
            className={`relative inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-[13px] leading-[18px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus ${on ? 'text-on-ink' : 'text-stone-600 hover:text-stone-900'}`}>
            {g.label}{/* no counts (as live, 2026-11-28) */}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- the card's button, by state
// Billing NOT live: today's page. "Current plan" / "Upgrade" / "Switch" / "Talk to us"; a click sends a request email
// and the button's slot carries "Sending…", "Request sent ✓", "Try again".
// Billing live: Subscribe · Finish payment · Manage subscription (ink) · Upgrade now · Upgrade at renewal · Switch at
// renewal · Keep my plan (on the booked plan; was Withdraw until 2026-12-03) · Processing: the app's labels. A team member and an admin viewing as a client see them
// disabled with the reason in the dark tip. A state's line goes in the card's note slot, never under the button. A plan with no price (Enterprise, a custom plan) keeps
// "Talk to us".
// → { label, look, off (a tooltip: disabled), dead (disabled, no tooltip), helper (the note slot's line), act, tag }
function cardAction(plan, b, current) {
  const mine = current && plan.id === current.id
  const date = (iso) => shortDate(iso)
  if (!b.pricesShown || !b.canPay) {
    const a = planAction(plan, b.status === 'ended' || b.status === 'none' && !current ? null : current)
    // owner, 2026-11-24 (as the app): "Current plan" is the ink button; Upgrade / Switch / Talk to us are outlined
    return { label: a, look: a === 'Current plan' ? 'ink' : 'soft', dead: a === 'Current plan', act: a === 'Current plan' ? null : 'request', legacy: true }
  }
  if (plan.custom || priceOf(plan.id) == null) return { label: 'Talk to us', look: 'soft', act: 'request', legacy: true }
  // The live labels and tips are the app's own strings (owner, 2026-11-30: "The mock always follows the app's approved
  // wording"; app: components/dashboard-redesign/billing/billing-ui.tsx BillingCardAction and its constants):
  //   the current plan        "Manage subscription", ink (active, cancelling and past due alike)
  //   a plan that costs more  "Upgrade now" (owner, 2026-11-29: it starts today, prorated)
  //   any other plan          "Upgrade at renewal" (bigger by its limits) or "Switch at renewal"
  //   set to end (cancelling) its own card "Keep my plan" (ink, one click); the others "Upgrade now" / "Switch on <date>"
  //   past due                the same labels, off, with PAST_DUE_TIP
  //   a bank payment open     that plan "Processing" (off, BANK_TIP_CHANGE); every other change off with the same tip
  //   a payment started       its plan "Finish payment" (ink); the others off: "You started a payment for …"
  //   demo / no plan / ended  "Subscribe" on the current plan (ink), else the short label; Enterprise "Talk to us"
  //   who can act             everyone signed in (owner, 2026-12-02: anyone signed in can change the plan, except a read-only preview, which the mock doesn't model)
  // One wording is the owner's, not the app's: CANCELLING_TIP says "Resume your plan to switch."; the owner's "Keep my
  // plan" answer (2026-11-30: no "Resume" anywhere) makes it "Keep your plan to switch." here.
  const guard = (x) => x
  const short = planAction(plan, current) === 'Upgrade' ? 'Upgrade' : 'Switch'
  const change = current && priceOf(plan.id) > (priceOf(current.id) ?? Infinity) ? 'Upgrade now' : short === 'Upgrade' ? 'Upgrade at renewal' : 'Switch at renewal'
  const manage = guard({ label: 'Manage subscription', look: 'ink', act: 'manage' })
  switch (b.status) {
    case 'demo': return guard({ label: mine ? 'Subscribe' : short, look: mine ? 'ink' : 'soft', act: 'review' })
    case 'pending': return b.pending.plan.id === plan.id
      ? guard({ label: 'Finish payment', look: 'ink', act: 'pay' })
      : { label: current ? short : 'Subscribe', look: 'soft', off: `You started a payment for ${b.pending.plan.name}. Finish or change it first.` }
    case 'active': {
      // just kept (owner, 2026-12-03): the card says so in its note slot
      if (mine) return b.kept ? { ...manage, helper: <span role="status" data-billing-kept-line><B>{plan.name}</B> will keep renewing on <B>{date(b.renews)}</B>.</span> } : manage
      const BANK_TIP_CHANGE = 'Your bank payment is processing. Your plan changes once it clears; nothing else can be changed until then.'
      if (b.processing) return { label: b.processing.plan.id === plan.id ? 'Processing' : short, look: 'soft', off: BANK_TIP_CHANGE }
      // the booked plan's card (owner, 2026-11-28): "Switching to Growth on Dec 27" in the note slot, and "Keep my plan" (owner, 2026-12-03: was "Withdraw")
      if (b.scheduled?.plan.id === plan.id) return guard({ label: 'Keep my plan', look: 'soft', act: 'withdraw', helper: <>Switching to <B>{plan.name}</B> on <B>{date(b.scheduled.starts)}</B></> })
      return guard({ label: change, look: 'soft', act: 'review' })
    }
    // owner, 2026-12-03 (as the app): while the plan is set to end, its own card undoes that in one click ("Keep my
    // plan": no review step, no payment) and the other cards still work and say what will happen: "Upgrade now" (the
    // cancellation goes once it is paid) or "Switch on <the day it was set to end>". Only an overdue invoice switches them off.
    case 'cancelling': return mine ? guard({ label: 'Keep my plan', look: 'ink', act: 'keepnow' })
      : guard({ label: endingLabel(priceOf(plan.id), current ? priceOf(current.id) : null, date(b.paidThrough)), look: 'soft', act: 'review' })
    case 'pastdue': return mine ? manage : { label: change, look: 'soft', off: 'Pay the overdue invoice to switch plans.' }
    // no plan / hand-set, ended, demo ended. One black primary per view: the most chosen plan's; the others are outlined
    default: return guard({ label: 'Subscribe', look: plan.tag === 'Most chosen' ? 'ink' : 'soft', act: 'review' })
  }
}

// The card's note slot, as the app's Plans cards (owner, 2026-11-24 to 28; app: components/dashboard-redesign/plans.tsx,
// pinned by scripts/mock-unit/plans-request.test.mjs): the note's parts as small chips that never break ("Your plan" on
// the current plan; "+100 prompts", "+5 competitors", "+2 logins" on a bigger one; "Fewer prompts than your plan" on a
// smaller one). A state's own line (a request sent or failed, a payment started, a change booked, a plan ending) takes
// the chips' place in the same slot, so the card's rows never move and nothing sits under the button.
// Owner, 2026-12-03 (alignment pass, as the app): every note in the slot is drawn with ONE chip style (NOTE_CHIP), a
// state's line too (it wraps inside its chip); the slot is two lines of chips tall (52px) on every card of the tab, with
// or without a note, so the buttons sit at the same height; nothing is cut (no line clamp).
const noteOf = (plan, marked, a) => (marked && plan.id === marked.id ? (a.tag ?? 'Your plan') : planNote(plan, marked))
const NOTE_CHIP = 'rounded-md bg-tint px-2 py-[3px] text-stone-700'
function NoteChips({ note }) {
  return note.split(' · ').filter(Boolean).map((seg) => <span key={seg} data-diff-seg className={`${NOTE_CHIP} whitespace-nowrap`}>{seg}</span>)
}

// rowCount / itemRows: the rows the tab's cards share
function PlanCard({ plan, b, current, req, onAct, slot = true, picked = false, gone = false, landed = false, rowCount, itemRows, promptsRow = false }) {
  const a = cardAction(plan, b, current)
  const priced = b.pricesShown && b.canPay && priceOf(plan.id) != null
  // which plan the "+100 prompts" chips compare with: yours; none marked for an ended or plan-less account
  const marked = b.status === 'ended' || b.status === 'demo-ended' ? null : current
  const yours = Boolean(marked && plan.id === marked.id)
  const reqHelp = req === 'sent' ? 'We’ll reach out within one business day.' : req === 'failed' ? `Couldn’t send your request. Email us at ${WORKSPACE.support}.` : null
  const note = noteOf(plan, marked, a)
  const line = reqHelp ?? a.helper ?? null // a state's own line, in the note slot in place of the chips
  // the same rows in the same order on every card (plan/cardRows.js). Where billing is live the price takes the big-number
  // slot, so the prompt count leads the list, on every card of the tab: the unpriced one (Enterprise) too, as the app
  const rows = cardRows(plan, { prompts: promptsRow })
  const button = a.legacy && req === 'sending' ? <Btn look="soft" size="lg" full busy busyLabel="Sending…">{a.label}</Btn>
    : a.legacy && req === 'sent' ? <Btn look="soft" size="lg" full disabled className="!opacity-100">Request sent<Check size={14} aria-hidden /></Btn>
      : a.legacy && req === 'failed' ? <Btn look="soft" size="lg" full onClick={() => onAct('request', plan)}>Try again</Btn>
        : <Btn look={a.look} size="lg" full off={a.off} disabled={a.dead} busy={req === 'opening'} onClick={a.act ? (e) => onAct(a.act, plan, e.currentTarget) : undefined}>{a.label}</Btn>
  return (
    // border (owner, 2026-11-24, as the app): the light border at rest on EVERY card, the current plan included; ink only
    // on hover or keyboard focus. The current plan is marked by "Your plan" in the note slot, not by an outline
    <article aria-label={`${plan.name} plan`} data-plan={plan.id} data-picked={picked ? '' : undefined} data-gone={gone ? '' : undefined} data-landed={landed ? '' : undefined} data-lead={yours || a.look === 'ink' ? '' : undefined}
      // its parts and its list's rows sit on the card row's shared rows (subgrid), so the name, number, note, button and
      // each "This includes" row are at the same height on every card of the row
      className="grid min-w-0 rounded-xl border border-line bg-surface p-5 transition-[border-color] duration-200 hover:border-ink has-[:focus-visible]:border-ink"
      style={{ gridRow: `span ${rowCount}`, gridTemplateRows: 'subgrid' }}>
      <div className="flex min-w-0 items-center gap-2">
        <h3 data-card-name className="truncate text-title font-medium text-stone-900">{plan.name}</h3>
        {/* beside the name: only the plan's own tag ("Most chosen"); "Your plan" sits in the note slot (owner, 2026-11-25 / 28) */}
        {plan.tag && <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-tint px-2 text-[12px] leading-4 font-medium text-stone-600">{plan.tag}</span>}
      </div>
      {/* the big number: the plan's prompts; where billing is live, the workspace's price with a small muted "/mo"
          (the one place "/mo" is used). The number stays with its unit */}
      {priced
        ? <Pending as="p" n="decision 6" className="mt-2.5 whitespace-nowrap"><span data-card-num className="text-kpi font-bold tabular-nums text-stone-900">{money(priceOf(plan.id))}</span> <span className="text-[13px] leading-[18px] text-stone-500">/mo</span></Pending>
        // owner, 2026-12-03: a plan with no price, where the others show theirs: "Custom" with "pricing" where they say
        // "/mo" (its "500+ prompts" stays the list's first row, so the rows line up across the cards)
        : promptsRow ? <p className="mt-2.5 whitespace-nowrap" data-card-custom><span data-card-num className="text-kpi font-bold text-stone-900">Custom</span> <span className="text-[13px] leading-[18px] text-stone-500">pricing</span></p>
        : <p className="mt-2.5 whitespace-nowrap"><span className="text-kpi font-bold tabular-nums text-stone-900">{plan.prompts}{plan.promptsPlus ? '+' : ''}</span> <span className="text-[13px] leading-[18px] text-stone-500">prompts</span></p>}
      <div aria-hidden className="mt-5 h-px bg-line" />
      {/* the note slot: two lines tall on every card of the tab, so the buttons line up; no slot when no card has a note */}
      {slot && (
        <div data-plan-note-slot className="mt-4 min-h-[52px] min-w-0">
          <p role="status" data-plan-diff className={`flex min-w-0 flex-wrap content-start items-start gap-1 text-[13px] leading-[18px] text-stone-600 tabular-nums ${landed && yours ? 'cx-pop' : ''}`}>
            {line ? <span data-diff-seg="line" className={`${NOTE_CHIP} min-w-0 text-pretty`}>{line}</span> : note ? <NoteChips note={note} /> : null}
          </p>
        </div>
      )}
      <div className={slot ? 'mt-4' : 'mt-6'}>
        {button}
        {/* a tab with no note slot: a state's line has nowhere else to go */}
        {!slot && line && <p role="status" className="mt-1.5 text-[12px] leading-[18px] text-stone-500 text-pretty">{line}</p>}
      </div>
      <p className="mt-6 text-[13px] leading-[18px] text-stone-500">This includes:</p>
      <ul data-plan-items className="mt-3 grid min-w-0 gap-y-3" style={{ gridRow: `span ${itemRows}`, gridTemplateRows: 'subgrid' }}>
        {rows.map((r) => (r.missing ? (
          // a row the plan has no value for stays in its place, muted: "—" where the tick is, then the row's name
          <li key={r.id} data-plan-item={r.id} data-plan-item-missing aria-label={`${r.name}: not included`} className="flex min-w-0 items-start gap-2.5 text-[14px] leading-5 text-stone-500">
            <span aria-hidden className="flex w-3.5 shrink-0 justify-center">—</span>
            <span aria-hidden className="min-w-0 truncate">{r.name}</span>
          </li>
        ) : (
          <li key={r.id} data-plan-item={r.id} className={`flex min-w-0 items-start gap-2.5 text-[14px] leading-5 ${r.id === 'review' ? 'font-medium text-stone-900' : 'text-stone-600'}`}>
            <Check size={14} className="mt-[3px] shrink-0 text-stone-500" aria-hidden />
            {r.id === 'engines'
              ? <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1"><span><span className="font-medium text-stone-900 tabular-nums">{r.key}</span>{r.rest}</span><span className="flex items-center gap-1">{r.engines.map((e) => <Mark key={e.label} item={e} />)}</span></span>
              : r.id === 'review' ? <span className="min-w-0">{r.key}</span>
                : <span className="min-w-0"><span className="font-medium text-stone-900 tabular-nums">{r.key}</span>{r.rest}</span>}
          </li>
        )))}
      </ul>
    </article>
  )
}

// a compare cell's value
function Value({ v }) {
  if (v === true) return <Check size={16} className="text-stone-700" aria-label="Included" />
  if (v == null) return <span className="text-stone-400" aria-label="Not included">—</span>
  if (typeof v === 'string') return <span className="font-semibold text-stone-900">{v}</span>
  if (v.plain) return <span className="text-stone-700">{v.plain}</span>
  if (v.text) return <span><span className="font-semibold text-stone-900">{v.text}</span><span className="text-stone-600">{v.muted}</span></span>
  return (
    <ul className="flex flex-col gap-1.5 text-left">
      {v.list.map((it) => <li key={it.label} className="flex items-start gap-1.5 text-stone-700"><span className="mt-[2px]"><Mark item={it} /></span><span className="text-pretty">{it.label}</span></li>)}
      {v.more && <li className="pl-5 text-stone-500">{v.more}</li>}
    </ul>
  )
}

// the footer note, in full (owner, 2026-11-28: never cut off)
function FootNote() {
  return (
    <span className="flex items-start gap-1.5 text-[12px] leading-4 text-stone-500">
      <Info size={13} className="mt-px shrink-0" aria-hidden />
      <span className="text-pretty">{FOOT_NOTE}</span>
    </span>
  )
}

// after an upgrade from a plan that paused items (owner, 2026-12-02): offer to turn them back on, up to the new limits
function RestoreOffer() {
  const st = pausedState()
  if (!st?.restorable.length) return null
  return <> <TextLink data-keep-restore onClick={() => navigate(keepHref({ mode: 'restore', back: '/plans?tab=plans' }))} className="!text-[13px]">Turn paused items back on</TextLink></>
}
// what the page says once after an action (?msg=…), announced once
const MESSAGES = {
  resumed: (b) => <>Your plan is back on. It renews <B>{shortDate(b.renews)}</B>.</>,
  withdrawn: (b) => <>You’re staying on {b.plan.name}.</>,
  scheduled: (b) => <>{b.scheduled?.plan.name} starts <B>{shortDate(b.scheduled?.starts)}</B>.</>,
  cancelled: (b) => <>Your plan ends <B>{shortDate(b.paidThrough)}</B>. You can keep it any time before then.</>,
  paid: () => <>Payment received. Thank you.</>,
  upgraded: (b) => <>You’re on {b.plan.name} now. It renews <B>{shortDate(b.renews)}</B>.<RestoreOffer /></>, // after the checkout (round 2)
  card: () => <>Your card was updated.</>,
}

// the empty Plans page's one button (owner, 2026-12-02; the app's ContactButton): a general request, not tied to a plan.
// Sending…, then "Request sent" and "We’ll reach out within one business day.", or "Try again". ?request=failed previews
// the failure. An admin's View as can't send it (as the app).
function ContactUs({ viewing }) {
  const [ask, setAsk] = useState('idle')
  const fail = new URLSearchParams(window.location.search).get('request') === 'failed'
  const send = () => { if (ask === 'sending' || ask === 'sent') return; setAsk('sending'); setTimeout(() => setAsk(fail ? 'error' : 'sent'), 900) }
  return (
    <>
      <Btn look="ink" className="mt-2" off={viewing ? 'Can’t send requests from this view' : null} busy={ask === 'sending'} busyLabel="Sending…" disabled={ask === 'sent'} onClick={send} data-plans-contact={ask}>
        {ask === 'sent' ? <>Request sent<Check size={14} aria-hidden /></> : ask === 'error' ? 'Try again' : 'Contact us'}
      </Btn>
      {ask === 'sent' && <p role="status" className="text-[13px] leading-[18px] text-stone-500">We’ll reach out within one business day.</p>}
      {ask === 'error' && <p role="alert" className="text-[13px] leading-[18px] text-stone-500">Couldn’t send your request.</p>}
    </>
  )
}

export default function PlansPage() {
  const params = useParams() // re-draws when the address changes (states and actions live in the address)
  const b = billingState()
  const none = params.get('plan') === 'none' || (b.live && ['none', 'ended', 'demo-ended'].includes(b.status))
  const current = none ? null : PLANS.find((p) => p.id === activePlan().id)
  const mo = useMoment()
  const viewAs = b.who === 'viewas'
  const u = promptUsage()
  const show = params.get('show')
  const tab = tabFor(b)
  const [group, setGroup] = useState(params.get('group') === 'self' ? 'self' : current?.group ?? 'dfy')
  const empty = show === 'empty'
  const more = params.get('more')
  const shown = empty ? [] : withPreviewPlans(PLANS.filter((p) => p.group === group), more)
  // the note slot (owner, 2026-11-28, as the app): only when some card of the tab has a note; then every card keeps it
  const slot = shown.some((p) => Boolean(noteOf(p, b.status === 'ended' || b.status === 'demo-ended' ? null : current, cardAction(p, b, current)) || cardAction(p, b, current).helper))
  const counts = Object.fromEntries(GROUPS.map((g) => [g.id, PLANS.filter((p) => p.group === g.id).length]))
  // from 1101px: the shared card width, from the largest tab (the preview's extra plans count), at most 4 across
  const across = planCols([...GROUPS.map((g) => counts[g.id]), shown.length])
  // the rows the tab's cards share (subgrid): the card's parts, then the longest "This includes" list
  const pricedTab = b.pricesShown && b.canPay
  const itemRows = Math.max(1, ...shown.map((p) => cardRows(p, { prompts: pricedTab }).length))
  const rowCount = (slot ? 6 : 5) + itemRows
  // request / opening state per plan; ?request= previews it on the first plan with an action
  const preview = params.get('request')
  const [req, setReq] = useState({})
  const [confirm, setConfirm] = useState(null) // { kind: 'withdraw' | 'resume', anchor, plan }
  const firstAsk = shown.find((p) => cardAction(p, b, current).act === 'request')
  const stateOf = (p) => req[p.id] ?? (preview && p.id === firstAsk?.id ? preview : null)
  const onAct = (act, plan, anchor) => {
    if (act === 'request') {
      setReq((r) => ({ ...r, [plan.id]: 'sending' }))
      setTimeout(() => setReq((r) => ({ ...r, [plan.id]: preview === 'failed' ? 'failed' : 'sent' })), 900)
    } else if (act === 'review') {
      // the card the client picks is one continuous object (owner, 2026-11-28): it lifts here, then flies into its place
      // in the checkout's first step (Checkout.jsx). Phones and reduced motion: straight to the checkout
      // an account with a plan walks Choose what to keep first (owner, 2026-12-03): no lift, the flow is its own page
      const href = changeHref(plan, PLANS.find((p) => p.id === activePlan().id) ?? null, { hasSub: Boolean(b.hasSub && (b.status === 'active' || b.status === 'cancelling')) })
      const card = anchor?.closest?.('article')
      if (href.startsWith('/plans/keep')) navigate(href)
      else if (card && !reducedMotion() && window.matchMedia('(min-width: 768px)').matches) {
        const r = (sel) => card.querySelector(sel)?.getBoundingClientRect() ?? null
        setMoment({ pick: { planId: plan.id, rect: card.getBoundingClientRect(), nameRect: r('[data-card-name]'), numRect: r('[data-card-num]') }, landed: null })
        setTimeout(() => navigate(`/plans/checkout?plan=${plan.id}&from=${activePlan().id}`), 170)
      } else navigate(`/plans/checkout?plan=${plan.id}&from=${activePlan().id}`)
    }
    // "Keep my plan" on the card of a plan set to end: done at once; the card then says it keeps renewing
    else if (act === 'keepnow') setParams({ sub: 'active', keptcard: '1', msg: null })
    else if (act === 'manage') { setParams({ tab: 'billing', msg: null }); requestAnimationFrame(() => document.getElementById('billing-first')?.focus()) }
    else if (act === 'change') setParams({ tab: 'billing', change: plan.id, msg: null })
    else if (act === 'withdraw' || act === 'resume') setConfirm({ kind: act, anchor, plan })
    else if (act === 'pay' || act === 'payinvoice') {
      // anything that leaves for the payment page waits for the server: "Opening…", then the page (same tab)
      setReq((r) => ({ ...r, [plan.id]: 'opening' }))
      setTimeout(() => navigate(`/plans/pay?kind=${act === 'pay' ? 'checkout' : 'invoice'}&plan=${plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700)
    }
  }
  // the card row (owner, 2026-12-02, as the app): one column on phones, 2 per row from 768 to 1100px, then the shared
  // width of the largest tab, at most 4 across (`across`); nothing scrolls sideways
  const cols = { gridTemplateColumns: `minmax(160px, 1.05fr) repeat(${Math.max(1, shown.length)}, minmax(0, 1fr))` }
  // the renewal terms show under the card row only when a pay action shows (Subscribe, Finish payment)
  const payShown = b.pricesShown && b.canPay && ['none', 'demo', 'pending', 'ended', 'demo-ended'].includes(b.status)
  const msg = MESSAGES[params.get('msg')]
  const testMode = b.live && b.seller === 'test' && b.admin
  const ended = b.status === 'ended'

  const header = (
    <div className="flex items-start justify-between gap-6">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[28px] leading-8 font-semibold tracking-[-0.025em] text-stone-900 lg:text-[40px] lg:leading-[44px] lg:tracking-[-0.03em]">
          {/* 40px (the round-2 page title). Not the text-page class: it also matches --color-page and paints the title page-coloured */}
          Plans
          {/* a workspace in test mode shows prices only to its own admins, each page marked with the pill */}
          {testMode && (
            <span tabIndex={0} className="group/tm relative inline-flex rounded-full tracking-normal outline-none focus-visible:ring-2 focus-visible:ring-focus">
              <StatusPill>Test mode</StatusPill>
              <span role="tooltip" className="tip-dark pointer-events-none absolute left-0 top-full z-30 mt-2 w-max opacity-0 transition-opacity duration-150 group-hover/tm:opacity-100 group-focus-visible/tm:opacity-100">Test mode. No real payments are taken.</span>
            </span>
          )}
        </h1>
        {/* no limits line under the title (as live, 2026-11-28). Only what a viewer must know stays: an admin's View as,
            and for a superadmin, no plan or how far over it is */}
        {isSuperadmin() && (!current || u.over > 0) && (
          <p className="mt-1 text-[13px] leading-[18px] text-stone-500 tabular-nums text-pretty lg:text-[14px] lg:leading-5">
            {[isSuperadmin() && !current && 'No plan assigned', isSuperadmin() && u.over > 0 && `${u.real} of ${u.limit} · ${u.over} over plan`].filter(Boolean).join(' · ')}
          </p>
        )}
        {/* demo only: when it ends (the date is said here once, not on the cards) */}
        {/* a plan set by hand that ends on a date (owner, 2026-12-03, the app's line) */}
        {b.handSet && <p data-plans-handset className="mt-1 text-[13px] leading-[18px] text-stone-600 text-pretty lg:text-[14px] lg:leading-5">{handSetParts({ planName: b.handSet.planName, endsLabel: shortDate(b.handSet.endsAt), byAgency: b.handSet.byAgency }).map((x, i) => (typeof x === 'string' ? x : <DateTip key={i} iso={b.handSet.endsAt} bold />))}</p>}
        {b.status === 'demo' && <p className="mt-1 text-[13px] leading-[18px] text-stone-600 lg:text-[14px] lg:leading-5">Demo ends <DateTip iso={b.demoEnds} bold /></p>}
      </div>
      {!ended && b.status !== 'demo-ended' && <HeaderBell hairline={false} className="lg:pt-1" />}
    </div>
  )
  const billingTab = b.hasSub && tab === 'billing' // the Billing tab has its own loading and error states
  if (show === 'loading' && !billingTab) return <>{header}<div aria-busy="true" aria-label="Loading plans" className="flex flex-col gap-4"><Skeleton className="h-9 w-56" /><div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[420px] !rounded-2xl" />)}</div><Skeleton className="h-64 !rounded-2xl" /></div></>
  if (show === 'error' && !billingTab) return <>{header}<div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface px-5 py-6"><p className="text-[14px] leading-5 text-stone-700">The plans couldn’t be loaded. Reload the page to try again.</p><Btn look="line" onClick={() => setParams({ show: null })}>Reload</Btn></div></>

  const plansTab = (
    <>
      {/* a demo that ended where billing is live: it never had a subscription, so no tabs; this card sits above the cards */}
      {b.status === 'demo-ended' && b.live && (
        <section className="rounded-2xl border border-line bg-surface px-5 py-5">
          <h2 className="text-title font-semibold text-stone-900">Your demo has ended</h2>
          <p className="mt-1 text-[14px] leading-5 text-stone-600 text-pretty">Pick a plan to keep going. <Pending n="decision 12">Your dashboard is kept until <DateTip iso={b.keptUntil} bold />.</Pending></p>
        </section>
      )}
      {!ended && b.status !== 'demo-ended' && (
        // owner, 2026-12-03 (later the same day): "Trusted by" and the switch are left-aligned again, with the title
        <div data-trusted-by className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="text-[13px] leading-[18px] text-stone-500">Trusted by</span>
          {TRUSTED.filter((t) => t.domain !== account.domain).map((t) => (
            <span key={t.domain} className="inline-flex items-center gap-2 text-[15px] leading-[22px] text-stone-700">
              <SiteLogo domain={t.domain} name={t.name} className={`h-5 w-5 rounded-[5px] ${t.darkTile ? 'logo-dark-tile' : ''}`} initialClass="text-[10px]" />{t.name}
            </span>
          ))}
        </div>
      )}
      {/* the seller can't take payments (restricted or disconnected): the page shows as "billing not live" */}
      {b.live && b.seller === 'paused' && <p className="text-[13px] leading-[18px] text-stone-500 text-pretty">Online payment isn’t available right now. Talk to us and we’ll set up your plan.</p>}

      {empty ? (
        <section className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <h2 className="text-title font-semibold text-stone-900">No plans to show yet.</h2>
          <p className="text-[14px] leading-5 text-stone-600">Talk to us and we’ll set one up.</p>
          {/* owner, 2026-12-02: a general "Contact us" request, not tied to a plan (as the app: off in an admin's View as) */}
          <ContactUs viewing={viewAs} />
        </section>
      ) : (
        <>
          {/* owner, 2026-12-03 (later the same day): left-aligned again, under "Trusted by" */}
          <div className="mt-2 flex justify-start"><GroupSwitch id="plans-top" value={group} onChange={setGroup} counts={counts} /></div>
          {/* owner, 2026-12-02 (the app's breakpoints, plans.tsx .plan-cards-wrap): phones one column; 768–1100px 2 per row;
              from 1101px the shared width of the largest tab, at most 4 per row, more plans wrap onto the next row */}
          {/* owner, 2026-12-03 (as the app, after the alignment pass was partly undone): equal slots sized by the tab with
              the most plans, from the content's left edge on both tabs: a tab with fewer cards is NOT centred and the
              cards are not laid over the compare table's columns, so switching tabs keeps the cards in the same spots */}
          <div data-picking={mo.pick ? mo.pick.planId : undefined} className={`plan-row ${PLAN_ROW_GRID} gap-x-3 gap-y-0 py-1.5`}
            style={{ '--plan-cols': across, '--plan-n': Math.min(Math.max(1, shown.length), across), gridTemplateRows: `repeat(${rowCount}, auto)` }}>
            {shown.map((p) => <PlanCard key={p.id} plan={p} b={b} current={current} req={stateOf(p)} onAct={onAct} slot={slot} rowCount={rowCount} itemRows={itemRows} promptsRow={pricedTab}
              picked={mo.pick?.planId === p.id} gone={false} landed={mo.landed === p.id} />)}
          </div>

          {/* the compare table, with no heading of its own (as live, 2026-11-28) */}
          <section aria-label="Compare plans" className="mt-4">
            {/* never scrolls sideways from 1024px; below that the table scrolls and the first column stays */}
            <div className="max-lg:overflow-x-auto">
              <div className="max-lg:min-w-[760px]">
                <div className="sticky top-0 z-10 grid items-end gap-x-4 border-b border-line bg-page pb-3 pt-4 max-lg:top-14" style={cols}>
                  {/* owner, 2026-12-01: no group label here (the tabs above name it); an empty first cell */}
                  <div aria-hidden className="max-lg:sticky max-lg:left-0 max-lg:bg-page" />
                  {/* owner, 2026-12-01: the price small and muted under the name, then the prompts ("$3,500/mo · 200 prompts") */}
                  {shown.map((p) => (
                    <div key={p.id} className="text-center">
                      <div className="text-[13px] leading-[18px] font-semibold text-stone-900">{p.name}</div>
                      <div className="text-[12px] leading-4 text-stone-500 tabular-nums">{b.pricesShown && b.canPay && priceOf(p.id) != null && <>{money(priceOf(p.id))}/mo · </>}{p.prompts}{p.promptsPlus ? '+' : ''} prompts</div>
                    </div>
                  ))}
                </div>
                {SECTIONS.map((s) => {
                  // rows no plan in this group has are hidden; a section with no rows left isn't drawn
                  const rows = s.rows.filter((r) => shown.some((p) => r.values[p.id] != null))
                  if (!rows.length) return null
                  return (
                    <div key={s.title} role="table" aria-label={s.title}>
                      <h3 className="border-b border-line pb-3 pt-7 text-[16px] leading-6 font-semibold text-stone-900">{s.title}</h3>
                      {rows.map((r) => (
                        <div key={r.label} role="row" className="grid items-start gap-x-4 border-b border-line py-3.5 text-[13px] leading-[18px]" style={cols}>
                          <div role="rowheader" className="max-lg:sticky max-lg:left-0 max-lg:bg-page">
                            <div className="font-semibold text-stone-900 text-pretty">{r.label}</div>
                            {r.sub && <div className="mt-0.5 text-[12px] leading-4 text-stone-500 text-pretty">{r.sub}</div>}
                          </div>
                          {shown.map((p) => <div key={p.id} role="cell" className="flex justify-center text-center tabular-nums"><Value v={r.values[p.id] ?? null} /></div>)}
                        </div>
                      ))}
                    </div>
                  )
                })}
                {/* the buttons again in the last row, the note at its left */}
                <div className="grid items-center gap-x-4 py-3" style={cols}>
                  <FootNote />
                  {shown.map((p) => {
                    const a = cardAction(p, b, current)
                    const r = stateOf(p)
                    return (
                      <div key={p.id}>
                        {a.legacy && r === 'sent' ? <Btn look="soft" full disabled className="!opacity-100">Request sent<Check size={14} aria-hidden /></Btn>
                          : a.legacy && r === 'sending' ? <Btn look="soft" full busy busyLabel="Sending…">{a.label}</Btn>
                            : <Btn look={a.look} full off={a.off} disabled={a.dead} busy={r === 'opening'} onClick={a.act ? (e) => onAct(a.act, p, e.currentTarget) : undefined}>{a.legacy && r === 'failed' ? 'Try again' : a.label}</Btn>}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  )

  // the Billing tab draws its own header (Walbox round: a "Plans / Billing" breadcrumb, "Billing" and one line, its
  // sub-tabs); the message after an action sits under its sub-tabs
  if (billingTab && show !== 'empty') {
    const notice = msg && <p role="status" className="flex items-center gap-2 text-[13px] leading-[18px] text-stone-700"><Check size={14} className="shrink-0 text-stone-500" aria-hidden /><span>{msg(b)}</span></p>
    return <BillingTab b={b} testMode={testMode} notice={notice} bell={<HeaderBell hairline={false} />} />
  }
  return (
    <>
      {header}
      {/* one page, two tabs: once the client has a subscription, "Plans" and "Billing" (manage subscription and
          invoices). No plan, a hand-set plan, a demo or a pending payment: no tabs, the page is the plan cards */}
      {b.hasSub && <Tabs id="plans" label="Plans" value={tab} onChange={(t) => setParams({ tab: t, msg: null, change: null })} tabs={[['plans', 'Plans'], ['billing', 'Billing']]} />}
      {msg && <p role="status" className="flex items-center gap-2 text-[13px] leading-[18px] text-stone-700"><Check size={14} className="shrink-0 text-stone-500" aria-hidden /><span>{msg(b)}</span></p>}
      {/* the tab's content moves with the step motion (200ms, 12px; a fade with reduced motion) */}
      <div key={tab} id="plans-panel" role={b.hasSub ? 'tabpanel' : undefined} aria-labelledby={b.hasSub ? `plans-tab-${tab}` : undefined} className={`flex flex-col gap-3 md:gap-4 ${b.hasSub ? 'modal-step' : ''}`}>
        {plansTab}
      </div>

      {confirm?.kind === 'withdraw' && (
        <ConfirmPopover anchor={confirm.anchor} title="Keep my plan?" body={`Your change to ${confirm.plan.name} will be withdrawn.`} confirmLabel="Keep my plan" cancelLabel="Not now"
          onConfirm={() => { setConfirm(null); setParams({ sub: 'active', msg: 'withdrawn' }) }} onCancel={() => setConfirm(null)} />
      )}
      {confirm?.kind === 'resume' && (
        <ConfirmPopover anchor={confirm.anchor} title="Keep my plan?" body={`It renews ${shortDate(b.paidThrough)} at ${money(b.price)} per month.`} confirmLabel="Keep my plan" cancelLabel="Not now"
          onConfirm={() => { setConfirm(null); setParams({ sub: 'active', msg: 'resumed' }) }} onCancel={() => setConfirm(null)} />
      )}
    </>
  )
}
