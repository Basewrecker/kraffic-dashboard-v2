// Run with: npm test. Choose what to keep, step by step (owner, 2026-12-03): the four cases the owner named (a
// downgrade over its limits, a downgrade within them, an upgrade with adds, abandoning midway) and the rules around them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANS } from './catalog.js'
import { KINDS, limitsOf, ranked } from './keep.js'
import {
  STEPS, addCompetitor, addHint, addInvite, addPrompts, addSummary, allOk, blockedWhy, canAdd, cleanDomain, finalLabel, hasTopics, inviteTag, inviteWhen, isLast,
  nextStep, prevStep, primaryLabel, removeAdd, result, startDraft, stepLine, stepOf, stepped, suggestionsLeft, toggleKeep, countLine, failedLine, failedWhy } from './keepFlow.js'

const plan = (id) => PLANS.find((p) => p.id === id)
const many = (count, make) => Array.from({ length: count }, (_, i) => make(i + 1))
// an account like the mock's: 12 prompts, 5 engines, a team of 3 (the owner, a member, a pending invite), 3 competitors
const ITEMS = {
  prompts: many(12, (i) => ({ id: `p${i}`, label: `prompt ${i}`, topic: i % 2 ? 'Sunscreen' : null, since: `2026-0${1 + (i % 9)}-01`, visibility: i * 5 })),
  engines: ['chatgpt', 'aio', 'aimode', 'gemini', 'claude'].map((id) => ({ id, label: id })),
  logins: [
    { id: 'u1', label: 'Alex', email: 'alex@example.com', owner: true, lastActiveAt: 9 },
    { id: 'u2', label: 'Harsh', email: 'harsh@example.com', lastActiveAt: 5 },
    { id: 'u3', label: 'Jordan', email: 'jordan@example.com', pending: true },
  ],
  competitors: [
    { id: 'c1', label: 'CeraVe', domain: 'cerave.com', mentions: 100, together: 60, brand: 'Northfield' },
    { id: 'c2', label: 'The Ordinary', domain: 'theordinary.com', mentions: 25, together: 15, brand: 'Northfield' },
    { id: 'c3', label: 'Paula’s Choice', domain: 'paulaschoice.com', mentions: 18, together: 11, brand: 'Northfield' },
  ],
}
// the four steps for a move to `to`, as the data hook hands them over; `limits` overrides the catalogue's numbers
const tabsFor = (to, limits = {}) => {
  const l = { ...limitsOf(plan(to)), ...limits }
  return STEPS.map((kind) => { const items = ranked(kind, ITEMS[kind], plan(to)); return { kind, limit: l[kind], count: items.length, items } })
}
const tab = (tabs, kind) => tabs.find((t) => t.kind === kind)
const SUGGESTED = [{ id: 's1', label: 'La Roche-Posay', domain: 'laroche-posay.us', together: 41 }, { id: 's2', label: 'CeraVe', domain: 'cerave.com', together: 60 }]
const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o) } return o }

test('the steps: Prompts → Engines → Logins → Competitors, everywhere', () => {
  assert.deepEqual(STEPS, ['prompts', 'engines', 'logins', 'competitors'])
  assert.deepEqual(KINDS, STEPS)
  assert.equal(nextStep(STEPS, 'engines'), 'logins')
  assert.equal(prevStep(STEPS, 'logins'), 'engines')
  assert.equal(nextStep(STEPS, 'competitors'), null)
  assert.equal(prevStep(STEPS, 'prompts'), null)
})

test('the button: Continue between steps; the last step carries the flow’s own button', () => {
  assert.equal(primaryLabel(STEPS, 'prompts', 'downgrade'), 'Continue')
  assert.equal(primaryLabel(STEPS, 'logins', 'upgrade'), 'Continue')
  assert.equal(primaryLabel(STEPS, 'competitors', 'downgrade'), 'Schedule change')
  assert.equal(primaryLabel(STEPS, 'competitors', 'upgrade'), 'Continue to payment')
  assert.equal(primaryLabel(STEPS, 'competitors', 'change'), 'Save choices')
  // after the change took effect: one screen, one button, on any tab
  assert.equal(stepped('swap'), false)
  assert.equal(primaryLabel(['prompts', 'engines'], 'prompts', 'swap'), 'Save')
  assert.equal(primaryLabel(['prompts'], 'prompts', 'restore'), 'Turn back on')
  assert.equal(isLast(STEPS, 'prompts', 'downgrade'), false)
  assert.equal(finalLabel('upgrade'), 'Continue to payment')
})

test('a downgrade over its limits: every step shows, the over ones ask to choose, the buttons wait', () => {
  const tabs = tabsFor('starter') // 10 prompts, 2 engines, 1 login, 1 competitor
  assert.deepEqual(tabs.map((t) => t.kind), STEPS)
  let d = startDraft(tabs)
  // the pre-selection: the first `limit` of each list, the owner among the logins
  assert.equal(d.keep.prompts.length, 10)
  assert.deepEqual(d.keep.engines, ['chatgpt', 'aio'])
  assert.deepEqual(d.keep.logins, ['u1'])
  assert.deepEqual(d.keep.competitors, ['c1'])
  assert.ok(STEPS.every((k) => stepOf(tab(tabs, k), d).pick), 'each step has checkboxes')
  assert.ok(allOk(tabs, d))
  assert.equal(stepLine(tab(tabs, 'prompts'), d, 'downgrade'), 'Your new plan includes 10 prompts. You have 12. Choose the 10 to keep tracking.')
  assert.equal(stepLine(tab(tabs, 'logins'), d, 'downgrade'), 'Your new plan includes 1 login. Your team has 3, counting pending invites. Choose who keeps access.')
  assert.equal(stepLine(tab(tabs, 'competitors'), d, 'downgrade', { brand: 'Northfield' }), 'Your new plan includes 1 competitor per brand. Northfield has 3. Choose the 1 to keep tracking.')
  // a step over its limit adds nothing: there the client is choosing what stays
  assert.ok(STEPS.every((k) => !canAdd(tab(tabs, k), 'downgrade')))
  // ticking a third engine: that step is over; Continue waits there, and so does the last button from any step
  d = toggleKeep(d, tab(tabs, 'engines'), 'gemini')
  assert.deepEqual({ count: stepOf(tab(tabs, 'engines'), d).count, over: stepOf(tab(tabs, 'engines'), d).over, ok: stepOf(tab(tabs, 'engines'), d).ok }, { count: 3, over: 1, ok: false })
  assert.equal(blockedWhy(tabs, d, 'engines', 'downgrade'), 'Choose 2 or fewer engines to continue.')
  assert.equal(blockedWhy(tabs, d, 'prompts', 'downgrade'), null, 'another step’s Continue doesn’t wait')
  assert.equal(blockedWhy(tabs, d, 'competitors', 'downgrade'), 'Choose 2 or fewer engines to continue.')
  // the owner can’t be unticked
  assert.deepEqual(toggleKeep(d, tab(tabs, 'logins'), 'u1').keep.logins, ['u1'])
  d = toggleKeep(d, tab(tabs, 'engines'), 'gemini')
  assert.equal(blockedWhy(tabs, d, 'competitors', 'downgrade'), null)
  assert.deepEqual(result(d).add, { competitors: [], logins: [], prompts: [] })
})

test('a downgrade within its limits: every step still shows, with nothing to untick', () => {
  const tabs = tabsFor('growth', { prompts: 20, logins: 3 }) // 12 of 20 prompts, 5 of 5 engines, 3 of 3 logins, 3 of 5 competitors
  const d = startDraft(tabs)
  assert.deepEqual(tabs.map((t) => t.kind), STEPS)
  assert.ok(STEPS.every((k) => !stepOf(tab(tabs, k), d).pick), 'no step has checkboxes')
  assert.ok(STEPS.every((k) => d.keep[k].length === ITEMS[k].length), 'everything is kept')
  assert.equal(stepLine(tab(tabs, 'competitors'), d, 'downgrade'), 'You have 3 of 5. You can add 2 more.')
  assert.equal(stepLine(tab(tabs, 'prompts'), d, 'downgrade'), 'You have 12 of 20. You can add 8 more.')
  assert.equal(stepLine(tab(tabs, 'engines'), d, 'downgrade'), 'You have 5 of 5. That’s all your new plan includes.')
  assert.equal(stepLine(tab(tabs, 'logins'), d, 'downgrade'), 'You have 3 of 3. That’s all your new plan includes.')
  // the owner's example: 3 of 10
  assert.equal(stepLine({ kind: 'competitors', limit: 10, items: ITEMS.competitors }, d, 'downgrade'), 'You have 3 of 10. You can add 7 more.')
  assert.equal(stepLine({ kind: 'competitors', limit: null, items: ITEMS.competitors }, d, 'upgrade'), 'You have 3. Your new plan has no limit.')
  // a competitor and an invite can be added on a downgrade with room; prompts only on an upgrade; engines never
  assert.equal(canAdd(tab(tabs, 'competitors'), 'downgrade'), true)
  assert.equal(canAdd(tab(tabs, 'logins'), 'downgrade'), true)
  assert.equal(canAdd(tab(tabs, 'prompts'), 'downgrade'), false)
  assert.equal(canAdd(tab(tabs, 'engines'), 'upgrade'), false)
  assert.equal(addHint(tab(tabs, 'prompts'), d, 'downgrade'), 'Add prompts in Prompt Hub once the change is live.')
  assert.equal(addHint(tab(tabs, 'engines'), d, 'downgrade'), null, 'full: nothing to point to')
  assert.equal(addHint(tab(tabs, 'competitors'), d, 'downgrade'), null, 'it adds in place')
  // nothing waits anywhere
  assert.ok(STEPS.every((k) => blockedWhy(tabs, d, k, 'downgrade') == null))
  // the logins step is full (the pending invite counts): the invite is refused in words
  assert.equal(addInvite(d, tab(tabs, 'logins'), { email: 'sam@example.com' }).error, 'Your new plan’s 3 logins are all used.')
  assert.equal(inviteWhen('downgrade', 'Dec 27'), 'Invites are sent on Dec 27, when the change takes effect.')
  assert.equal(inviteTag('downgrade', 'Dec 27'), 'Sends Dec 27')
})

test('an upgrade with adds: competitors, invites and prompts go into one object for the last button', () => {
  const tabs = tabsFor('authority') // 300 prompts, 7 engines, 5 logins, 10 competitors
  let d = startDraft(tabs)
  assert.ok(STEPS.every((k) => !stepOf(tab(tabs, k), d).pick))
  assert.equal(stepLine(tab(tabs, 'competitors'), d, 'upgrade'), 'You have 3 of 10. You can add 7 more.')
  assert.ok(canAdd(tab(tabs, 'prompts'), 'upgrade') && canAdd(tab(tabs, 'logins'), 'upgrade') && canAdd(tab(tabs, 'competitors'), 'upgrade'))
  assert.equal(addHint(tab(tabs, 'engines'), d, 'upgrade'), 'Turn engines on in Tracking once the change is live.')

  // competitors: a typed domain (cleaned) and a suggestion; the counter reads "5 of 10"
  const comp = tab(tabs, 'competitors')
  assert.equal(cleanDomain(' https://www.Neutrogena.com/sun?x=1 '), 'neutrogena.com')
  d = addCompetitor(d, comp, 'https://www.Neutrogena.com/sun').draft
  d = addCompetitor(d, comp, 'laroche-posay.us', { name: 'La Roche-Posay' }).draft
  assert.deepEqual(d.add.competitors, [{ domain: 'neutrogena.com', name: 'neutrogena.com' }, { domain: 'laroche-posay.us', name: 'La Roche-Posay' }])
  assert.deepEqual({ count: stepOf(comp, d).count, limit: stepOf(comp, d).limit }, { count: 5, limit: 10 })
  assert.equal(stepLine(comp, d, 'upgrade'), 'You have 5 of 10. You can add 5 more.')
  assert.equal(addCompetitor(d, comp, 'not a domain').error, 'Enter a domain, like example.com.')
  assert.equal(addCompetitor(d, comp, 'cerave.com').error, 'That competitor is already on your list.')
  assert.equal(addCompetitor(d, comp, 'neutrogena.com').error, 'That competitor is already on your list.')
  assert.equal(addCompetitor(d, comp, 'northfield.example', { own: 'northfield.example' }).error, 'That’s your own site.')
  // suggestions: the ones tracked or added already drop out
  assert.deepEqual(suggestionsLeft(SUGGESTED, comp, d), [])
  assert.deepEqual(suggestionsLeft(SUGGESTED, comp, startDraft(tabs)).map((s) => s.domain), ['laroche-posay.us'])
  assert.deepEqual(suggestionsLeft(undefined, comp, d), [])

  // logins: pending invites count; a new invite waits for the payment
  const log = tab(tabs, 'logins')
  assert.equal(stepOf(log, d).count, 3)
  d = addInvite(d, log, { email: ' Sam@Example.com ', role: 'member' }).draft
  assert.deepEqual(d.add.logins, [{ email: 'sam@example.com', role: 'member' }])
  assert.equal(stepLine(log, d, 'upgrade'), 'You have 4 of 5. You can add 1 more.')
  assert.equal(addInvite(d, log, { email: 'sam' }).error, 'Enter an email address, like sam@example.com.')
  assert.equal(addInvite(d, log, { email: 'harsh@example.com' }).error, 'That person is already on your team.')
  assert.equal(addInvite(d, log, { email: 'jordan@example.com' }).error, 'That person already has a pending invite.')
  assert.equal(addInvite(d, log, { email: 'sam@example.com' }).error, 'You’ve already added that invite.')
  d = addInvite(d, log, { email: 'kim@example.com' }).draft
  assert.equal(stepLine(log, d, 'upgrade'), 'You have 5 of 5. That’s all your new plan includes.')
  assert.equal(addInvite(d, log, { email: 'lee@example.com' }).error, 'Your new plan’s 5 logins are all used.')
  d = removeAdd(d, 'logins', 1)
  assert.equal(inviteWhen('upgrade', 'Dec 27'), 'Invites are sent after payment.')
  assert.equal(inviteTag('upgrade', 'Dec 27'), 'Sends after payment')

  // prompts: one per line; ones already tracked are left out
  const pr = tab(tabs, 'prompts')
  const r = addPrompts(d, pr, 'best mineral sunscreen\n\n  Prompt 3 \nbest mineral   sunscreen\nspf for dark skin')
  assert.equal(r.added, 2)
  assert.equal(r.note, '2 already tracked')
  d = r.draft
  assert.deepEqual(d.add.prompts, [{ text: 'best mineral sunscreen' }, { text: 'spf for dark skin' }])
  assert.equal(addPrompts(d, pr, '   ').error, 'Type a prompt first.')
  assert.equal(addPrompts(d, pr, 'prompt 1').error, 'You already track that prompt.')
  // only as many as the plan has room for
  const tight = { ...pr, limit: 13 }
  const cut = addPrompts(startDraft(tabs), tight, 'one\ntwo\nthree')
  assert.deepEqual([cut.added, cut.note], [1, '2 left out: no room on your new plan'])

  // nothing waits; the last button hands everything back at once
  assert.equal(blockedWhy(tabs, d, 'competitors', 'upgrade'), null)
  assert.equal(addSummary(d.add), '2 competitors, 1 invite and 2 prompts')
  assert.equal(addSummary({ competitors: [{ domain: 'a.com' }], logins: [], prompts: [] }), '1 competitor')
  assert.equal(addSummary(), null)
  assert.deepEqual(result(d), {
    keep: { prompts: tabs[0].items.map((p) => p.id), engines: ['chatgpt', 'aio', 'aimode', 'gemini', 'claude'], logins: ['u1', 'u2', 'u3'], competitors: ['c1', 'c2', 'c3'] },
    add: {
      competitors: [{ domain: 'neutrogena.com', name: 'neutrogena.com' }, { domain: 'laroche-posay.us', name: 'La Roche-Posay' }],
      logins: [{ email: 'sam@example.com', role: 'member' }],
      prompts: [{ text: 'best mineral sunscreen' }, { text: 'spf for dark skin' }],
    },
  })
})

test('abandoning midway changes nothing: the draft is its own copy, and only result() leaves the flow', () => {
  const tabs = freeze(tabsFor('starter'))
  // what was saved before (a booked downgrade's earlier choice): frozen, so any write to it would throw
  const saved = freeze({ keep: { prompts: tabs[0].items.slice(0, 10).map((p) => p.id), engines: ['chatgpt', 'aio'], logins: ['u1'], competitors: ['c1'] }, add: { competitors: [], logins: [], prompts: [] } })
  const before = JSON.parse(JSON.stringify(saved))
  let d = startDraft(tabs, saved)
  const first = d
  // halfway through: two steps changed, then the client leaves
  d = toggleKeep(d, tab(tabs, 'engines'), 'gemini')
  d = toggleKeep(d, tab(tabs, 'engines'), 'aio')
  d = toggleKeep(d, tab(tabs, 'prompts'), tabs[0].items[11].id)
  const roomy = freeze(tabsFor('authority'))
  let u = startDraft(roomy, saved)
  u = addCompetitor(u, tab(roomy, 'competitors'), 'neutrogena.com').draft
  u = addInvite(u, tab(roomy, 'logins'), { email: 'sam@example.com' }).draft
  u = addPrompts(u, tab(roomy, 'prompts'), 'a new prompt').draft
  // the saved choice is as it was, and so is the draft the flow opened with: every change made a new one
  assert.deepEqual(saved, before)
  assert.deepEqual(first, startDraft(tabs, saved))
  assert.notEqual(d, first)
  assert.deepEqual(startDraft(roomy, saved).add, { competitors: [], logins: [], prompts: [] })
  // opening the flow again starts from what was saved, not from where the client left off
  assert.deepEqual(startDraft(tabs, saved).keep.engines, ['chatgpt', 'aio'])
  // result() copies too: what is handed to the save can't be changed by the page afterwards
  const out = result(u)
  out.add.competitors.push({ domain: 'x.com' }); out.keep.engines.pop()
  assert.equal(u.add.competitors.length, 1)
  assert.equal(result(u).keep.engines.length, 2)
})

test('the Topic column shows only when some prompt has a topic', () => {
  assert.equal(hasTopics(ITEMS.prompts), true)
  assert.equal(hasTopics(ITEMS.prompts.map((p) => ({ ...p, topic: null }))), false)
  assert.equal(hasTopics([{ id: 'a', topic: '' }, { id: 'b' }]), false)
  assert.equal(hasTopics([]), false)
})

test('a refused save: the server’s reason under the last button, else the plain line', () => {
  assert.equal(failedWhy({ reason: 'Your plan changed in another tab, so this choice is out of date.' }), 'Your plan changed in another tab, so this choice is out of date.')
  assert.equal(failedWhy(new Error('500')), true)
  assert.equal(failedWhy({ reason: '' }), true)
  assert.equal(failedWhy({ reason: { code: 409 } }), true)
  assert.equal(failedLine(true), 'Couldn’t save your choices. Nothing was changed.')
  assert.equal(failedLine('Your plan changed in another tab, so this choice is out of date.'), 'Your plan changed in another tab, so this choice is out of date. Nothing was changed.')
})
test('a competitor row’s count line: the data’s own wording first', () => {
  assert.equal(countLine({ note: 'Named in 41 answers', together: 12 }), 'Named in 41 answers')
  assert.equal(countLine({ together: 1 }), 'In 1 answer with you')
  assert.equal(countLine({ together: 1204 }), 'In 1,204 answers with you')
  assert.equal(countLine({}), null)
  assert.equal(countLine({ note: '' }), null)
})
