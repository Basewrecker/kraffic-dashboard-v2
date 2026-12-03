// What changes when an account moves from its plan to another (the checkout, billing round 2). Pure: no prices or
// dates are read here, they are passed in, so it is tested on its own (change.test.js).
//
//   planChange(plan, current, { price, currentPrice, hasSub, today, renews, used, prorated })
//   → kind        'new' (no plan to compare with) · 'same' · 'upgrade' · 'downgrade' (by prompts, then competitors,
//                 then logins: catalog.planAction, never by price)
//     deltas      { prompts, competitors, logins, engines, price }: new minus current (null where either is unknown)
//     added       engines the new plan adds · removed: engines it drops
//     deferred    a subscriber's downgrade: nothing today, it starts at the renewal
//     prorated    a subscriber's upgrade (owner, 2026-11-29; replaces round 2's "charged in full today"): it starts
//                 today and today's charge is only the difference for the rest of this period, (new − old monthly) ×
//                 days left ÷ days in the period, in whole dollars. A `prorated` amount passed in wins: the app shows the
//                 payment provider's own figure (the sample Growth → Authority is the owner's $2,333.33, billing/state.js)
//     dueToday    the amount charged today · startsOn: the day the new plan starts
//     room        prompts free on the new plan with today's usage (never below 0) · over: prompts above its limit
import { planAction } from '../plan/catalog.js'

const diff = (a, b) => (a == null || b == null ? null : a - b)
const DAY = 86400000
const at = (iso) => Date.parse(`${iso.slice(0, 10)}T12:00:00Z`)

// the monthly difference for what is left of the period that ends on `renews` (it began a month before), whole dollars
export function prorate(monthlyDiff, today, renews) {
  const d = Math.max(0, monthlyDiff ?? 0)
  if (!today || !renews) return d
  const start = new Date(at(renews))
  start.setUTCMonth(start.getUTCMonth() - 1)
  const total = Math.round((at(renews) - start.getTime()) / DAY)
  const left = Math.max(0, Math.min(total, Math.round((at(renews) - at(today)) / DAY)))
  return Math.round((d * left) / total)
}

export function planChange(plan, current, { price = null, currentPrice = null, hasSub = false, today, renews, used = 0, prorated = null } = {}) {
  const same = Boolean(current && plan.id === current.id)
  const kind = !current ? 'new' : same ? 'same' : planAction(plan, current) === 'Upgrade' ? 'upgrade' : 'downgrade'
  const has = (p, e) => p.engines.some((x) => x.label === e.label)
  const added = current ? plan.engines.filter((e) => !has(current, e)) : []
  const removed = current ? current.engines.filter((e) => !has(plan, e)) : []
  const deferred = hasSub && kind === 'downgrade'
  const isProrated = hasSub && kind === 'upgrade' && price != null && currentPrice != null
  return {
    kind,
    deltas: {
      prompts: current ? diff(plan.prompts, current.prompts) : null,
      competitors: current ? diff(plan.competitors, current.competitors) : null,
      logins: current ? diff(plan.logins, current.logins) : null,
      engines: current ? added.length - removed.length : null,
      price: current ? diff(price, currentPrice) : null,
    },
    added,
    removed,
    deferred,
    prorated: isProrated,
    dueToday: same && hasSub ? 0 : deferred ? 0 : isProrated ? (prorated ?? prorate(price - currentPrice, today, renews)) : price,
    startsOn: deferred ? renews : today,
    room: Math.max(0, plan.prompts - used),
    over: Math.max(0, used - plan.prompts),
  }
}

// ---- a plan that is set to end, and a plan set by hand (owner, 2026-12-03; the app's own strings) ---------------------
// The other cards' button while the plan is set to end: a plan that costs more starts now ("Upgrade now": the
// cancellation goes once it is paid); any other starts on the day the plan was set to end ("Switch on Dec 27": the
// cancellation is removed and the plan starts then). endsLabel: that day, already formatted.
export const endingLabel = (price, currentPrice, endsLabel) => (price != null && currentPrice != null && price > currentPrice ? 'Upgrade now' : `Switch on ${endsLabel}`)
// The first lines of the change's confirmation and of the upgrade checkout while the plan is set to end, as parts
// (bold: the dates and the new plan's name):
//   a switch    "Your Growth plan was set to end on Dec 27. You’ll switch to Starter on Dec 27 instead."
//   an upgrade  "Your Growth plan was set to end on Dec 27. Once this upgrade is paid it keeps renewing instead."
export function wasEndingParts({ current = null, endsLabel, picked = null, startsLabel = endsLabel, upgrade = false }) {
  const head = [`Your ${current || 'current'} plan was set to end on `, { b: endsLabel }]
  return upgrade ? [...head, '. Once this upgrade is paid it keeps renewing instead.']
    : [...head, '. You’ll switch to ', { b: picked }, ' on ', { b: startsLabel }, ' instead.']
}
// A package set by hand with an end date, for an account with no subscription, under the Plans title:
//   "Your Growth access (set by your agency) ends Dec 15. Choose a plan to keep going after that."
// A direct client has no agency: the bracket is left out. No plan name: "Your access ends …".
export const handSetParts = ({ planName = null, endsLabel, byAgency = false }) => [
  `Your ${planName ? `${planName} ` : ''}access${byAgency ? ' (set by your agency)' : ''} ends `, { b: endsLabel }, '. Choose a plan to keep going after that.',
]
export const partsText = (parts) => parts.map((x) => (typeof x === 'string' ? x : x.b)).join('')
