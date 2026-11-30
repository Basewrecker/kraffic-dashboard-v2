import { test } from 'node:test'
import assert from 'node:assert/strict'
import { billingState, dueToday, invoicePreview } from './state.js'
import { paidTotal } from './usage.js'
import { promptUsage } from '../plan/plan.js'

// The Billing page's one data story (owner, 2026-11-29): Jun 27 Visibility $2,000 → Aug 27 Growth $3,500 → Nov 29
// Authority, prorated $2,333.33 (INV-0007, the checkout's own figures). Today is Nov 29, the period Nov 27 → Dec 27.
const at = (search) => { globalThis.window = { location: { search } }; return billingState() }

test('the live account: on Authority, seven paid invoices, $20,333.33, next charge Dec 27 $6,000', () => {
  const b = at('?billing=live&sub=active')
  assert.equal(b.plan.id, 'authority')
  assert.deepEqual(b.invoices.map((i) => [i.number, i.date, i.amount]), [
    ['INV-0007', '2026-11-29', 2333.33], ['INV-0006', '2026-11-27', 3500], ['INV-0005', '2026-10-27', 3500], ['INV-0004', '2026-09-27', 3500],
    ['INV-0003', '2026-08-27', 3500], ['INV-0002', '2026-07-27', 2000], ['INV-0001', '2026-06-27', 2000],
  ])
  assert.equal(paidTotal(b.invoices), 20333.33)
  assert.deepEqual([b.upcoming.date, b.upcoming.amount], ['2026-12-27', 6000])
  assert.deepEqual([b.periodStart, b.renews], ['2026-11-27', '2026-12-27'])
  assert.deepEqual([promptUsage().used, promptUsage().limit], [152, 300])
  assert.equal(b.usageHistory.at(-1).plan, 'authority')
  assert.ok(b.activity.some((a) => a.kind === 'plan' && a.to === 'Authority' && a.date === '2026-11-29'))
})
test('INV-0007 is the checkout receipt: $5,600 − $3,266.67 = $2,333.33', () => {
  const inv = at('?billing=live&sub=active').invoices[0]
  assert.equal(inv.kind, 'proration')
  assert.deepEqual(inv.lines.map((l) => [l.kind, l.plan, l.amount]), [['plan', 'authority', 5600], ['credit', 'growth', -3266.67]])
  const p = invoicePreview({ fromId: 'growth', toId: 'authority', kind: 'upgrade', today: '2026-11-29', renews: '2026-12-27' })
  assert.deepEqual([p.start, p.end, p.total], [inv.from, inv.to, inv.amount])
  assert.equal(dueToday('growth', 'authority'), inv.amount)
})
test('?now=growth: the account before the upgrade (the checkout demo starts here)', () => {
  const b = at('?billing=live&sub=active&now=growth')
  assert.equal(b.plan.id, 'growth')
  assert.equal(b.invoices[0].number, 'INV-0006')
  assert.equal(b.upcoming.amount, 3500)
  assert.ok(!b.activity.some((a) => a.to === 'Authority'))
})
test('past due: the Nov 27 renewal failed on Growth; nothing upcoming', () => {
  const b = at('?billing=live&sub=pastdue')
  assert.equal(b.plan.id, 'growth')
  assert.deepEqual([b.due.number, b.due.status, b.due.amount, b.failedOn], ['INV-0006', 'Failed', 3500, '2026-11-27'])
  assert.equal(b.upcoming, null)
})
test('scheduled, cancelling and ended keep the story', () => {
  assert.equal(at('?billing=live&sub=scheduled').upcoming.amount, 2000) // Visibility from Dec 27
  assert.equal(at('?billing=live&sub=cancelling').upcoming, null)
  const e = at('?billing=live&sub=ended&ended=cancel')
  assert.deepEqual([e.invoices[0].number, e.invoices[0].amount, e.invoices[1].number], ['INV-0008', 6000, 'INV-0007'])
})
test('round 7: payment processing (bank debit), the failed retry date, the near-limit count, the sub-tab addresses', async () => {
  const p = at('?billing=live&sub=processing')
  assert.equal(p.plan.id, 'growth') // the plan changes only once the bank payment clears
  assert.deepEqual([p.processing.plan.id, p.upcoming.amount, promptUsage().limit], ['authority', 6000, 200])
  assert.ok(!p.activity.some((a) => a.kind === 'plan' && a.to === 'Authority'))
  assert.deepEqual([p.status, p.invoices[0].number, p.invoices[0].status, p.processing.clears], ['active', 'INV-0007', 'Processing', '2026-12-02'])
  assert.equal(paidTotal(p.invoices), 18000) // the proration isn't collected yet
  assert.ok(p.activity.some((a) => a.kind === 'processing' && a.number === 'INV-0007'))
  assert.equal(at('?billing=live&sub=pastdue').retryOn, '2026-12-01')
  at('?billing=live&sub=active&usage=282')
  assert.deepEqual([promptUsage().used, promptUsage().limit, promptUsage().left], [282, 300, 18])
  const { billingView, tabFor } = await import('./state.js')
  const b = at('?billing=live&sub=active&tab=usage')
  assert.equal(tabFor(b), 'billing')
  assert.equal(billingView('?tab=usage'), 'usage')
  assert.equal(billingView('?tab=payment'), 'payment')
  assert.equal(billingView('?tab=billing&view=card'), 'payment') // the older address
  assert.equal(billingView('?tab=billing'), 'overview')
  globalThis.window = { location: { search: '?billing=live&sub=active&tab=plans' } }
  assert.equal(tabFor(billingState()), 'plans')
})
