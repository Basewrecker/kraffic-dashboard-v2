// Trends' comparison hover card (owner, 2026-12-02: as Search Console's comparison hover; the app's
// scripts/mock-unit/trends-compare-hover.test.mjs, in the mock's shapes), compareHover.js periodsHover:
//   - the title is the hovered point's place in the shown period: "Week 4", "Day 6", "Month 2"; never "Week of …"
//   - one row per series shown, "<series>: <its OWN date for this point>" (weekly "week of Nov 15, 2026", daily
//     "Nov 15, 2026"), never the period's range; a series with no point there has no row (never a made-up value)
//   - the change (current − comparison, as shown) once, on the current row; none when equal
//   - the same order in every comparison mode (previous period, previous year, custom): current, comparison, the rest
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { granularityOf, ownDateText, periodsHover, periodsSeriesAt, termName, termsHover } from './compareHover.js'
import { comparedRange, earlierPoints, rangeOf } from '../../lib/trendsCompare.js'
import { interestOverTime } from '../../data/marketTrends.js'

const DAY = 86400000
const at = (iso) => Date.parse(`${iso}T12:00:00Z`)
const isoOf = (t) => new Date(t).toISOString().slice(0, 10)
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const RANGE = /\d{4}\s*[–-]\s*[A-Z]|\b[A-Z][a-z]{2} \d{1,2}\s*[–-]\s*[A-Z]?[a-z]{0,2}\s*\d/ // "Oct 18 – Nov 14", "2025 – Nov"
const TERM = 'leather belt'

// the chart's points for one term over `range` (step days apart, ending on range.to), values and `before` from fn(iso)
// as interestOverTime shapes them; `before` read `shift` days earlier
const pointsFor = (range, compared, step, fn) => {
  const n = Math.ceil(range.days / step)
  const shift = at(range.from) - at(compared.from)
  return Array.from({ length: n }, (_, i) => {
    const t = at(range.to) - (n - 1 - i) * step * DAY
    return { iso: isoOf(t), partial: false, values: { [TERM]: fn(isoOf(t)) }, before: { [TERM]: fn(isoOf(t - shift)) } }
  })
}
// what MarketTrends passes the chart for a comparison, then the card at index i
const cardFor = (points, range, compared, step, i, others = []) => {
  const earlier = { id: `earlier:${TERM}`, name: `${TERM}, some range`, term: TERM, color: 'var(--trend-1)', earlier: true, pts: earlierPoints(points, TERM, range, compared) }
  const lines = [{ id: TERM, name: TERM, color: 'var(--trend-1)', kind: 'term' }, ...others, earlier]
  return periodsHover({ granularity: granularityOf(step), index: i, series: periodsSeriesAt(lines, points, i, TERM) })
}

test('weekly, previous period: "Week 3"; each series its own week; equal values show no change', () => {
  const range = { from: '2026-10-26', to: '2026-11-22', days: 28 }
  const compared = comparedRange({ period: 'custom', from: range.from, to: range.to, against: 'previous' }, range.to)
  assert.deepEqual(compared, { from: '2026-09-28', to: '2026-10-25', days: 28 })
  // Nov 8 = 16, Nov 15 = 15, Oct 18 = 15, the rest 10 (the app's "↓1" case: the current week equals its compared week)
  const points = pointsFor(range, compared, 7, (d) => ({ '2026-11-08': 16, '2026-11-15': 15, '2026-10-18': 15 })[d] ?? 10)
  assert.equal(points.length, 4)
  const card = cardFor(points, range, compared, 7, 2)
  assert.equal(card.title, 'Week 3')
  assert.deepEqual(card.rows.map((r) => [r.label, r.value, r.delta]), [
    ['leather belt · week of Nov 15, 2026', 15, null],
    ['leather belt · week of Oct 18, 2026', 15, null],
  ])
})

test('the change: current − comparison, as shown (rounded), on the current row only; up, down, equal', () => {
  const base = (cur, was) => periodsHover({ granularity: 'week', index: 0, series: [
    { key: 'a', label: 'a', colour: 'c1', role: 'current', point: { at: at('2026-11-15'), value: cur } },
    { key: 'earlier:a', label: 'a', colour: 'c1', role: 'comparison', point: { at: at('2026-10-18'), value: was } },
    { key: 'b', label: 'b', colour: 'c2', role: 'other', point: { at: at('2026-11-15'), value: 40 } },
  ] }).rows
  assert.deepEqual(base(20, 15).map((r) => r.delta), [5, null, null], 'up 5, on the current row only')
  assert.deepEqual(base(10, 15).map((r) => r.delta), [-5, null, null], 'down 5')
  assert.deepEqual(base(15, 15).map((r) => r.delta), [null, null, null], 'equal: no arrow')
  assert.deepEqual(base(15.4, 14.6).map((r) => r.delta), [null, null, null], 'equal as shown (15 and 15): no arrow')
  assert.deepEqual(base(15, null).map((r) => r.delta), [null, null, null], 'no comparison value: no change')
  assert.deepEqual(base(10, 15).map((r) => r.key), ['a', 'earlier:a', 'b'], 'current, comparison, then the other terms')
})

test('daily, previous period: "Day 6" and each series’ own day', () => {
  const range = rangeOf({ period: '7d' }, '2026-11-18')
  const compared = comparedRange({ period: '7d', against: 'previous' }, '2026-11-18')
  const points = pointsFor(range, compared, 1, (d) => (d === '2026-11-17' ? 30 : d === '2026-11-10' ? 25 : 20))
  const card = cardFor(points, range, compared, 1, 5)
  assert.equal(card.title, 'Day 6')
  assert.deepEqual(card.rows.map((r) => [r.label, r.value, r.delta]), [
    ['leather belt · Nov 17, 2026', 30, 5],
    ['leather belt · Nov 10, 2026', 25, null],
  ])
})

test('previous year: the comparison row names last year’s own week (364 days back, so weekdays line up)', () => {
  const range = rangeOf({ period: '28d' }, '2026-11-22')
  const compared = comparedRange({ period: '28d', against: 'year' }, '2026-11-22')
  const points = pointsFor(range, compared, 7, (d) => (d === '2026-11-15' ? 15 : d === '2025-11-16' ? 12 : 10))
  const i = points.findIndex((p) => p.iso === '2026-11-15')
  const card = cardFor(points, range, compared, 7, i)
  assert.equal(card.title, `Week ${i + 1}`)
  assert.deepEqual(card.rows.map((r) => [r.label, r.value, r.delta]), [
    ['leather belt · week of Nov 15, 2026', 15, 3],
    ['leather belt · week of Nov 16, 2025', 12, null],
  ])
})

test('a point the comparison series doesn’t have shows no row for it (no made-up value)', () => {
  const points = [0, 1, 2, 3].map((k) => ({ iso: isoOf(at('2026-10-11') + k * 7 * DAY), values: { [TERM]: 12 } }))
  const earlier = { id: 'earlier', name: 'x', term: TERM, color: 'c', earlier: true,
    pts: [{ i: 0, at: at('2026-09-27'), value: 9 }, { i: 1, at: at('2026-10-04'), value: 12 }] }
  const lines = [{ id: TERM, name: TERM, color: 'c', kind: 'term' }, earlier]
  const first = periodsHover({ granularity: 'week', index: 0, series: periodsSeriesAt(lines, points, 0, TERM) })
  assert.deepEqual(first.rows.map((r) => [r.label, r.delta]), [['leather belt · week of Oct 11, 2026', 3], ['leather belt · week of Sep 27, 2026', null]])
  const last = periodsHover({ granularity: 'week', index: 3, series: periodsSeriesAt(lines, points, 3, TERM) })
  assert.equal(last.title, 'Week 4')
  assert.deepEqual(last.rows.map((r) => [r.label, r.delta]), [['leather belt · week of Nov 1, 2026', null]], 'no comparison row, no change')
})

test('the same layout in every mode, on the mock’s own data; never a range; monthly reads "Month N"', () => {
  const today = '2026-11-23'
  const terms = ['ceramide moisturizer', 'niacinamide serum']
  for (const value of [
    { period: '28d', against: 'previous' },
    { period: '12m', against: 'previous' },
    { period: '3m', against: 'year' },
    { period: 'custom', from: '2026-10-01', to: '2026-10-28', against: 'previous' },
    { period: 'custom', from: '2026-10-01', to: '2026-10-28', against: 'year' },
  ]) {
    const range = rangeOf(value, today), compared = comparedRange(value, today)
    const data = interestOverTime({ terms, range, compared })
    const pts = earlierPoints(data.points, terms[0], range, compared)
    // each earlier point is the shown point's date moved back by the compared distance, with the data's own value
    const back = value.against === 'year' ? 364 : range.days
    pts.forEach((p, i) => {
      assert.equal(isoOf(p.at), isoOf(at(data.points[i].iso) - back * DAY), `${JSON.stringify(value)} #${i}`)
      assert.equal(p.value, data.points[i].before[terms[0]])
    })
    const lines = [...terms.map((t) => ({ id: t, name: t, color: 'c', kind: 'term' })), { id: 'earlier', name: 'x', term: terms[0], color: 'c', earlier: true, pts }]
    const card = periodsHover({ granularity: granularityOf(data.step), index: 1, series: periodsSeriesAt(lines, data.points, 1, terms[0]) })
    assert.match(card.title, data.step === 7 ? /^Week 2$/ : /^Day 2$/, JSON.stringify(value))
    assert.deepEqual(card.rows.map((r) => r.role), ['current', 'comparison', 'other'], JSON.stringify(value))
    for (const r of card.rows) assert.doesNotMatch(r.label, RANGE, `${JSON.stringify(value)}: ${r.label}`)
  }
  const m = periodsHover({ granularity: 'month', index: 1, series: [{ key: 'a', label: 'a', colour: 'c', role: 'current', point: { at: at('2026-10-01'), value: 3 } }] })
  assert.deepEqual([m.title, m.rows[0].label], ['Month 2', 'a · Oct 2026'])
  assert.equal(ownDateText('day', at('2026-11-05')), 'Nov 5, 2026')
})

test('the card shows the rows as periodsHover writes them, wrapping (no truncate), one card for both modes', () => {
  const chart = read('./MarketChart.jsx')
  assert.match(chart, /periodsHover\(\{ granularity: granularityOf\(step\), index: hover\.i, series: periodsSeriesAt\(/)
  assert.match(chart, /label: r\.label, wrap: true/)
  assert.match(chart, /sort=\{!cmpCard\}/)
  assert.equal((chart.match(/<ChartHoverCard /g) || []).length, 1, 'one card')
  assert.match(chart, /strokeDasharray=\{`\$\{6 \* s\} \$\{4 \* s\}`\}/, 'the earlier period dashed (6 4)')
  assert.doesNotMatch(chart, /color-stone-400/, 'no grey compared line')
  const card = read('../../components/ui/ChartHoverCard.jsx')
  assert.match(card, /\$\{r\.wrap \? 'break-words' : 'truncate'\}/, 'a wrapping row never truncates')
  assert.match(card, /\{r\.label \?\? r\.name\}<\/span>/)
  assert.match(read('./MarketTrends.jsx'), /term: selected, color: selColor, earlier: true/)
})

// as the app's lib/trends-hover.js (owner, 2026-12-03)
test('comparing terms: a row per term, most first, with the change vs the point before; the brand by its display name', () => {
  const lines = [{ id: 'a', name: 'leather belt', color: 'c1' }, { id: 'b', name: 'finance of america', color: 'c2' }]
  const points = [{ values: { a: 10, b: 40 } }, { values: { a: 15.4, b: 40.2 } }, { values: { a: 12, b: null } }]
  assert.deepEqual(termsHover({ lines, points, index: 1, brand: 'Finance of America' }).map((r) => [r.id, r.label, r.value, r.change]),
    [['b', 'Finance of America', 40.2, undefined], ['a', 'leather belt', 15.4, 5]])
  assert.deepEqual(termsHover({ lines, points, index: 0 }).map((r) => r.change), [undefined, undefined]) // the first point has no point before
  assert.deepEqual(termsHover({ lines, points, index: 2 }).map((r) => [r.id, r.value, r.change]), [['a', 12, -3], ['b', null, undefined]])
  assert.equal(termsHover({ lines, points, index: 1 })[0].name, 'finance of america') // name stays the line's own
})

test('the brand’s display name in a comparison’s rows too; other terms as typed', () => {
  assert.equal(termName('  finance  of america ', 'Finance of America'), 'Finance of America')
  assert.equal(termName('leather belt', 'Finance of America'), 'leather belt')
  assert.equal(termName('leather belt', null), 'leather belt')
  const card = periodsHover({ granularity: 'week', index: 3, brand: 'Northfield', series: [
    { key: 'a', label: 'northfield', colour: 'c1', role: 'current', point: { at: Date.parse('2026-11-15T12:00:00Z'), value: 15 } },
    { key: 'earlier:a', label: 'northfield', colour: 'c1', role: 'comparison', point: { at: Date.parse('2026-10-18T12:00:00Z'), value: 18 } },
  ] })
  assert.equal(card.title, 'Week 4')
  assert.deepEqual(card.rows.map((r) => [r.label, r.value, r.delta]), [['Northfield · week of Nov 15, 2026', 15, -3], ['Northfield · week of Oct 18, 2026', 18, null]])
})
