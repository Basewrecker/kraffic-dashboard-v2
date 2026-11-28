import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANS } from '../plan/catalog.js'
import { deltaLabel, planChange } from './change.js'

const P = Object.fromEntries(PLANS.map((p) => [p.id, p]))
const when = { today: '2026-11-27', renews: '2026-12-27', used: 152 }

test('an active subscriber upgrading: charged in full today, starts today, the gains', () => {
  const c = planChange(P.authority, P.growth, { price: 6000, currentPrice: 3500, hasSub: true, ...when })
  assert.equal(c.kind, 'upgrade')
  assert.deepEqual(c.deltas, { prompts: 100, competitors: 5, logins: 2, engines: 2, price: 2500 })
  assert.deepEqual(c.added.map((e) => e.label), ['Grok', 'Perplexity'])
  assert.equal(c.dueToday, 6000)
  assert.equal(c.startsOn, '2026-11-27')
  assert.equal(c.room, 148)
  assert.equal(c.deferred, false)
})
test('an active subscriber downgrading: nothing today, starts at the renewal, over the new limit', () => {
  const c = planChange(P.visibility, P.growth, { price: 2000, currentPrice: 3500, hasSub: true, ...when })
  assert.equal(c.kind, 'downgrade')
  assert.equal(c.deltas.price, -1500)
  assert.deepEqual(c.removed.map((e) => e.label), ['Claude'])
  assert.equal(c.dueToday, 0)
  assert.equal(c.startsOn, '2026-12-27')
  assert.equal(c.over, 52)
  assert.equal(c.room, 0)
})
test('a demo subscribing: the full price today, compared with the demo plan', () => {
  const c = planChange(P.growth, P.visibility, { price: 3500, currentPrice: 2000, hasSub: false, ...when })
  assert.equal(c.kind, 'upgrade')
  assert.equal(c.dueToday, 3500)
  assert.equal(c.deferred, false)
})
test('no plan to compare with: no deltas', () => {
  const c = planChange(P.growth, null, { price: 3500, ...when })
  assert.equal(c.kind, 'new')
  assert.equal(c.deltas.prompts, null)
  assert.deepEqual(c.added, [])
})
test('deltaLabel: sign, count and a singular word for one', () => {
  assert.deepEqual(deltaLabel(100, 'prompt'), { sign: '+', n: 100, word: 'prompts' })
  assert.deepEqual(deltaLabel(-1, 'login'), { sign: '−', n: 1, word: 'login' })
  assert.equal(deltaLabel(0, 'login'), null)
})
