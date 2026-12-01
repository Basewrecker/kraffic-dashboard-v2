import { limitTone } from './usage.js'

// The Billing page's banner (owner, 2026-12-01): one at a time, the first that applies in this order.
//   paused      the grace period ran out after a failed payment (the plan ended for non-payment)
//   failed      a payment failed and will be tried again
//   processing  a bank payment is still clearing
//   cancelled   the plan ends on a date
//   scheduled   a downgrade is booked for the renewal
//   expiring    the card on file expires within 30 days, before the next charge
//   near        75% or more of the prompts are in use (where the meter turns amber: billing/usage.js limitTone)
export const NOTICE_ORDER = ['paused', 'failed', 'processing', 'cancelled', 'scheduled', 'expiring', 'near']

// b: the billing state (billing/state.js) · cardExpiry: 'expiring' | 'expired' | 'ok' | null, only when the card on
// file is shown to this person · used / limit: this month's prompts
export function noticeOf({ b, cardExpiry = null, used = 0, limit = null }) {
  const on = {
    paused: b.status === 'ended' && b.endedWhy === 'nonpay',
    failed: b.status === 'pastdue',
    processing: Boolean(b.processing),
    cancelled: b.status === 'cancelling',
    scheduled: Boolean(b.scheduled),
    expiring: b.status === 'active' && cardExpiry === 'expiring' && Boolean(b.renews),
    near: b.status === 'active' && limitTone(used, limit) !== 'ok',
  }
  if (b.status === 'ended' && !on.paused) return null
  return NOTICE_ORDER.find((k) => on[k]) ?? null
}
