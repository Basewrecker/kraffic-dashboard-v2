import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cumulative, monthDelta, percents, planSince, scaleTo, topicCounts, topicSplit } from './usage.js'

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
