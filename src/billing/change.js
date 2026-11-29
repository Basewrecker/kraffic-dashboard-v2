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

// the checkout summary's muted line (round 4): "200 → 300 prompts · 5 → 10 competitors"; a limit with nothing to
// compare with (no plan, or the same number) reads on its own ("300 prompts")
const pair = (from, to, word) => (from == null || from === to ? `${to} ${word}` : `${from} → ${to} ${word}`)
export const limitsLine = (plan, current) => [pair(current?.prompts, plan.prompts, 'prompts'), pair(current?.competitors, plan.competitors, 'competitors')].join(' · ')

// "+100 prompts", "−2 competitors", "+1 engine": a signed count with its word (a true minus); null for no change
export function deltaLabel(n, word) {
  if (n == null || n === 0) return null
  const w = Math.abs(n) === 1 ? word : `${word}s`
  return { sign: n > 0 ? '+' : '−', n: Math.abs(n), word: w }
}
