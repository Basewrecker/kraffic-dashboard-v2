import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planCols, withPreviewPlans } from './planCols.js'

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
