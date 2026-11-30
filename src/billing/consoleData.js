// Sample data for billing's two console pages (screens 7 and 8). Samples only: no real workspace, client or price.
export const SELLER = { name: 'Acme Agency', host: 'app.acme.com', legalName: 'Acme Agency LLC', connectedBy: 'dana@acme.com', connectedOn: '2026-11-27', liveSince: '2026-11-27', subscribers: 14 }
// one row per package: the limits are the product's (fixed), the price is the workspace's; floor: superadmin view only
export const PRICE_ROWS = [
  { id: 'visibility', name: 'Visibility', prompts: 100, competitors: 3, logins: 2, price: 2000, shown: true, subscribers: 2, floor: 1500 },
  { id: 'growth', name: 'Growth', prompts: 200, competitors: 5, logins: 3, price: 3500, shown: true, subscribers: 12, floor: 2500 },
  { id: 'authority', name: 'Authority', prompts: 300, competitors: 10, logins: 5, price: 6000, shown: true, subscribers: 0, floor: 4500 },
  { id: 'enterprise', name: 'Enterprise', prompts: 500, competitors: null, logins: null, price: null, shown: false, subscribers: 0, floor: null },
]
export const PAYMENTS = [
  ['2026-11-27', 'Acme Skincare', 'Growth', 3500, 'Paid'], ['2026-11-27', 'Northwind Dental', 'Growth', 3500, 'Paid'], ['2026-11-26', 'Lumen Skin', 'Visibility', 2000, 'Paid'],
  ['2026-11-25', 'Harbor Mortgage', 'Growth', 3500, 'Failed'], ['2026-11-24', 'Pine & Oak Homes', 'Growth', 3500, 'Paid'], ['2026-11-22', 'Skylux Travel', 'Visibility', 2000, 'Paid'],
  ['2026-11-21', 'Eco Pet Kind', 'Growth', 3500, 'Refunded'], ['2026-11-20', 'ASAP Tickets', 'Growth', 3500, 'Paid'], ['2026-11-18', 'Blue Kettle Tea', 'Growth', 3500, 'Paid'], ['2026-11-17', 'Verde Juice', 'Growth', 3500, 'Paid'],
].map(([date, client, plan, amount, result]) => ({ date, client, plan, amount, result }))

// ---- screen 8
// SAMPLES (screen 8, Walbox round): the go-live dates moved earlier so a year of history exists (Auden AI, the house
// workspace, took the first payments in Dec 2025). Live subscription and overdue counts per seller are not stored:
// they're counted from SUBS (billing/consoleMetrics.js), so the tables can't disagree.
export const SELLERS = [
  { id: 'meridian', name: 'Meridian Growth', host: 'app.meridiangrowth.com', connection: 'Disconnected', mode: 'Live', live: '2026-04-02', problem: 'We can no longer reach the Stripe account.' },
  { id: 'acme', name: 'Acme Agency', host: 'app.acme.com', connection: 'Connected', mode: 'Live', live: '2026-11-27', problem: null },
  { id: 'house', name: 'Auden AI', host: 'app.auden.ai', connection: 'Connected', mode: 'Live', live: '2025-12-01', problem: null },
  { id: 'brightside', name: 'Brightside Digital', host: 'geo.brightside.co', connection: 'Restricted', mode: 'Live', live: '2026-06-20', problem: 'Stripe needs a document to verify the business.' },
  { id: 'fernhill', name: 'Fernhill Media', host: 'app.fernhill.media', connection: 'Not verified', mode: 'Test mode', live: null, problem: 'Stripe still needs details.' },
  { id: 'koto', name: 'Koto Studio', host: 'ai.koto.studio', connection: 'Not connected', mode: 'Off', live: null, problem: null },
]
// one row per client subscription. domain: the client's site (its logo); started: the first paid day (or the demo's)
const S = (client, email, seller, plan, price, state, date, flags = [], started = null) => ({ id: email, client, email, domain: email.split('@')[1], seller, plan, price, state, date, flags, started })
export const SUBS = [
  S('Acme Skincare', 'owner@acmeskincare.com', 'Acme Agency', 'Growth', 3500, 'Active', '2026-12-27', [], '2026-11-27'),
  S('Northwind Dental', 'ops@northwinddental.com', 'Acme Agency', 'Growth', 3500, 'Active', '2026-12-27', ['Scheduled: Visibility'], '2026-11-27'),
  S('Harbor Mortgage', 'lee@harbormortgage.com', 'Acme Agency', 'Growth', 3500, 'Overdue', '2026-12-09', [], '2026-10-25'),
  S('Lumen Skin', 'hi@lumenskin.co', 'Auden AI', 'Visibility', 2000, 'Cancelling', '2026-12-26', [], '2026-02-26'),
  S('Pine & Oak Homes', 'sam@pineandoak.com', 'Meridian Growth', 'Growth', 3200, 'Active', '2026-12-02', ['Renewal owed'], '2026-05-02'),
  S('Skylux Travel', 'ana@skyluxtravel.com', 'Auden AI', 'Authority', 6000, 'Active', '2026-12-22', ['Override'], '2026-01-22'),
  S('Blue Kettle Tea', 'team@bluekettle.com', 'Brightside Digital', 'Growth', 3400, 'Pending', '2026-11-28', [], '2026-11-27'),
  S('Verde Juice', 'maria@verdejuice.com', 'Auden AI', '—', null, 'Demo', '2026-12-18', [], '2026-11-18'),
  S('Eco Pet Kind', 'jo@ecopetkind.com', 'Meridian Growth', 'Growth', 3200, 'Ended', '2026-11-21', [], '2026-04-21'),
  S('ASAP Tickets', 'billing@asaptickets.com', 'Auden AI', 'Authority', null, 'Set by hand', '2027-01-31', [], '2026-08-01'),
  // SAMPLES added for the Walbox round (24 in all): more accounts so the plan mix, the table and the charts have weight
  S('Northfield', 'hello@northfield.example', 'Auden AI', 'Growth', 3500, 'Active', '2026-12-04', [], '2025-12-04'),
  S('Halcyon Dental', 'front@halcyondental.com', 'Meridian Growth', 'Growth', 3200, 'Active', '2026-12-11', [], '2026-07-11'),
  S('Copper Lane Coffee', 'beans@copperlane.coffee', 'Acme Agency', 'Visibility', 2000, 'Active', '2026-12-27', [], '2026-11-27'),
  S('Tidewater Realty', 'ops@tidewaterrealty.com', 'Brightside Digital', 'Authority', 5800, 'Active', '2026-12-15', [], '2026-06-15'),
  S('Oakline Furniture', 'web@oakline.co', 'Auden AI', 'Growth', 3500, 'Active', '2026-12-08', [], '2026-03-08'),
  S('Brisk Bikes', 'shop@briskbikes.com', 'Auden AI', 'Visibility', 2000, 'Active', '2026-12-19', [], '2025-12-19'),
  S('Marlowe Law', 'office@marlowelaw.com', 'Auden AI', 'Authority', 6000, 'Active', '2026-12-05', [], '2026-05-05'),
  S('Fieldnote Studio', 'hi@fieldnote.studio', 'Auden AI', 'Growth', 3500, 'Overdue', '2026-12-04', [], '2026-01-20'),
  S('Nimbus Health', 'it@nimbushealth.io', 'Auden AI', 'Enterprise', 9500, 'Active', '2026-12-01', [], '2026-06-01'),
  S('Saltwater Swim', 'coach@saltwaterswim.com', 'Meridian Growth', 'Growth', 3200, 'Active', '2026-12-03', [], '2026-07-03'),
  S('Kindred Pet Vets', 'care@kindredvets.com', 'Meridian Growth', 'Visibility', 1800, 'Overdue', '2026-11-30', [], '2026-08-16'),
  S('Granite Peak Roofing', 'jobs@granitepeak.com', 'Meridian Growth', 'Growth', 3200, 'Active', '2026-12-14', [], '2026-09-14'),
  S('Lantern Books', 'shop@lanternbooks.com', 'Brightside Digital', 'Growth', 3400, 'Active', '2026-12-11', [], '2026-07-11'),
  S('Juniper Yoga', 'om@juniperyoga.com', 'Brightside Digital', 'Visibility', 1900, 'Active', '2026-12-24', [], '2026-10-24'),
  S('Atlas Movers', 'moves@atlasmovers.com', 'Brightside Digital', 'Authority', 5800, 'Cancelling', '2026-12-09', [], '2026-08-09'),
  S('Orchard Kids', 'play@orchardkids.com', 'Auden AI', 'Growth', 3500, 'Ended', '2026-10-12', [], '2026-02-12'),
]
// SAMPLES: the eleven months before this one, per plan (paying accounts at month end), with the MRR and the accounts that
// ended in the month. This month (Nov 2026) is not stored: consoleMetrics.js counts it from SUBS.
const H = (month, visibility, growth, authority, enterprise, mrr, churned) => ({ month, plans: { Visibility: visibility, Growth: growth, Authority: authority, Enterprise: enterprise }, mrr, churned })
export const HISTORY = [
  H('2025-12', 1, 4, 0, 0, 15400, 0), H('2026-01', 1, 5, 1, 0, 24900, 0), H('2026-02', 2, 6, 1, 0, 30400, 0),
  H('2026-03', 2, 7, 1, 0, 33900, 0), H('2026-04', 2, 8, 1, 0, 37100, 0), H('2026-05', 2, 8, 2, 0, 42800, 1),
  H('2026-06', 2, 8, 3, 1, 58100, 0), H('2026-07', 2, 10, 3, 1, 64400, 1), H('2026-08', 3, 10, 4, 1, 72000, 0),
  H('2026-09', 3, 10, 4, 1, 71700, 1), H('2026-10', 4, 10, 4, 1, 73600, 1),
]
// SAMPLES: payments that failed in the last 30 days; retries run on day 3, 5 and 7 (Stripe's smart retries), then the
// 14-day grace runs out. Read-only here: nobody retries by hand from this page.
const F = (sub, failedOn, amount, reason, attempts, nextRetry, outcome) => ({ sub, failedOn, amount, reason, attempts, of: 4, nextRetry, outcome })
export const FAILED_PAYMENTS = [
  F('lee@harbormortgage.com', '2026-11-25', 3500, 'Card declined: not enough funds', 1, '2026-11-28', 'Retrying'),
  F('hi@fieldnote.studio', '2026-11-20', 3500, 'Card expired', 3, '2026-11-27', 'Retrying'),
  F('care@kindredvets.com', '2026-11-16', 1800, 'The bank asked the client to confirm the payment', 4, null, 'Retries used up'),
  F('shop@lanternbooks.com', '2026-11-11', 3400, 'Card declined: not enough funds', 2, null, 'Paid on retry, Nov 14'),
  F('coach@saltwaterswim.com', '2026-11-03', 3200, 'Card declined', 1, null, 'Paid on retry, Nov 5'),
]
export const JOBS = [
  ['Webhook catch-up', 'every 5 min', '3 min ago', '3 min ago', 'OK', null], ['Pending expiry', 'every 5 min', '3 min ago', '3 min ago', 'OK', null],
  ['Grace and ended', 'hourly', '41 min ago', '41 min ago', 'OK', null], ['Reminders', 'daily', '6 h ago', '6 h ago', 'OK', null],
  ['Email outbox', 'every 5 min', 'now', '8 min ago', 'Running', null], ['Seller account health', 'daily', '2 days ago', '2 days ago', 'Late', 'Did not run when due'],
  ['Reconcile', 'daily', '5 h ago', '5 h ago', 'OK', null], ['Drift check', 'daily', '5 h ago', '1 day ago', 'Failed', 'Timed out after 120 s'],
].map(([name, every, ran, ok, state, error]) => ({ name, every, ran, ok, state, error }))
export const FAILED_EVENTS = [
  { type: 'invoice.paid', seller: 'Acme Agency', object: 'in_1Q…f3', received: 'Nov 27 14:02', attempts: 3, error: 'timeout' },
  { type: 'customer.subscription.updated', seller: 'Meridian Growth', object: 'sub_1P…9a', received: 'Nov 27 09:40', attempts: 5, error: 'account disconnected' },
]
export const RECONCILE = [{ what: 'Pine & Oak Homes', ours: 'Active, renews Dec 2', theirs: 'Past due since Nov 25' }, { what: 'Eco Pet Kind', ours: 'Ended Nov 21', theirs: 'Refund Nov 21, subscription cancelled' }]
export const MANUAL_QUEUE = [{ what: 'Eco Pet Kind', note: 'A payment of $3,200 arrived on Nov 23, after the plan ended.' }]
export const WOULD_BLOCK = [
  { account: 'Verde Juice', seller: 'Auden AI', what: 'Sync now', why: 'Access date passed on Nov 12', times: 4, seen: 'Nov 27 09:14' },
  { account: 'Blue Kettle Tea', seller: 'Brightside Digital', what: 'Sign-in', why: 'No access date', times: 11, seen: 'Nov 27 08:02' },
  { account: 'Harbor Mortgage', seller: 'Acme Agency', what: 'Add prompt', why: 'Team member with an old date', times: 2, seen: 'Nov 26 17:45' },
  { account: 'Koto Studio (demo)', seller: 'Koto Studio', what: 'Sync now', why: 'Access date passed on Nov 20', times: 1, seen: 'Nov 25 11:30' },
]
// SAMPLES: each seller's monthly price per plan (null: not offered; Enterprise is priced per client). The floor is the
// platform's minimum (PRICE_ROWS) and shows on screen 8 only.
export const PLAN_PRICES = {
  house: { Visibility: 2000, Growth: 3500, Authority: 6000, Enterprise: 9500 },
  acme: { Visibility: 2000, Growth: 3500, Authority: 6000, Enterprise: null },
  meridian: { Visibility: 1800, Growth: 3200, Authority: 5600, Enterprise: null },
  brightside: { Visibility: 1900, Growth: 3400, Authority: 5800, Enterprise: null },
  fernhill: { Visibility: 2200, Growth: 3600, Authority: 6200, Enterprise: null },
  koto: { Visibility: null, Growth: null, Authority: null, Enterprise: null },
}
export const PLAN_FLOORS = { Visibility: 1500, Growth: 2500, Authority: 4500, Enterprise: null }
