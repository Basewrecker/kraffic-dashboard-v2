import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HISTORY, SELLERS, SUBS } from './consoleData.js'
import { byPlan, bySeller, compactMoney, kpis, lastMonths, movement, series, shares, signed, sum, thisMonth } from './consoleMetrics.js'

const s = series(HISTORY, SUBS)

test('this month is counted from the subscriptions', () => {
  const now = thisMonth(SUBS)
  assert.equal(now.month, '2026-11')
  assert.equal(sum(Object.values(now.plans)), 21)
  assert.equal(now.mrr, 80000)
  assert.equal(now.churned, 1)
  assert.equal(now.fresh, 3)
})

test('the samples reconcile: last month − ended + new = this month', () => {
  const [prev, now] = s.slice(-2)
  assert.equal(prev.paying - now.churned + now.fresh, now.paying)
})

test('a year of history, the strip and the movement', () => {
  assert.equal(s.length, 12)
  assert.equal(lastMonths(s, 6).length, 6)
  const k = kpis(s)
  assert.equal(k.paying, 21)
  assert.equal(k.payingDelta, 2)
  assert.ok(k.churnDeltaPts < 0, 'churn went down this month')
  const m = movement(s)
  assert.equal(m.start + m.fresh + m.expansion - m.churned, m.end)
  assert.ok(m.expansion >= 0)
})

test('plan shares add up to 100', () => {
  const rows = byPlan(SUBS)
  assert.equal(sum(rows, (r) => r.pct), 100)
  assert.equal(sum(rows, (r) => r.mrrPct), 100)
  assert.equal(sum(rows, (r) => r.count), 21)
  assert.deepEqual(shares([1, 1, 1]), [34, 33, 33])
  assert.deepEqual(shares([0, 0]), [0, 0])
})

test('per seller counts come from the subscriptions', () => {
  const rows = bySeller(SUBS, SELLERS)
  assert.equal(sum(rows, (r) => r.mrr), 80000)
  assert.equal(rows.find((r) => r.id === 'meridian').overdue, 1)
  assert.equal(rows.find((r) => r.id === 'koto').active, 0)
})

test('formats', () => {
  assert.equal(signed(8.6956), '+8.7')
  assert.equal(signed(-0.3, 1, ' pts'), '−0.3 pts')
  assert.equal(signed(2, 0), '+2')
  assert.equal(compactMoney(80000), '$80k')
  assert.equal(compactMoney(80500), '$80.5k')
  assert.equal(compactMoney(950), '$950')
})
