import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANS } from '../plan/catalog.js'
import { planChange, prorate, endingLabel, handSetParts, partsText, wasEndingParts } from './change.js'

const P = Object.fromEntries(PLANS.map((p) => [p.id, p]))
const when = { today: '2026-11-27', renews: '2026-12-27', used: 152 }

test('an active subscriber upgrading: prorated today (the sample figure wins), starts today, the gains', () => {
  const c = planChange(P.authority, P.growth, { price: 6000, currentPrice: 3500, hasSub: true, prorated: 2333.33, ...when })
  assert.equal(c.kind, 'upgrade')
  assert.deepEqual(c.deltas, { prompts: 100, competitors: 5, logins: 2, engines: 2, price: 2500 })
  assert.deepEqual(c.added.map((e) => e.label), ['Grok', 'Perplexity'])
  assert.equal(c.prorated, true)
  assert.equal(c.dueToday, 2333.33)
  assert.equal(c.startsOn, '2026-11-27')
  assert.equal(c.room, 148)
  assert.equal(c.deferred, false)
})
test('an upgrade with no figure given: the monthly difference × days left ÷ days in the period', () => {
  const c = planChange(P.authority, P.growth, { price: 6000, currentPrice: 3500, hasSub: true, ...when, today: '2026-12-12' })
  assert.equal(c.dueToday, 1250) // 15 of 30 days left
  assert.equal(prorate(2500, '2026-11-27', '2026-12-27'), 2500) // the whole period left
  assert.equal(prorate(1500, '2026-12-26', '2026-12-27'), 50) // one day left
  assert.equal(prorate(-100, '2026-12-12', '2026-12-27'), 0) // never negative
})
test('an active subscriber downgrading: nothing today, starts at the renewal, over the new limit', () => {
  const c = planChange(P.visibility, P.growth, { price: 2000, currentPrice: 3500, hasSub: true, ...when })
  assert.equal(c.kind, 'downgrade')
  assert.equal(c.deltas.price, -1500)
  assert.deepEqual(c.removed.map((e) => e.label), ['Claude'])
  assert.equal(c.prorated, false)
  assert.equal(c.dueToday, 0)
  assert.equal(c.startsOn, '2026-12-27')
  assert.equal(c.over, 52)
  assert.equal(c.room, 0)
})
test('a demo subscribing: the full price today (nothing to prorate), compared with the demo plan', () => {
  const c = planChange(P.growth, P.visibility, { price: 3500, currentPrice: 2000, hasSub: false, ...when })
  assert.equal(c.kind, 'upgrade')
  assert.equal(c.prorated, false)
  assert.equal(c.dueToday, 3500)
  assert.equal(c.deferred, false)
})
test('no plan to compare with: no deltas', () => {
  const c = planChange(P.growth, null, { price: 3500, ...when })
  assert.equal(c.kind, 'new')
  assert.equal(c.deltas.prompts, null)
  assert.deepEqual(c.added, [])
})

test('while the plan is set to end: the other cards say what will happen', () => {
  assert.equal(endingLabel(399, 199, 'Dec 27'), 'Upgrade now')
  assert.equal(endingLabel(99, 199, 'Dec 27'), 'Switch on Dec 27')
  assert.equal(endingLabel(199, 199, 'Dec 27'), 'Switch on Dec 27')
  assert.equal(endingLabel(null, 199, 'Dec 27'), 'Switch on Dec 27')
})
test('the confirmation and the upgrade checkout say the plan was set to end', () => {
  assert.equal(partsText(wasEndingParts({ current: 'Growth', endsLabel: 'Dec 27', picked: 'Starter' })), 'Your Growth plan was set to end on Dec 27. You’ll switch to Starter on Dec 27 instead.')
  assert.equal(partsText(wasEndingParts({ current: 'Growth', endsLabel: 'Dec 27', picked: 'Authority', upgrade: true })), 'Your Growth plan was set to end on Dec 27. Once this upgrade is paid it keeps renewing instead.')
  assert.equal(partsText(wasEndingParts({ endsLabel: 'Dec 27', upgrade: true })), 'Your current plan was set to end on Dec 27. Once this upgrade is paid it keeps renewing instead.')
})
test('a plan set by hand with an end date: one line under the Plans title', () => {
  assert.equal(partsText(handSetParts({ planName: 'Growth', endsLabel: 'Dec 15', byAgency: true })), 'Your Growth access (set by your agency) ends Dec 15. Choose a plan to keep going after that.')
  assert.equal(partsText(handSetParts({ planName: 'Growth', endsLabel: 'Dec 15' })), 'Your Growth access ends Dec 15. Choose a plan to keep going after that.')
  assert.equal(partsText(handSetParts({ endsLabel: 'Dec 15', byAgency: true })), 'Your access (set by your agency) ends Dec 15. Choose a plan to keep going after that.')
})
