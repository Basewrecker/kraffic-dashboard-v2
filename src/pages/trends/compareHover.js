// The comparison hover card's text (owner, 2026-12-02: Search Console's comparison hover; as the app's MarketChart.jsx
// periodsHover, 380fe24b). Pure functions, so they can be tested; MarketChart renders what they return in the shared
// card (ui/ChartHoverCard), the card's look unchanged.
//   granularity 'week' | 'day' | 'month'; index the hovered point (0-based) within the shown (current) period;
//   series [{ key, label, colour, role: 'current' | 'comparison' | 'other', point: { at (its OWN date, ms), value } | null }]
// → { title: 'Week 4' | 'Day 6' | 'Month 2', rows: [{ key, label: '<series> · week of Nov 15, 2026', colour, value,
//     delta, role }] }: a series with no point here has no row (never a made-up value); the change (current − comparison,
//     as the values are shown, i.e. rounded) only on the current row, and none when they're equal; never a range.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const dayText = (t) => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` }

export const PERIOD_WORD = { week: 'Week', day: 'Day', month: 'Month' }
export function ownDateText(granularity, at) {
  const d = new Date(at)
  if (granularity === 'month') return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`
  return granularity === 'week' ? `week of ${dayText(at)}` : dayText(at)
}
// a term as the card names it (as the app's lib/trends-hover.js termName, owner 2026-12-03): the brand's display name
// when the term is the brand's own name in any letter case ("finance of america" → "Finance of America"), else the term
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
export function termName(term, brand) {
  const b = clean(brand)
  return b && clean(term).toLowerCase() === b.toLowerCase() ? b : String(term ?? '')
}

// Comparing search terms (every line covers the same dates; as the app's trendsHover 'terms' mode): one row per term,
// most first, with its value and its change vs the point before (as shown, i.e. rounded; none when equal or at the
// first point). lines: MarketChart's series [{ id, name, color }], points [{ values }].
// → [{ id, name (the line's own), label (the text shown), color, value, change }]
export function termsHover({ lines, points, index, brand = null }) {
  const at = points?.[index]
  if (!at) return []
  const before = index > 0 ? points[index - 1] : null
  return (lines || []).map((l) => {
    const value = at.values?.[l.id] ?? null
    const was = before?.values?.[l.id] ?? null
    const d = value != null && was != null ? Math.round(value) - Math.round(was) : 0
    return { id: l.id, name: l.name, label: termName(l.name, brand), color: l.color, value, change: d || undefined }
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
}

export function periodsHover({ granularity, index, series, brand = null }) {
  const shown = (series || []).filter((s) => s?.point && Number.isFinite(s.point.at))
  const cur = shown.find((s) => s.role === 'current')
  const was = shown.find((s) => s.role === 'comparison')
  const delta = cur && was && cur.point.value != null && was.point.value != null
    ? Math.round(cur.point.value) - Math.round(was.point.value)
    : null
  const rank = (s) => (s.role === 'current' ? 0 : s.role === 'comparison' ? 1 : 2)
  const rows = shown
    .map((s, k) => [s, k])
    .sort(([a, i], [b, j]) => rank(a) - rank(b) || (rank(a) === 2 ? (b.point.value ?? -1) - (a.point.value ?? -1) : 0) || i - j)
    .map(([s]) => ({
      key: s.key,
      label: `${termName(s.label, brand)} · ${ownDateText(granularity, s.point.at)}`,
      colour: s.colour,
      value: s.point.value ?? null,
      delta: s.role === 'current' && delta ? delta : null,
      role: s.role,
    }))
  return { title: `${PERIOD_WORD[granularity] || 'Week'} ${index + 1}`, rows }
}

// what periodsHover needs from the chart's lines at index i (the mock's shapes: lines are MarketChart's series
// [{ id, name, color, kind }], points interestOverTime()'s [{ iso, values }]; the earlier period's line is
// { id, name, term, color, earlier: true, pts: [{ i, at, value }] } from lib/trendsCompare.js earlierPoints, its points
// carrying their own dates): the selected term is the current series, the earlier period the comparison, the other
// terms 'other'
const dayMs = (iso) => Date.parse(`${iso}T12:00:00Z`)
export function periodsSeriesAt(lines, points, i, selected) {
  return (lines || []).map((l) => {
    const p = l.earlier
      ? (l.pts || []).find((q) => q.i === i) ?? null
      : points?.[i] ? { at: dayMs(points[i].iso), value: points[i].values?.[l.id] ?? null } : null
    const role = l.earlier ? 'comparison' : l.id === selected ? 'current' : 'other'
    return { key: l.id, label: l.earlier ? l.term ?? l.name : l.name, colour: l.color, role, name: l.name,
      point: p && p.at != null ? { at: p.at, value: p.value ?? null } : null }
  })
}

// the chart's step in days → the card's word for a point (the mock has days up to 3 months, weeks beyond)
export const granularityOf = (stepDays) => (stepDays >= 6 && stepDays <= 8 ? 'week' : stepDays < 2 ? 'day' : 'month')
