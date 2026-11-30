import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cumulative, invoicesByMonth, limitTone, meterOf, monthDelta, paidTotal, percents, planSince, scaleTo, topicCounts, topicMonths, topicSplit } from './usage.js'

test('percents add up to 100', () => {
  assert.deepEqual(percents([36, 28, 20, 20, 48]), [24, 18, 13, 13, 32])
  assert.equal(percents([1, 1, 1]).reduce((s, n) => s + n, 0), 100)
  assert.deepEqual(percents([0, 0]), [0, 0])
})

test('scaleTo keeps the total', () => {
  const s = scaleTo([36, 28, 20, 20, 48], 170)
  assert.equal(s.reduce((a, n) => a + n, 0), 170)
  assert.deepEqual(scaleTo([3, 2], 5), [3, 2])
})

test('topicSplit: the top topics, the rest as Other', () => {
  const cats = [...Array(36).fill('Moisturizers'), ...Array(28).fill('Serums'), ...Array(20).fill('Sunscreen'), ...Array(20).fill('Pigmentation'),
    ...Array(19).fill('Acne'), ...Array(17).fill('Cleansers'), ...Array(11).fill('Eye & lip'), 'Body care']
  const s = topicSplit(cats)
  assert.deepEqual(s.map((t) => t.label), ['Moisturizers', 'Serums', 'Pigmentation', 'Sunscreen', 'Other'])
  assert.deepEqual(s.map((t) => t.count), [36, 28, 20, 20, 48])
  assert.deepEqual(s.at(-1).topics, ['Acne', 'Cleansers', 'Eye & lip', 'Body care'])
  assert.equal(s.reduce((a, t) => a + t.pct, 0), 100)
  // a preview total: still adds up
  assert.equal(topicSplit(cats, { total: 192 }).reduce((a, t) => a + t.count, 0), 192)
  // one topic left over keeps its own name
  assert.deepEqual(topicSplit(['a', 'a', 'b', 'c'], { top: 2 }).map((t) => t.label), ['a', 'b', 'c'])
  assert.equal(topicCounts(cats).length, 8)
})

test('monthDelta, planSince, cumulative', () => {
  const h = [{ prompts: 118 }, { prompts: 139 }, { prompts: 152 }]
  assert.equal(monthDelta(h, 'prompts', 152), 13)
  assert.equal(monthDelta([{ prompts: 1 }], 'prompts', 5), 0)
  const act = [{ kind: 'payment' }, { kind: 'plan', from: 'Visibility', to: 'Growth', date: '2026-08-27' }, { kind: 'plan', from: null, to: 'Visibility', date: '2026-06-27' }]
  assert.equal(planSince(act, 'Growth'), '2026-08-27')
  assert.equal(planSince(act, 'Authority'), null)
  assert.deepEqual(cumulative([2000, 2000, 3500]), [2000, 4000, 7500])
})

test('limitTone: neutral (ok) under 75%, amber from 75% to under 90%, red from 90%', () => {
  assert.equal(limitTone(152, 300), 'ok')
  assert.equal(limitTone(149, 200), 'ok') // 74.5%
  assert.equal(limitTone(150, 200), 'warn') // exactly 75%
  assert.equal(limitTone(4, 5), 'warn') // 80%
  assert.equal(limitTone(179, 200), 'warn') // 89.5%
  assert.equal(limitTone(9, 10), 'full') // exactly 90%
  assert.equal(limitTone(93, 100), 'full') // Jul on Visibility
  assert.equal(limitTone(282, 300), 'full') // the near-limit state: 94%
  assert.equal(limitTone(139, 200), 'ok') // Oct on Growth: 69.5%
  assert.equal(limitTone(300, 300), 'full')
  assert.equal(limitTone(320, 300), 'full')
  assert.equal(limitTone(0, 300), 'ok')
  assert.equal(limitTone(5, 0), 'ok')
  assert.equal(limitTone(5, null), 'ok')
})
test('meterOf: never more in use than the limit', () => {
  assert.deepEqual(meterOf(152, 300), { used: 152, limit: 300, left: 148, pct: 152 / 300, tone: 'ok' })
  assert.deepEqual(meterOf(221, 200), { used: 200, limit: 200, left: 0, pct: 1, tone: 'full' })
})
test('topicMonths: every month adds up to its total', () => {
  const m = topicMonths([36, 28, 20], [64, 93, 152])
  assert.equal(m.length, 3)
  for (const [i, total] of [64, 93, 152].entries()) assert.equal(m.reduce((s, t) => s + t[i], 0), total)
})
test('invoicesByMonth and paidTotal: the Nov 29 proration sits with the Nov 27 renewal; totals keep their cents', () => {
  const inv = [{ date: '2026-11-29', amount: 2333.33, status: 'Paid' }, { date: '2026-11-27', amount: 3500, status: 'Paid' }, { date: '2026-10-27', amount: 3500, status: 'Failed' }]
  assert.deepEqual(invoicesByMonth(inv)['2026-11'].map((i) => i.amount), [3500, 2333.33])
  assert.equal(paidTotal(inv), 5833.33)
})
