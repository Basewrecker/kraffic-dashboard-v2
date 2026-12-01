import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localDay, pastDueVisible } from './pastDueBanner.js'

test('the past-due banner shows to the owner and an admin viewing the account, not to a team member', () => {
  assert.equal(pastDueVisible({ who: 'owner', today: '2026-12-01' }), true)
  assert.equal(pastDueVisible({ who: 'viewas', today: '2026-12-01' }), true)
  assert.equal(pastDueVisible({ who: 'member', today: '2026-12-01' }), false)
})
test('closed, it stays hidden for the rest of that day and comes back the next', () => {
  assert.equal(pastDueVisible({ who: 'owner', dismissedOn: '2026-12-01', today: '2026-12-01' }), false)
  assert.equal(pastDueVisible({ who: 'owner', dismissedOn: '2026-12-01', today: '2026-12-02' }), true)
})
test('the day is the viewer\'s local calendar day', () => {
  assert.equal(localDay(new Date(2026, 11, 1, 23, 59)), '2026-12-01')
  assert.equal(localDay(new Date(2026, 11, 2, 0, 1)), '2026-12-02')
})
