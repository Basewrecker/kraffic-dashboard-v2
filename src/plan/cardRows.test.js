import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CARD_FIXED, cardRowCount, cardRows, itemRowCount } from './cardRows.js'
import { PLANS } from './catalog.js'

// Plans cards, the alignment pass (owner, 2026-12-03)
const ids = (rows) => rows.map((r) => r.id)

test('every card lists the same rows in the same order', () => {
  for (const p of PLANS) {
    assert.deepEqual(ids(cardRows(p, { prompts: true })).slice(0, 5), CARD_FIXED, p.id)
    assert.deepEqual(ids(cardRows(p)).slice(0, 4), CARD_FIXED.slice(1), p.id)
  }
})
test('a row the plan has no value for stays in its place, muted as "—" with its name', () => {
  const rows = cardRows({ id: 'x', prompts: null, competitors: 3, refresh: '', engines: [] }, { prompts: true })
  assert.deepEqual(ids(rows), CARD_FIXED)
  assert.deepEqual(rows[0], { id: 'prompts', key: '', rest: '—', missing: true, name: 'Prompts' })
  assert.deepEqual(rows[1], { id: 'competitors', key: '3', rest: ' competitors' })
  assert.deepEqual(rows[2], { id: 'logins', key: '', rest: '—', missing: true, name: 'Logins' })
  assert.equal(rows[3].missing, true)
  assert.equal(rows[4].name, 'AI engines')
})
test('a limit agreed with us reads Custom; one of something is singular', () => {
  const rows = cardRows({ competitors: null, logins: 1, refresh: 'Weekly refresh, then daily', enginesLabel: '4 AI engines', engines: [{ label: 'ChatGPT' }] })
  assert.deepEqual(rows[0], { id: 'competitors', key: 'Custom', rest: ' competitors' })
  assert.deepEqual(rows[1], { id: 'logins', key: '1', rest: ' login' })
  assert.deepEqual(rows[2], { id: 'refresh', key: 'Weekly', rest: ' refresh, then daily' })
  assert.equal(rows[3].key, '4')
  assert.equal(rows[3].rest, ' AI engines')
})
test('the review call comes last, only on a plan that has one', () => {
  assert.equal(cardRows({ call: 'Monthly call' }).at(-1).id, 'review')
  assert.ok(!ids(cardRows({})).includes('review'))
})
test('the cards of a tab share their rows: the longest list sets the count', () => {
  const plans = [{ call: 'Monthly call' }, {}]
  assert.equal(itemRowCount(plans), 5)
  assert.equal(itemRowCount(plans, { prompts: true }), 6)
  assert.equal(cardRowCount(plans, { slot: true, prompts: true }), 12)
  assert.equal(cardRowCount(plans, { slot: false }), 10)
})
