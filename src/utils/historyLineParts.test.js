// Run with: npm test. Visibility history (as the app, owner, 2026-11-30): two points are a line; a real missing week or
// month between two with values is bridged with a dashed segment (Reports and the Overview); one point alone is a dot.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BRIDGE_DASH, lineParts } from './historyChart.js'
import { getHistory } from '../data/mock.js'
import { engineGaps, setNoResult } from '../data/brandViews.js'

const CHART = readFileSync(new URL('../components/dashboard/VisibilityHistory.jsx', import.meta.url), 'utf8')

test('two consecutive points draw ONE line between them (no minimum number of points)', () => {
  const weeks = [{ you: 41, rival: 18 }, { you: 46, rival: 12 }]
  assert.deepEqual(lineParts(weeks, 'you'), { solid: [[0, 1]], dashed: [], dot: null })
  assert.deepEqual(lineParts(weeks, 'rival'), { solid: [[0, 1]], dashed: [], dot: null })
  assert.deepEqual(lineParts([{ you: 1 }, { you: 2 }, { you: 3 }], 'you').solid, [[0, 1], [1, 2]])
  // 0 is a value (a real scan that found nothing), not a missing bucket
  assert.deepEqual(lineParts([{ you: 0 }, { you: 5 }], 'you').solid, [[0, 1]])
})

test('a missing week between two with values is bridged with a DASHED segment; nothing before the first or after the last', () => {
  assert.deepEqual(lineParts([{ you: 50 }, { you: null }, { you: null }, {}, { you: 46 }, { you: 47 }], 'you'), { solid: [[4, 5]], dashed: [[0, 4]], dot: null })
  assert.deepEqual(lineParts([{}, { you: 3 }, {}, { you: 4 }, {}], 'you'), { solid: [], dashed: [[1, 3]], dot: null })
})

test('a single point is a dot, no line', () => {
  assert.deepEqual(lineParts([{}, { you: 46 }, {}], 'you'), { solid: [], dashed: [], dot: 1 })
  assert.deepEqual(lineParts([{}, {}], 'you'), { solid: [], dashed: [], dot: null })
  assert.deepEqual(lineParts(null, 'you'), { solid: [], dashed: [], dot: null })
})

test('getHistory bridges a failed scan: Gemini\'s Sep 7 is a gap, the two weeks either side are joined by a bridge key', () => {
  setNoResult([])
  try {
    const h = getHistory({ granularity: 'weekly', range: 'all', gaps: engineGaps('gemini') })
    const at = h.points.findIndex((p) => p.iso === '2026-09-07')
    assert.ok(at > 0 && at < h.points.length - 1, 'Sep 7 is inside the range')
    const g = h.bridges.find((b) => b.series === 'northfield')
    assert.ok(g, 'the brand has a bridge')
    assert.equal(h.points[at - 1][g.key], h.points[at - 1].northfield)
    assert.equal(h.points[at + 1][g.key], h.points[at + 1].northfield)
    assert.equal(h.points[at][g.key], undefined, 'the bridge key is set on the two sides only')
    // no gaps, no bridges
    assert.deepEqual(getHistory({ granularity: 'weekly', range: 'all' }).bridges, [])
  } finally {
    setNoResult(undefined)
  }
})

test('the chart draws the bridges in every view, dashed, and its own line never joins across a gap by itself', () => {
  assert.equal(BRIDGE_DASH, '4 4')
  assert.match(CHART, /\{bridges\.filter\(\(g\) => series\.some\(\(s\) => s\.key === g\.series\)\)\.map/)
  assert.doesNotMatch(CHART, /\(compact \? bridges : \[\]\)/)
  assert.match(CHART, /strokeDasharray=\{BRIDGE_DASH\}/)
  const own = CHART.slice(CHART.indexOf('<Line key={s.key} type={curve} dataKey={s.key} name={s.label}'))
  assert.doesNotMatch(own.slice(0, own.indexOf('</Line>')), /connectNulls/)
})
