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

// Billing page rebuild (owner, 2026-11-29): "Colour with meaning only … Green = paid / under limit, amber = 75–90% of
// a limit, red = failed / 90%+". The one rule every Billing meter, table and tooltip reads: a share of a limit →
// 'ok' (under 75%: neutral ink since round 7, owner: "No green meters"; it was green) · 'warn' (75% to under 90%: amber) · 'full' (90% and over: red). No limit, or nothing
// used: 'ok'. Whole counts are compared as counts (used × 100 against limit × 75 / 90), so 9 of 10 is exactly 90%.
export function limitTone(used, limit) {
  if (!limit || !(used > 0)) return 'ok'
  if (used * 100 >= limit * 90) return 'full'
  if (used * 100 >= limit * 75) return 'warn'
  return 'ok'
}
// one meter's numbers: what a client sees in use (never above the limit), what is left, the share and its tone
export function meterOf(used, limit) {
  const shown = limit == null ? used : Math.min(used, limit)
  return { used: shown, limit, left: limit == null ? null : Math.max(0, limit - shown), pct: limit ? shown / limit : 0, tone: limitTone(shown, limit) }
}
// each topic's prompts in each month: the month's total split by the topics' shares today (largest remainder, so every
// month adds up to its total). → one array per topic, in the topics' order, a count per month
export function topicMonths(counts, totals) {
  const byMonth = totals.map((t) => scaleTo(counts, t))
  return counts.map((_, i) => byMonth.map((m) => m[i]))
}
// an invoice's month, 'YYYY-MM'; the invoices of each month, oldest first within it
export function invoicesByMonth(invoices) {
  const by = {}
  for (const inv of [...invoices].reverse()) (by[inv.date.slice(0, 7)] ??= []).push(inv)
  return by
}
// what was collected: the sum of the paid invoices, to the cent
export const paidTotal = (invoices) => Math.round(invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.amount * 100, 0)) / 100
