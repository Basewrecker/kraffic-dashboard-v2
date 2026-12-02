import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANS } from './catalog.js'
import {
  activeCount, activeNote, canContinue, limitsOf, lockedIds, overKinds, pause, pausedFrom, preselect, preselectAll, ranked,
  restorePreselect, roomLeft, swap, toggle, topByVisibility, turnOn, withLocked,
} from './keep.js'
import { droppedInvites, inviteNote, ranked as rankedLogins } from './keep.js'

const plan = (id) => PLANS.find((p) => p.id === id)
const prompts = [
  { id: 'a', label: 'a', since: '2026-08-01T08:00:00Z', visibility: 20 },
  { id: 'b', label: 'b', since: '2026-06-01T08:00:00Z', visibility: 0 },
  { id: 'c', label: 'c', since: '2026-07-01T08:00:00Z', visibility: 80 },
  { id: 'd', label: 'd', since: '2026-06-01T08:00:00Z', visibility: 60 },
]
const engines = ['aio', 'aimode', 'gemini', 'chatgpt', 'claude'].map((id) => ({ id, label: id }))
const competitors = [{ id: 'po', label: 'Paula', mentions: 18 }, { id: 'ce', label: 'CeraVe', mentions: 100 }, { id: 'or', label: 'Ordinary', mentions: 25 }]
const logins = [
  { id: 'h', label: 'Harsh', lastActiveAt: 100 }, { id: 'n', label: 'Nia', lastActiveAt: null },
  { id: 'o', label: 'Owner', owner: true, lastActiveAt: 50 }, { id: 'p', label: 'Priya', lastActiveAt: 300 },
]
const items = { prompts, engines, competitors, logins }

test('limits come from the catalogue; Enterprise has none', () => {
  assert.deepEqual(limitsOf(plan('starter')), { prompts: 10, engines: 2, competitors: 1, logins: 1 })
  assert.deepEqual(limitsOf(plan('visibility')), { prompts: 100, engines: 4, competitors: 3, logins: 2 })
  assert.deepEqual(limitsOf(plan('enterprise')), { prompts: null, engines: null, competitors: null, logins: null })
})

test('the step shows only the limits that are over, in a fixed order', () => {
  assert.deepEqual(overKinds(items, { prompts: 2, engines: 5, competitors: 1, logins: 4 }), ['prompts', 'competitors'])
  assert.deepEqual(overKinds(items, { prompts: 4, engines: 5, competitors: 3, logins: 4 }), [])
  assert.deepEqual(overKinds(items, limitsOf(plan('enterprise'))), [])
  // nothing of a kind is never "over"
  assert.deepEqual(overKinds({ ...items, logins: [] }, { prompts: 9, engines: 9, competitors: 9, logins: 0 }), [])
})

test('prompts: the longest tracking history first, a tie by visibility', () => {
  assert.deepEqual(ranked('prompts', prompts).map((p) => p.id), ['d', 'b', 'c', 'a'])
  assert.deepEqual(preselect('prompts', prompts, null, 2), ['d', 'b'])
})

test('engines: the new plan’s listed order, then the rest in Tracking’s order', () => {
  // Visibility lists ChatGPT, AI Overviews, AI Mode, Gemini; Claude isn't on it
  assert.deepEqual(preselect('engines', engines, plan('visibility'), 4), ['chatgpt', 'aio', 'aimode', 'gemini'])
  assert.deepEqual(preselect('engines', engines, plan('starter'), 2), ['chatgpt', 'aio'])
  // a plan listing fewer engines than its count takes the rest in Tracking's order
  assert.deepEqual(preselect('engines', engines, { engines: [{ engine: 'claude' }] }, 3), ['claude', 'aio', 'aimode'])
})

test('competitors: the most mentioned first', () => {
  assert.deepEqual(preselect('competitors', competitors, null, 2), ['ce', 'or'])
})

test('logins: the owner first, then the most recently active, never-seen last', () => {
  assert.deepEqual(ranked('logins', logins).map((m) => m.id), ['o', 'p', 'h', 'n'])
  assert.deepEqual(preselect('logins', logins, null, 1), ['o'])
})

test('pre-selection for every kind at once', () => {
  const pre = preselectAll(items, plan('starter'))
  assert.deepEqual(pre, { prompts: ['d', 'b', 'c', 'a'].slice(0, 10), engines: ['chatgpt', 'aio'], competitors: ['ce'], logins: ['o'] })
})

test('the owner can’t be unticked; anything else toggles, even past the limit', () => {
  const locked = lockedIds('logins', logins)
  assert.deepEqual(locked, ['o'])
  assert.deepEqual(toggle(['o'], 'o', locked), ['o'])
  assert.deepEqual(toggle(['o'], 'p', locked), ['o', 'p'])
  assert.deepEqual(toggle(['o', 'p'], 'p', locked), ['o'])
  assert.deepEqual(lockedIds('prompts', prompts), [])
})

test('Continue only when every tab is within its limit (exactly the limit or fewer)', () => {
  const limits = { prompts: 2, engines: 2 }
  assert.equal(canContinue({ prompts: ['a', 'b'], engines: ['x'] }, limits, ['prompts', 'engines']), true)
  assert.equal(canContinue({ prompts: ['a', 'b', 'c'], engines: ['x'] }, limits, ['prompts', 'engines']), false)
  assert.equal(canContinue({ prompts: [], engines: [] }, limits, ['prompts', 'engines']), true)
})

test('“Select top N by visibility”, keeping the locked ones', () => {
  assert.deepEqual(topByVisibility(prompts, 2), ['c', 'd'])
  assert.deepEqual(withLocked(['p'], ['o']), ['o', 'p'])
  assert.deepEqual(withLocked(['o', 'p'], ['o']), ['o', 'p'])
})

test('after the change: active is everything not paused; turn on only within the limit', () => {
  const paused = pausedFrom(prompts, ['d', 'b'])
  assert.deepEqual(paused, ['a', 'c'])
  assert.equal(activeCount(prompts, paused), 2)
  assert.equal(roomLeft(prompts, paused, 2), 0)
  assert.deepEqual(turnOn(prompts, paused, 'c', 2), { paused, ok: false })
  assert.deepEqual(turnOn(prompts, paused, 'c', 3), { paused: ['a'], ok: true })
  assert.equal(roomLeft(prompts, paused, null), Infinity)
})

test('swap: one on, one off, never over the limit; the owner can’t be paused', () => {
  assert.deepEqual(swap(['c', 'a'], 'c', 'd'), ['a', 'd'])
  assert.deepEqual(swap(['c', 'a'], 'd', 'b'), ['c', 'a']) // d isn't paused
  assert.deepEqual(swap(['p'], 'p', 'o', ['o']), ['p'])
  assert.deepEqual(pause([], 'o', ['o']), [])
  assert.deepEqual(pause([], 'h', ['o']), ['h'])
})

test('upgrading later: paused items come back in the pre-selection order, up to the room', () => {
  const pausedList = prompts.filter((p) => ['a', 'c'].includes(p.id))
  assert.deepEqual(restorePreselect('prompts', pausedList, null, 1), ['c'])
  assert.deepEqual(restorePreselect('prompts', pausedList, null, Infinity), ['c', 'a'])
})

test('the note: only while something is paused; engines only where the page depends on them', () => {
  assert.equal(activeNote({ prompts: { active: 10, paused: 0 }, engines: { active: 5, paused: 0 } }), null)
  assert.equal(activeNote({ prompts: { active: 10, paused: 142 } }), 'Based on 10 active prompts')
  assert.equal(activeNote({ prompts: { active: 1, paused: 3 } }), 'Based on 1 active prompt')
  assert.equal(activeNote({ prompts: { active: 10, paused: 142 }, engines: { active: 2, paused: 3 } }, { withEngines: true }), 'Based on 10 active prompts and 2 engines')
  assert.equal(activeNote({ prompts: { active: 10, paused: 142 }, engines: { active: 2, paused: 3 } }), 'Based on 10 active prompts')
  assert.equal(activeNote({ prompts: { active: 152, paused: 0 }, engines: { active: 4, paused: 1 } }, { withEngines: true }), 'Based on 4 active engines')
})

test('pending invites count toward the logins limit; only the extra ones are cancelled (owner, 2026-12-02)', () => {
  const team = [
    { id: 'p', label: 'Pat', pending: true, lastActiveAt: null },
    { id: 'o', label: 'Owner', owner: true, lastActiveAt: 1 },
    { id: 'm', label: 'Mia', lastActiveAt: 5 },
  ]
  assert.deepEqual(rankedLogins('logins', team).map((m) => m.id), ['o', 'm', 'p'])
  assert.equal(droppedInvites(team, ['o', 'm', 'p']), 0)
  assert.equal(droppedInvites(team, ['o', 'm']), 1)
  assert.equal(inviteNote(0, 'Dec 27'), null)
  assert.equal(inviteNote(1, 'Dec 27'), 'Your extra pending invite is cancelled on Dec 27. You can send it again later.')
  assert.equal(inviteNote(3, 'Dec 27'), '3 extra pending invites are cancelled on Dec 27. You can send them again later.')
})
