import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planCols, withPreviewPlans, PLAN_ROW_GRID } from './planCols.js'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')

test('the shared card width comes from the largest tab, at most 4 across', () => {
  assert.equal(planCols([4, 3]), 4)
  assert.equal(planCols([3, 2]), 3)
  assert.equal(planCols([7, 3]), 4)
  assert.equal(planCols([1]), 1)
  assert.equal(planCols([]), 1)
})
test('?more= adds sample plans to the tab on show', () => {
  const plans = [{ id: 'a', name: 'A', tag: 'Most chosen' }, { id: 'b', name: 'B' }]
  const more = withPreviewPlans(plans, 3)
  assert.equal(more.length, 5)
  assert.deepEqual(more.slice(2).map((p) => p.name), ['Sample 1', 'Sample 2', 'Sample 3'])
  assert.equal(withPreviewPlans(plans, null), plans)
})

test('the row is 2 per row only up to 1100px, so the 4-across rule from 1101px never loses to it', () => {
  const cls = PLAN_ROW_GRID.split(' ')
  assert.ok(cls.includes('md:max-[1100px]:grid-cols-2'))
  assert.ok(!cls.includes('md:grid-cols-2'), 'an unbounded 2-per-row rule can override the 1101px one')
  assert.ok(cls.includes('justify-start') && !cls.includes('justify-center'), 'a tab with fewer cards starts at the left edge, not centred')
  assert.match(css, /@media \(min-width: 1101px\) \{\s*\.plan-row \{ grid-template-columns: repeat\(var\(--plan-n\)/)
})

test('the cards are never laid over the compare table’s columns: equal slots from the left edge on both tabs', () => {
  // owner, 2026-12-03: the centred / over-the-table layout was undone the same day
  assert.doesNotMatch(css, /@container plan-cards/)
  assert.doesNotMatch(css, /--plan-table-cols/)
  assert.doesNotMatch(css, /\.plan-row\[data-per-row/)
  // a slot is the width a card has in the largest tab (--plan-cols), --plan-n slots per row
  assert.match(css, /\.plan-row \{ grid-template-columns: repeat\(var\(--plan-n\), calc\(\(100% - \(var\(--plan-cols\) - 1\) \* 12px\) \/ var\(--plan-cols\)\)\); \}/)
})
