import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ringTone } from './plan.js'

// the sidebar ring and Prompt Hub's pill: amber from 75%, red from 90%, as the Billing meters (owner, 2026-12-01)
test('the usage ring turns amber at 75% and red at 90%', () => {
  assert.equal(ringTone(0.74), 'ok')
  assert.equal(ringTone(0.75), 'warn')
  assert.equal(ringTone(0.89), 'warn')
  assert.equal(ringTone(0.9), 'full')
  assert.equal(ringTone(1), 'full')
})
