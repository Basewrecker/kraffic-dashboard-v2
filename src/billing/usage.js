// The Billing tab's usage numbers (Walbox round): pure helpers, no data of their own, so they are tested
// (usage.test.js). The tab feeds them the sample data (billing/state.js, data/mock.js).

// Whole-number shares that add up to exactly 100 (largest remainder), in the order given
export function percents(counts) {
  const total = counts.reduce((s, n) => s + n, 0)
  if (!total) return counts.map(() => 0)
  const raw = counts.map((n) => (n / total) * 100)
  const out = raw.map(Math.floor)
  let left = 100 - out.reduce((s, n) => s + n, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, z) => z[0] - a[0])
  for (const [, i] of order) { if (left <= 0) break; out[i] += 1; left -= 1 }
  return out
}

// counts scaled so they add up to `total` (largest remainder): a preview's usage (?usage=warn) is a made-up total, and
// the split must still add up to the number shown above it
export function scaleTo(counts, total) {
  const sum = counts.reduce((s, n) => s + n, 0)
  if (!sum || sum === total) return [...counts]
  const raw = counts.map((n) => (n / sum) * total)
  const out = raw.map(Math.floor)
  let left = total - out.reduce((s, n) => s + n, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, z) => z[0] - a[0])
  for (const [, i] of order) { if (left <= 0) break; out[i] += 1; left -= 1 }
  return out
}

// How the prompts split across topics: the `top` biggest topics by count (ties keep the name order), the rest in one
// "Other" group that names how many topics it holds. → [{ label, count, pct, other?, topics? }]
export function topicSplit(categories, { top = 4, total = null } = {}) {
  const by = new Map()
  for (const c of categories) by.set(c || 'Uncategorized', (by.get(c || 'Uncategorized') ?? 0) + 1)
  const all = [...by.entries()].sort((a, z) => z[1] - a[1] || a[0].localeCompare(z[0]))
  const head = all.slice(0, top)
  const tail = all.slice(top)
  const groups = head.map(([label, count]) => ({ label, count }))
  if (tail.length === 1) groups.push({ label: tail[0][0], count: tail[0][1] })
  else if (tail.length > 1) groups.push({ label: 'Other', count: tail.reduce((s, [, n]) => s + n, 0), other: true, topics: tail.map(([l]) => l) })
  const counts = total == null ? groups.map((g) => g.count) : scaleTo(groups.map((g) => g.count), total)
  const pct = percents(counts)
  return groups.map((g, i) => ({ ...g, count: counts[i], pct: pct[i] }))
}

// every topic with its count, biggest first (the Usage tab's full list)
export function topicCounts(categories, total = null) {
  const s = topicSplit(categories, { top: Infinity })
  if (total == null) return s
  const counts = scaleTo(s.map((t) => t.count), total)
  const pct = percents(counts)
  return s.map((t, i) => ({ ...t, count: counts[i], pct: pct[i] }))
}

// the change this month: this month's count minus last month's (history oldest first, `now` replaces the last entry)
export function monthDelta(history, key, now) {
  if (history.length < 2) return 0
  return now - history[history.length - 2][key]
}

// since when the account is on this plan: the newest plan event that moved it to `planName` (activity newest first)
export function planSince(activity, planName) {
  return activity.find((a) => a.kind === 'plan' && a.to === planName)?.date ?? null
}

// running totals: [2000, 2000, 3500] → [2000, 4000, 7500]
export const cumulative = (xs) => xs.reduce((out, x) => [...out, (out.at(-1) ?? 0) + x], [])
