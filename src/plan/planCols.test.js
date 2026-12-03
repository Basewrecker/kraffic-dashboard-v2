import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planCols, withPreviewPlans, PLAN_ROW_GRID, LABEL_COL, PLAN_COL_MIN, alignedFrom, tableCols } from './planCols.js'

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
  assert.ok(cls.includes('justify-center'), 'a row with fewer cards than columns is centred')
  assert.match(css, /@media \(min-width: 1101px\) \{\s*\.plan-row \{ grid-template-columns: repeat\(var\(--plan-n\)/)
})

test('the cards sit over the compare table’s columns only where each plan’s column is 280px or more', () => {
  assert.equal(LABEL_COL, 260)
  assert.equal(PLAN_COL_MIN, 280)
  assert.deepEqual([1, 2, 3, 4].map(alignedFrom), [540, 820, 1100, 1380])
  for (const n of [1, 2, 3, 4]) {
    const rule = new RegExp(`@container plan-cards \\(min-width: ${alignedFrom(n)}px\\) \\{\\s*@media \\(min-width: 1101px\\) \\{\\s*\\.plan-row\\[data-per-row="${n}"\\] \\{ grid-template-columns: var\\(--plan-table-cols\\)`)
    assert.match(css, rule, `${n} plans`)
  }
  // the table and the aligned card row are the same columns
  assert.equal(tableCols(4), 'var(--plan-label, 260px) repeat(4, minmax(0, 1fr))')
})
