import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NOTICE_ORDER, noticeOf } from './notice.js'

// The Billing banner: one at a time, by priority (owner, 2026-12-01, final list)
const active = { status: 'active', renews: '2026-12-27' }
const all = { cardExpiry: 'expiring', used: 282, limit: 300 }

test('the banner order is the owner’s', () => {
  assert.deepEqual(NOTICE_ORDER, ['ended', 'failed', 'processing', 'cancelled', 'scheduled', 'expiring', 'near'])
})
test('a healthy account has no banner', () => {
  assert.equal(noticeOf({ b: active, cardExpiry: 'ok', used: 152, limit: 300 }), null)
})
test('each state names its banner', () => {
  assert.equal(noticeOf({ b: { status: 'ended', endedWhy: 'nonpay' } }), 'ended')
  assert.equal(noticeOf({ b: { status: 'pastdue' } }), 'failed')
  assert.equal(noticeOf({ b: { ...active, processing: { amount: 2333.33 } } }), 'processing')
  assert.equal(noticeOf({ b: { status: 'cancelling' } }), 'cancelled')
  assert.equal(noticeOf({ b: { ...active, scheduled: { plan: { id: 'growth' } } } }), 'scheduled')
  assert.equal(noticeOf({ b: active, cardExpiry: 'expiring' }), 'expiring')
  assert.equal(noticeOf({ b: active, used: 282, limit: 300 }), 'near')
})
test('when several apply, only the highest shows', () => {
  assert.equal(noticeOf({ b: { status: 'pastdue', processing: {}, scheduled: {} }, ...all }), 'failed')
  assert.equal(noticeOf({ b: { ...active, processing: {}, scheduled: {} }, ...all }), 'processing')
  assert.equal(noticeOf({ b: { status: 'cancelling', scheduled: {} }, ...all }), 'cancelled')
  assert.equal(noticeOf({ b: { ...active, scheduled: {} }, ...all }), 'scheduled')
  assert.equal(noticeOf({ b: active, ...all }), 'expiring')
})
test('the near-limit banner starts at 90% (the meter turns amber at 75%)', () => {
  assert.equal(noticeOf({ b: active, used: 225, limit: 300 }), null)
  assert.equal(noticeOf({ b: active, used: 269, limit: 300 }), null)
  assert.equal(noticeOf({ b: active, used: 270, limit: 300 }), 'near')
})
test('a plan that ended for another reason has no banner', () => {
  assert.equal(noticeOf({ b: { status: 'ended', endedWhy: 'cancel' }, ...all }), null)
})
test('card expiring needs a next charge to name', () => {
  assert.equal(noticeOf({ b: { status: 'active', renews: null }, cardExpiry: 'expiring' }), null)
})
