// Run with: npm test. Sentiment header (as the app, owner, 2026-11-30): ONE action row, Opportunities first, the filled
// ink button with the count in an inverted pill; short of room it shortens in two steps.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HEADER_FIT_STEPS, nextHeaderFit } from './header-fit.js'

const page = readFileSync(new URL('./SentimentPage.jsx', import.meta.url), 'utf8')

test('the row shortens one step per wrapped render, at most two steps, and never while it fits', () => {
  assert.equal(HEADER_FIT_STEPS, 2)
  assert.equal(nextHeaderFit(0, true), 1)
  assert.equal(nextHeaderFit(1, true), 2)
  assert.equal(nextHeaderFit(2, true), 2)
  assert.equal(nextHeaderFit(0, false), 0)
  assert.equal(nextHeaderFit(1, false), 1)
})

test('one action row: Opportunities, the engine filter, Re-analyze, then Summary', () => {
  const header = page.slice(page.indexOf('function Header('), page.indexOf('\n}\n', page.indexOf('function Header(')))
  const ctl = header.slice(header.indexOf('data-header-controls'))
  const order = ['<MissedHeaderButton ', '<Seg label="Engine"', 'Re-analyze', '<WhatChangedButton '].map((x) => ctl.indexOf(x))
  assert.ok(order.every((i) => i >= 0), `all parts in the row: ${order}`)
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
  assert.doesNotMatch(header, /data-header-center/, 'no centred Opportunities any more')
})

test('Opportunities is the filled ink button with the count in an inverted pill, never the outlined one', () => {
  const fn = page.slice(page.indexOf('function MissedHeaderButton('), page.indexOf('\n}\n', page.indexOf('function MissedHeaderButton(')))
  assert.match(fn, /className=\{`k-mo-btn relative isolate overflow-hidden \$\{inkBtn\./)
  assert.doesNotMatch(fn, /lineBtn/)
  const pill = fn.match(/<span data-missed-count className="([^"]*)"/)?.[1].split(' ') || []
  for (const c of ['bg-on-ink', 'text-ink', 'rounded-full', 'h-5', 'min-w-5']) assert.ok(pill.includes(c), `the count pill is missing ${c}`)
  assert.match(fn, /<TickCount value=\{count\} \/>/)
  assert.equal((page.match(/<MissedHeaderButton /g) || []).length, 1)
})
