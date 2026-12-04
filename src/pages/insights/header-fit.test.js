// Run with: npm test. Sentiment header (as the app, owner, 2026-11-30): ONE action row, Opportunities first (owner,
// 2026-12-04: the pure black button, the count inside after a divider); short of room it shortens in two steps.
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

// owner, 2026-12-04: completely black (#000 by value, in tokens), white words, no count pill
test('Opportunities is the pure black button with the count inside after a divider, and no count pill', () => {
  const fn = page.slice(page.indexOf('function MissedHeaderButton('), page.indexOf('\n}\n', page.indexOf('function MissedHeaderButton(')))
  assert.match(fn, /className=\{`k-mo-btn k-opp-btn relative isolate overflow-hidden \$\{OPP_BTN\}/)
  assert.doesNotMatch(fn, /lineBtn|inkBtn|bg-ink|bg-on-ink|rounded-full bg-/, 'not the ink button, not the outlined one, no pill')
  const count = fn.match(/<span data-missed-count className="([^"]*)"/)?.[1].split(' ') || []
  assert.ok(!count.some((c) => /^(bg-|rounded-full|min-w-|h-5)/.test(c)), `the count is plain text in the button: ${count}`)
  assert.ok(fn.indexOf('data-opp-divider') > fn.indexOf('Opportunities\n') && fn.indexOf('data-opp-divider') < fn.indexOf('data-missed-count'), 'label, divider, count')
  assert.match(fn, /<TickCount value=\{count\} \/>/)
  assert.match(page, /className="k-mo-count [^"]*font-semibold tabular-nums/, 'the count is bold')
  assert.equal((page.match(/<MissedHeaderButton /g) || []).length, 1)
})

test('the black is #000 by value in tokens only, white text, and hover and focus stay visible on it', () => {
  const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
  assert.match(css, /--opp-bg: #000000;/)
  assert.match(css, /--opp-fg: #FFFFFF;/)
  assert.match(css, /\.k-opp-btn \{ background: var\(--opp-bg\); color: var\(--opp-fg\);/)
  assert.match(css, /\.k-opp-btn:hover \{ background: var\(--opp-bg-hover\); \}/)
  assert.match(css, /\.k-opp-btn:focus-visible \{[^}]*var\(--opp-ring\)/)
  assert.doesNotMatch(page.slice(page.indexOf('const OPP_BTN'), page.indexOf('function MissedHeaderButton(')).split('\n').filter((l) => !l.startsWith('//')).join('\n'), /#[0-9a-fA-F]{3,6}\b/, 'no hex in the component')
  // dark: the page is black too, so the button keeps an edge
  assert.match(css, /html\[data-theme="dark"\] \{ --opp-edge: rgb\(255 255 255 \/ \.28\)/)
})
