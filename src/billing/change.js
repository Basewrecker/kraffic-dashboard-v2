// What changes when an account moves from its plan to another (the checkout, billing round 2). Pure: no prices or
// dates are read here, they are passed in, so it is tested on its own (change.test.js).
//
//   planChange(plan, current, { price, currentPrice, hasSub, today, renews, used })
//   → kind        'new' (no plan to compare with) · 'same' · 'upgrade' · 'downgrade' (by prompts, then competitors,
//                 then logins: catalog.planAction, never by price)
//     deltas      { prompts, competitors, logins, engines, price }: new minus current (null where either is unknown)
//     added       engines the new plan adds · removed: engines it drops
//     deferred    a subscriber's downgrade: nothing today, it starts at the renewal (an upgrade starts today, charged in
//                 full: the owner's brief for round 2, which overrides pending decision 9 for upgrades)
//     dueToday    the amount charged today · startsOn: the day the new plan starts
//     room        prompts free on the new plan with today's usage (never below 0) · over: prompts above its limit
import { planAction } from '../plan/catalog.js'

const diff = (a, b) => (a == null || b == null ? null : a - b)

export function planChange(plan, current, { price = null, currentPrice = null, hasSub = false, today, renews, used = 0 } = {}) {
  const same = Boolean(current && plan.id === current.id)
  const kind = !current ? 'new' : same ? 'same' : planAction(plan, current) === 'Upgrade' ? 'upgrade' : 'downgrade'
  const has = (p, e) => p.engines.some((x) => x.label === e.label)
  const added = current ? plan.engines.filter((e) => !has(current, e)) : []
  const removed = current ? current.engines.filter((e) => !has(plan, e)) : []
  const deferred = hasSub && kind === 'downgrade'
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
    dueToday: same && hasSub ? 0 : deferred ? 0 : price,
    startsOn: deferred ? renews : today,
    room: Math.max(0, plan.prompts - used),
    over: Math.max(0, used - plan.prompts),
  }
}

// "+100 prompts", "−2 competitors", "+1 engine": a signed count with its word (a true minus); null for no change
export function deltaLabel(n, word) {
  if (n == null || n === 0) return null
  const w = Math.abs(n) === 1 ? word : `${word}s`
  return { sign: n > 0 ? '+' : '−', n: Math.abs(n), word: w }
}
