// Billing's sample states (mock data; nothing here is a real price, plan or date). Every billing screen reads the
// account's state from here, and every state in the brief's checklist opens from the address:
//
//   ?billing=live                   the workspace's billing is live (default: not live = today's page, no prices)
//   ?keptcard=1 (the card after Keep my plan) · ?handset=1|<date> &agency=0 (a plan set by hand that ends; with ?sub=none)
//   ?sub=none|demo|pending|active|processing|scheduled|cancelling|pastdue|ended|demo-ended     the subscription's state
//                                   (processing: on Growth, the upgrade to Authority was paid from a bank account and
//                                   hasn't cleared; the plan changes only when it does)
//   ?ended=nonpay|cancel|refund     why it ended            ?kept=past   past the kept-until date
//   ?who=member                     a team member (default: the owner)      ?userId=…   an admin's View as
//   ?seller=paused|test             the seller can't take payments / is in test mode (?as=admin sees test prices)
//   ?days=11                        days left to pay, for past due (14 … 0)
//   ?show=…                         a screen's own states (loading, error, …; each screen lists its own)
//
// Words: the product's 30-day free period is a "demo" everywhere (never "trial"). Clients never see "Stripe".
import { PLANS } from '../plan/catalog.js'
import { PLAN, activePlan } from '../plan/plan.js'
import { PERIOD_START, TODAY, addDays, addMonths } from './format.js'

// The billing switches stick for the browser tab's session, so a state survives moving between pages (the past-due
// banner on every page, the click-through). ?billing=off clears them. ?userId= (View as) is never sticky: the app
// carries it in the address.
const STICKY = ['billing', 'sub', 'first', 'ended', 'kept', 'who', 'seller', 'days', 'as', 'now', 'to', 'paused', 'tracked'] // now: the plan after a checkout change (plan/plan.js) · to: the plan a downgrade is booked for (with sub=scheduled) · paused / tracked: Choose what to keep (plan/keepState.js)
const KEY = 'auden:billing:preview'
const q = () => {
  if (typeof window === 'undefined') return new URLSearchParams('')
  const url = new URLSearchParams(window.location.search)
  try {
    if (url.get('billing') === 'off') { sessionStorage.removeItem(KEY); return url }
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}')
    const now = Object.fromEntries(STICKY.filter((k) => url.has(k)).map((k) => [k, url.get(k)]))
    // a new ?sub= or ?billing= starts clean (an old ?who=, ?seller= or ?days= doesn't leak into it)
    const merged = url.has('sub') || url.has('billing') ? { billing: saved.billing, ...now } : { ...saved, ...now }
    if (Object.keys(now).length) sessionStorage.setItem(KEY, JSON.stringify(merged))
    for (const [k, v] of Object.entries(merged)) if (v != null && !url.has(k)) url.set(k, v)
  } catch { /* private window: the address alone */ }
  return url
}

// the workspace (the seller on the invoice): product name, legal name and support address are data, never fixed copy
export const WORKSPACE = { product: 'Auden AI', legalName: 'Auden Labs, Inc.', support: 'support@auden.ai', owner: 'billing@northfield.example',
  // SAMPLE, INVENTED (the receipt, owner 2026-12-03: "our legal entity, address and tax ID from the workspace"): the
  // seller's address and tax ID. The app must supply the workspace's own; a line it doesn't have is not drawn.
  address: '2261 Market Street, Suite 4100\nSan Francisco, CA 94114\nUnited States', taxId: 'US EIN 98-7654321' }
// ^ owner: the address receipts go to. SAMPLE (Billing page rebuild, owner 2026-11-29: "Receipt email uses the demo
// brand, not northfield.example"): the Done card's sample brand, Northfield, on a reserved domain. The app must supply it.
// SAMPLE billing details (the Billing tab's "Payment & details"): a made-up company, address and tax ID for the same
// sample brand. The app must supply the customer's own (the payment provider's customer record).
export const BILLING_DETAILS = { company: 'Northfield Ltd.', address: '48 Harbour Street, Suite 300\nPortland, OR 97204\nUnited States', taxId: 'US EIN 12-3456789', email: WORKSPACE.owner }

// the workspace's own price for each package, per month in US dollars (samples). A plan with no price: "Talk to us"
export const PRICES = { visibility: 2000, growth: 3500, authority: 6000, enterprise: null, starter: 99, plus: 199, pro: 399 }
export const priceOf = (planId) => PRICES[planId] ?? null
// Billing round 3 (owner, 2026-11-29): an upgrade starts at once and charges only the prorated difference for the rest
// of this period; a downgrade starts at the next renewal with no charge today. SAMPLE: the owner's figure for Growth →
// Authority today ($2,333.33, INV-0007 on the Billing page); any other upgrade is the price difference for the days
// left (the app takes the payment provider's proration). 0 for a downgrade.
export const dueToday = (fromId, toId, daysLeft = 30, periodDays = 30) => {
  if (fromId === 'growth' && toId === 'authority') return 2333.33
  const d = (priceOf(toId) ?? 0) - (priceOf(fromId) ?? 0)
  return d > 0 ? Math.round((d * daysLeft) / periodDays) : 0
}

// The checkout receipt (owner, 2026-11-29). SAMPLE standing in for the payment provider's upcoming-invoice preview:
// the app MUST show the provider's own lines and total, never figures worked out in the browser. Returns
//   { start, end, lines: [{ kind: 'plan' | 'credit', amount }], total }
//   upgrade   the new plan for the rest of the period + "Unused time on <old plan>" (a negative credit)
//   new       one line: the plan for its first month (a first subscription, or a demo subscribing)
//   downgrade no lines, total 0 (it starts at the renewal)
// Growth → Authority is the owner's own example: $5,600 − $3,266.67 = $2,333.33 for Nov 29 – Dec 27 (28 of 30 days:
// Authority 6,000 × 28/30 = 5,600; Growth 3,500 × 28/30 = 3,266.67). The Billing page's INV-0007 is this invoice.
const PREVIEW = { 'growth>authority': { start: '2026-11-29', plan: 5600, credit: -3266.67 } }
const cents = (n) => Math.round(n * 100) / 100
export const invoicePreview = ({ fromId = null, toId, kind, today, renews }) => {
  const price = priceOf(toId) ?? 0
  if (kind === 'downgrade') return { start: renews, end: renews, lines: [], total: 0 }
  if (kind !== 'upgrade' || !fromId) return { start: today, end: addMonths(today, 1), lines: [{ kind: 'plan', amount: price }], total: price }
  const p = PREVIEW[`${fromId}>${toId}`] ?? { start: today, plan: price, credit: -(priceOf(fromId) ?? 0) }
  return { start: p.start, end: renews, lines: [{ kind: 'plan', amount: p.plan }, { kind: 'credit', amount: p.credit }], total: cents(p.plan + p.credit) }
}

// One invoice. kind: 'renewal' (a month of the plan) · 'proration' (an upgrade part-way through a period). lines are
// the provider's own: { kind: 'plan' | 'credit', plan, amount } (the receipt words them: "Authority · Nov 29 – Dec 27",
// "Unused time on Growth"). status: Paid · Failed (a declined renewal; was "Overdue") · Void · Refunded.
const invoice = (n, date, planId = 'growth', { status = 'Paid', kind = 'renewal', amount = PRICES[planId], to = addMonths(date, 1), lines = null } = {}) => ({
  number: `INV-${String(n).padStart(4, '0')}`, date, from: date, to, amount, status, kind, plan: planId,
  lines: lines ?? [{ kind: 'plan', plan: planId, amount }],
})
// SAMPLE invoice history, the one data story every Billing tab tells (owner, 2026-11-29; the app must supply the
// account's real invoices, newest first):
//   Jun 27 Visibility $2,000 (INV-0001, 0002) → Aug 27 Growth $3,500 (INV-0003 … 0006) → Nov 29 Authority, the prorated
//   charge $2,333.33 (INV-0007, the checkout's own figures) = $20,333.33 paid. Next charge Dec 27, $6,000.
// RENEWAL is this period's invoice (Nov 27, on Growth): paid, or failed when past due. PRORATION exists once the
// account is on Authority. The ended states add Dec 27 (INV-0008) on top, so every state's history agrees.
const HISTORY = [invoice(5, '2026-10-27'), invoice(4, '2026-09-27'), invoice(3, '2026-08-27'), invoice(2, '2026-07-27', 'visibility'), invoice(1, '2026-06-27', 'visibility')]
const RENEWAL = (status = 'Paid') => invoice(6, PERIOD_START, 'growth', { status })
const PRORATION = invoice(7, TODAY, 'authority', { kind: 'proration', amount: PREVIEW['growth>authority'].plan + PREVIEW['growth>authority'].credit, to: addMonths(PERIOD_START, 1),
  lines: [{ kind: 'plan', plan: 'authority', amount: PREVIEW['growth>authority'].plan }, { kind: 'credit', plan: 'growth', amount: PREVIEW['growth>authority'].credit }] })
PRORATION.amount = cents(PRORATION.amount)
const MANY = Array.from({ length: 16 }, (_, i) => invoice(16 - i, addMonths(PERIOD_START, -i)))

// SAMPLE usage over the last 6 months, one entry per month, oldest first (the Billing tab's sparklines and its
// "Your plan in use" chart). The app must supply each meter's count at the end of each month (prompts across all
// brands, competitors on the busiest brand, active logins) and the plan the account was on then (its limit is the
// chart's line). The current month's prompts are read live (promptUsage()), so the last point always matches the
// meter. Walbox round: Jun–Aug added (the client was on Visibility, 100 prompts, until Aug 27).
// Billing page rebuild: `brands` added (a SAMPLE, like BRAND_LIMIT below); the last month's plan is the account's
// plan today (Authority once it has upgraded).
const USAGE_HISTORY = [
  { month: '2026-06-01', plan: 'visibility', prompts: 64, competitors: 2, logins: 1, brands: 1 },
  { month: '2026-07-01', plan: 'visibility', prompts: 93, competitors: 3, logins: 2, brands: 1 },
  { month: '2026-08-01', plan: 'growth', prompts: 108, competitors: 3, logins: 2, brands: 1 },
  { month: '2026-09-01', plan: 'growth', prompts: 118, competitors: 3, logins: 2, brands: 2 },
  { month: '2026-10-01', plan: 'growth', prompts: 139, competitors: 3, logins: 2, brands: 2 },
  { month: '2026-11-01', plan: 'growth', prompts: 152, competitors: 4, logins: 2, brands: 2 },
]
// SAMPLE, INVENTED (Billing page rebuild, owner 2026-11-29: "meters for prompts, competitors, logins, brands and
// engines"): the plans catalogue has no brands limit, so these counts are made up for the design. The app must supply
// the plan's real brand limit (or the meter goes).
export const BRAND_LIMIT = { visibility: 1, growth: 2, authority: 3, starter: 1, plus: 1, pro: 2 }
// SAMPLE (Billing round 3): the 4 competitors tracked on the busiest brand (usage.competitors: the dashboard's 3 plus
// La Roche-Posay from the mock's answer brands). Drawn by the round-3 checkout plan step; remove once nothing imports
// it. The app must supply them.
export const TRACKED_COMPETITORS = [
  { name: 'CeraVe', domain: 'cerave.com' }, { name: 'The Ordinary', domain: 'theordinary.com' },
  { name: 'Paula’s Choice', domain: 'paulaschoice.com' }, { name: 'La Roche-Posay', domain: 'laroche-posay.us' },
]

// SAMPLE account activity, newest first (the Billing tab's timeline). The app must supply the account's billing events:
// kind 'payment' (amount, number, card) · 'failed' (a declined payment) · 'plan' (from → to: a subscribe, an upgrade
// or a downgrade) · 'scheduled' (a change booked for the next renewal) · 'card' (a card replaced: from → to) ·
// 'cancel' (cancelled, ends on a date) · 'ended' · 'resumed'. Only what happened: never a future event.
const VISA = { brand: 'Visa', last4: '4242' }
// SAMPLE, INVENTED (round 7, the "Payment processing (bank debit)" state): a bank account the upgrade was paid from,
// and the day the debit is expected to clear (3 working days after Nov 29). The app must supply the provider's own.
const BANK = { kind: 'bank', brand: 'Bank debit', last4: '6789' }
export const BANK_CLEARS = '2026-12-02'
const CLEARS = BANK_CLEARS
const PAST = [
  { date: '2026-10-27', kind: 'payment', amount: PRICES.growth, number: 'INV-0005', card: VISA },
  { date: '2026-10-03', kind: 'card', from: { brand: 'Mastercard', last4: '8210' }, to: VISA },
  { date: '2026-09-27', kind: 'payment', amount: PRICES.growth, number: 'INV-0004', card: { brand: 'Mastercard', last4: '8210' } },
  { date: '2026-08-27', kind: 'payment', amount: PRICES.growth, number: 'INV-0003', card: { brand: 'Mastercard', last4: '8210' } },
  { date: '2026-08-27', kind: 'plan', from: 'Visibility', to: 'Growth' },
  { date: '2026-07-27', kind: 'payment', amount: PRICES.visibility, number: 'INV-0002', card: { brand: 'Mastercard', last4: '8210' } },
  { date: '2026-06-27', kind: 'payment', amount: PRICES.visibility, number: 'INV-0001', card: { brand: 'Mastercard', last4: '8210' } },
  { date: '2026-06-27', kind: 'plan', from: null, to: 'Visibility' },
]
const PAID_NOW = { date: PERIOD_START, kind: 'payment', amount: PRICES.growth, number: 'INV-0006', card: VISA }
// the Nov 29 upgrade: the plan change and its prorated payment (only once the account is on Authority)
const UPGRADE = [
  { date: TODAY, kind: 'payment', amount: PRORATION.amount, number: PRORATION.number, card: VISA, note: 'Proration' },
  { date: TODAY, kind: 'plan', from: 'Growth', to: 'Authority' },
]

export function billingState() {
  const p = q()
  const live = p.get('billing') === 'live'
  const seller = p.get('seller') ?? 'ok' // ok | paused | test
  const admin = p.get('as') === 'admin' || p.get('as') === 'superadmin'
  const sub = p.get('sub') ?? (live ? 'active' : 'none')
  const who = p.has('userId') ? 'viewas' : p.get('who') === 'member' ? 'member' : 'owner'
  const plan = PLANS.find((x) => x.id === activePlan().id) ?? PLANS.find((x) => x.id === PLAN.id)
  const renews = addMonths(PERIOD_START, 1) // Dec 27
  const upgraded = plan.id === 'authority' // the Nov 29 upgrade happened: INV-0007 and its two events exist
  const days = Math.max(0, Math.min(14, Number(p.get('days') ?? 11)))
  const endedOn = '2027-01-10'
  const base = {
    live,
    // prices show to a client only where billing is live; in test mode only to the workspace's own admins
    pricesShown: live && seller !== 'paused' && (seller !== 'test' || admin),
    canPay: live && seller !== 'paused' && (seller !== 'test' || admin), // a test-mode workspace's admins try the whole flow
    seller, admin, who,
    canAct: true, // everyone signed in can buy, change, cancel or keep the plan (owner, 2026-12-02: anyone signed in can change the plan, except a read-only preview, which the mock doesn't model)
    status: sub, plan, price: priceOf(plan.id),
    // ?keptcard=1: "Keep my plan" was just pressed on the plan's card (the card says it will keep renewing)
    kept: p.get('keptcard') === '1',
    // ?handset=1|<date> (with ?sub=none): the plan was set by hand and ends on a date; &agency=0: a direct client
    handSet: sub === 'none' && p.get('handset') ? { planName: plan?.name ?? null, endsAt: p.get('handset') === '1' ? addDays(TODAY, 12) : p.get('handset'), byAgency: p.get('agency') !== '0' } : null,
    show: p.get('show'),
  }
  // usage the Billing tab's meters show beside the prompts (promptUsage()): competitors, logins and brands in use are
  // samples here; the app must supply them (the account's competitor count on its busiest brand, its active logins,
  // its brands)
  // ?invoices=none|many previews the list; with none there is no spend and no payment in the activity either
  const list = (own) => (p.get('invoices') === 'none' ? [] : p.get('invoices') === 'many' ? MANY : own)
  const acts = (own) => (p.get('invoices') === 'none' ? own.filter((a) => a.kind !== 'payment' && a.kind !== 'failed') : own)
  const paid = upgraded ? [PRORATION, RENEWAL(), ...HISTORY] : [RENEWAL(), ...HISTORY]
  const done = upgraded ? [...UPGRADE, PAID_NOW, ...PAST] : [PAID_NOW, ...PAST]
  // the next invoice (the Invoices tab's pinned row, the Overview's next charge): a month of the plan, on the renewal
  const upcoming = (pl) => ({ date: renews, from: renews, to: addMonths(renews, 1), amount: priceOf(pl.id), plan: pl.id, status: 'Upcoming', kind: 'renewal', lines: [{ kind: 'plan', plan: pl.id, amount: priceOf(pl.id) }] })
  const withSub = (extra) => ({ ...base, hasSub: true, renews, periodStart: PERIOD_START, upgradedOn: upgraded ? TODAY : null,
    usage: { competitors: 4, logins: 2, brands: 2 }, brandLimit: BRAND_LIMIT[plan.id] ?? null,
    usageHistory: USAGE_HISTORY.map((h, i) => (i === USAGE_HISTORY.length - 1 ? { ...h, plan: plan.id } : h)),
    // ?details=min (preview): the customer gave no company, address or tax ID: the receipt shows only what there is
    card: { brand: 'Visa', last4: '4242', exp: '2028-04' }, details: p.get('details') === 'min' ? { email: WORKSPACE.owner } : BILLING_DETAILS,
    invoices: list(paid), upcoming: upcoming(plan), activity: acts(done), ...extra })
  switch (sub) {
    case 'demo': return { ...base, hasSub: false, demoEnds: addDays(TODAY, 30), demoDays: 30 }
    case 'pending': return { ...base, hasSub: false, pending: { plan: PLANS.find((x) => x.id === 'authority'), heldUntil: addDays(TODAY, 1), heldTime: '2:14 PM' } }
    case 'active': return withSub({})
    case 'processing': {
      // Still on Growth: the Nov 29 upgrade to Authority (INV-0007) was paid from a bank account and hasn't cleared yet.
      // The owner's rule for a delayed payment (app repo, docs/billing/DECISIONS-USED.md, 2026-11-30): access changes only
      // when the payment succeeds; while it is processing the plan stays as it is, Billing shows the amount, the method
      // and the expected date, and another plan change is refused with the reason. The next charge is the new plan's
      // (it applies once the payment clears).
      const next = PLANS.find((x) => x.id === 'authority')
      const pending = { ...PRORATION, status: 'Processing', method: BANK, clears: CLEARS }
      // ?first=1: the same bank payment for a first plan (the Billing banner then says "Your plan starts once it clears.")
      return withSub({ status: 'active', processing: { number: pending.number, amount: pending.amount, method: BANK, started: TODAY, clears: CLEARS, plan: next, first: p.get('first') === '1' },
        upcoming: upcoming(next), invoices: list([pending, RENEWAL(), ...HISTORY]),
        activity: acts([{ date: TODAY, kind: 'processing', amount: pending.amount, number: pending.number, method: BANK, clears: CLEARS }, PAID_NOW, ...PAST]) })
    }
    case 'scheduled': {
      const to = PLANS.find((x) => x.id === p.get('to')) ?? PLANS.find((x) => x.id === 'visibility') // ?to=<plan id>: the booked plan (the checkout's downgrade sets it)
      return withSub({ status: 'active', scheduled: { plan: to, starts: renews }, upcoming: upcoming(to), activity: acts([{ date: TODAY, kind: 'scheduled', from: plan.name, to: to.name, starts: renews }, ...done]) })
    }
    case 'cancelling': return withSub({ paidThrough: renews, upcoming: null, activity: acts([{ date: TODAY, kind: 'cancel', ends: renews }, ...done]) })
    case 'pastdue': {
      // the Nov 27 renewal (on Growth) was declined; the account never upgraded (plan/plan.js keeps it on Growth)
      const due = RENEWAL('Failed')
      // retryOn: SAMPLE, INVENTED (round 7): the day the provider tries the card again (4 days after the decline)
      return withSub({ renews: null, upcoming: null, failedOn: PERIOD_START, retryOn: addDays(PERIOD_START, 4), graceEnd: addDays(TODAY, days), daysLeft: days, due, invoices: list([due, ...HISTORY]),
        activity: acts([{ date: PERIOD_START, kind: 'failed', amount: due.amount, number: due.number, card: VISA }, ...PAST]) })
    }
    case 'ended': {
      const why = p.get('ended') ?? 'nonpay'
      const last = invoice(8, '2026-12-27', plan.id, { status: why === 'nonpay' ? 'Void' : why === 'refund' ? 'Refunded' : 'Paid' })
      const lastAct = why === 'nonpay' ? [{ date: endedOn, kind: 'ended', plan: plan.name }, { date: '2026-12-27', kind: 'failed', amount: last.amount, number: last.number, card: VISA }]
        : why === 'refund' ? [{ date: endedOn, kind: 'ended', plan: plan.name }, { date: '2026-12-27', kind: 'payment', amount: last.amount, number: last.number, card: VISA, returned: true }]
          : [{ date: endedOn, kind: 'ended', plan: plan.name }, { date: '2027-01-03', kind: 'cancel', ends: endedOn }, { date: '2026-12-27', kind: 'payment', amount: last.amount, number: last.number, card: VISA }]
      return withSub({ renews: null, upcoming: null, card: null, endedOn, endedWhy: why, keptUntil: addDays(endedOn, 90), pastKept: p.get('kept') === 'past',
        invoices: list([last, ...paid]), activity: acts([...lastAct, ...done]) })
    }
    case 'demo-ended': return { ...base, hasSub: false, demoEndedOn: '2026-11-20', keptUntil: addDays('2026-11-20', 90) }
    default: return { ...base, status: 'none', hasSub: false }
  }
}
// the tab the Plans page opens on: Billing for past due and ended, or when the link asks; else Plans
// Round 7 (owner: "Tabs synced to the URL (?tab=usage)"): ?tab= also names a Billing sub-tab. plans → the Plans tab ·
// billing | overview → Billing's Overview · usage | invoices | payment → that Billing sub-tab. Older links keep working:
// ?tab=billing&view=usage|invoices|card.
export const BILLING_VIEWS = ['overview', 'usage', 'invoices', 'payment']
export const tabFor = (b) => {
  const asked = q().get('tab')
  if (!b.hasSub) return 'plans'
  if (asked === 'plans') return 'plans'
  if (asked === 'billing' || BILLING_VIEWS.includes(asked)) return 'billing'
  return b.status === 'pastdue' || b.status === 'ended' ? 'billing' : 'plans'
}
// the Billing sub-tab the address asks for
export const billingView = (search = null) => {
  const p = search == null ? q() : new URLSearchParams(search)
  const tab = p.get('tab')
  if (BILLING_VIEWS.includes(tab)) return tab
  const old = p.get('view')
  return old === 'card' ? 'payment' : BILLING_VIEWS.includes(old) ? old : 'overview'
}
// why a money action is off for this person, or null when they can act
// why a plan change is off for this viewer: never in the mock (owner, 2026-12-02: anyone signed in can change the plan, except a read-only preview, which the mock doesn't model)
export const whyOff = () => null

// review mode for the screenshots: ?notes=1 outlines every "pending decision" element (index.css, html[data-notes])
if (typeof document !== 'undefined' && q().has('notes')) document.documentElement.dataset.notes = ''

// past due (owner, 2026-12-01, ruling A): the plan stays fully active until the grace period ends: scans, Sync now and
// adding prompts, brands and competitors all keep working. Nothing is held; the banners and the email say so.
