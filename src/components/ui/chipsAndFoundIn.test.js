// Run with: npm test. As the app (owner, 2026-11-30): (1) one shared chip for prompt rows in three kinds (New /
// Uncategorized / topic), one size; (2) "Found in": every engine in one fixed order and the same slot in every row;
// found = the logo, not found = the logo greyed, no result for the prompt = a gap (never "not found").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CHIP, CHIP_GAP, CHIP_KIND, chipClass } from './chips.js'
import { FOUND_IN_FIRST, engineOfPlatform, foundInOrder, foundInStates, foundInTip, foundInWidth } from './foundInRules.js'
import { saveTopic } from '../prompts/addTopic.js'

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')

test('the three chip kinds share one size: 22px tall, 12px text, 6px radius; chips sit 6px apart', () => {
  for (const c of ['h-[22px]', 'text-[12px]', 'rounded-md', 'px-2', 'inline-flex', 'items-center']) assert.ok(CHIP.split(' ').includes(c), c)
  assert.equal(CHIP_GAP, 'gap-1.5')
  for (const kind of ['status', 'missing', 'topic']) assert.ok(chipClass(kind).startsWith(`${CHIP} `), kind)
  assert.equal(chipClass('nope'), chipClass('topic'))
  assert.ok(chipClass('missing', 'inline-grid').startsWith('inline-grid h-[22px] '))
})

test('New takes the Beta tag\'s violet tint; Uncategorized a dashed border; a topic the neutral fill with a line', () => {
  assert.match(CHIP_KIND.status, /bg-\[var\(--beta-bg\)\]/)
  assert.match(CHIP_KIND.status, /text-\[var\(--beta-fg\)\]/)
  for (const c of ['border-dashed', 'border-[var(--dashed-border)]', 'bg-transparent', 'text-stone-500']) assert.ok(CHIP_KIND.missing.split(' ').includes(c), c)
  for (const c of ['border', 'border-line', 'bg-tint', 'text-stone-700']) assert.ok(CHIP_KIND.topic.split(' ').includes(c), c)
  // existing tokens only, and none of the locked-out colours
  const css = src('../../index.css')
  for (const t of ['--beta-bg', '--beta-fg', '--dashed-border']) assert.ok(css.includes(`${t}:`), t)
  for (const f of ['./chips.js', './Chip.jsx', './FoundIn.jsx', './foundInRules.js', '../prompts/TopicChip.jsx']) {
    assert.doesNotMatch(src(f).replace(/\/\/.*$/gm, ''), /#[0-9a-fA-F]{3,8}\b|\bgray-|\bbg-white\b|\buppercase\b/, f)
  }
})

test('Found in: AI Overview, Gemini, ChatGPT, Claude first, then the others in the list\'s order', () => {
  assert.deepEqual(FOUND_IN_FIRST, ['aio', 'gemini', 'chatgpt', 'claude'])
  assert.deepEqual(foundInOrder(['aio', 'aimode', 'gemini', 'chatgpt', 'claude', 'grok']), ['aio', 'gemini', 'chatgpt', 'claude', 'aimode', 'grok'])
  assert.deepEqual(foundInOrder(['chatgpt', 'aio', 'chatgpt']), ['aio', 'chatgpt'])
  assert.equal(engineOfPlatform('google'), 'aio')
  assert.equal(engineOfPlatform('gemini'), 'gemini')
})

test('Found in: every listed engine gets a slot; found, not found, and a gap when the engine has no result', () => {
  const engines = ['aio', 'gemini', 'chatgpt', 'claude']
  assert.deepEqual(foundInStates({ engines, found: ['google', 'chatgpt'] }), [
    { id: 'aio', state: 'found' }, { id: 'gemini', state: 'not-found' }, { id: 'chatgpt', state: 'found' }, { id: 'claude', state: 'not-found' },
  ])
  // Gemini didn't answer this prompt in the latest scan: a gap, never "not found"
  assert.deepEqual(foundInStates({ engines, found: ['google'], answered: ['aio', 'chatgpt', 'claude'] }).map((x) => x.state), ['found', 'not-scanned', 'not-found', 'not-found'])
  assert.deepEqual(foundInStates({ engines, found: null }).map((x) => x.state), ['not-found', 'not-found', 'not-found', 'not-found'])
  assert.equal(foundInTip('found', 'ChatGPT'), 'Found in ChatGPT')
  assert.equal(foundInTip('not-found', 'ChatGPT'), 'Not found in ChatGPT')
  assert.equal(foundInTip('not-scanned', 'Gemini'), 'No Gemini result in the latest scan')
  assert.equal(foundInTip('found', 'Gemini', { found: 'Cited by', notFound: 'Not cited by' }), 'Cited by Gemini')
  assert.equal(foundInWidth(0), 0)
  assert.equal(foundInWidth(4), 88) // 16px icons, 8px apart
  assert.equal(foundInWidth(6), 136)
})

test('"+ Add topic" saves through Prompt Hub\'s actions: a new topic first, then the prompt into it', async () => {
  const calls = []
  const actions = { onAddCategory: async (n) => { calls.push(['add', n]) }, onSetCategory: async (ids, n) => { calls.push(['set', ids, n]) } }
  await saveTopic(actions, ['v3'], 'Serums', { known: () => true })
  assert.deepEqual(calls, [['set', ['v3'], 'Serums']])
  calls.length = 0
  await saveTopic(actions, ['v3'], 'Brand new', { known: () => false })
  assert.deepEqual(calls, [['add', 'Brand new'], ['set', ['v3'], 'Brand new']])
  // a new topic that can't be saved: the prompt isn't assigned, and the name leaves the picker's list
  const forgotten = []
  calls.length = 0
  const failing = { onAddCategory: async () => { throw new Error('That topic already exists') }, onSetCategory: async () => { calls.push('set') } }
  await assert.rejects(saveTopic(failing, ['v3'], 'Dup', { known: () => false, forget: (n) => forgotten.push(n) }), /already exists/)
  assert.deepEqual([calls, forgotten], [[], ['Dup']])
  await assert.rejects(saveTopic({ onAddCategory: async () => {}, onSetCategory: async () => { throw new Error('offline') } }, ['v3'], 'Serums', { known: () => true }), /offline/)
})
