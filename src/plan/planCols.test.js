import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planCols, withPreviewPlans, PLAN_ROW_GRID } from './planCols.js'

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
  assert.ok(cls.includes('min-[1101px]:grid-cols-[repeat(var(--plan-cols),minmax(0,1fr))]'))
})
