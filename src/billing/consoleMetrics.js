// Screen 8's numbers, counted from the samples in consoleData.js (pure functions, tested). In the app these come from
// the server; the page only formats them. "Paying" = Active, Overdue or Cancelling with a price (a plan set by hand is
// invoiced outside Stripe, so it isn't in MRR).
import { TODAY } from './format.js'

// plans in a fixed order, each with its series colour (index.css: --plan-1..4, graphite ramp, light and dark)
export const PLAN_ORDER = ['Growth', 'Visibility', 'Authority', 'Enterprise']
export const planColor = (plan) => `var(--plan-${PLAN_ORDER.indexOf(plan) + 1})`

const PAYING = ['Active', 'Overdue', 'Cancelling']
export const isPaying = (s) => PAYING.includes(s.state) && s.price != null
const inMonth = (iso, month) => Boolean(iso) && iso.slice(0, 7) === month
export const sum = (list, f = (x) => x) => list.reduce((n, x) => n + f(x), 0)

// this month, counted from the subscriptions
export function thisMonth(subs, today = TODAY) {
  const month = today.slice(0, 7)
  const paying = subs.filter(isPaying)
  const plans = Object.fromEntries(PLAN_ORDER.map((p) => [p, paying.filter((s) => s.plan === p).length]))
  const ended = subs.filter((s) => s.state === 'Ended' && inMonth(s.date, month))
  const fresh = paying.filter((s) => inMonth(s.started, month))
  return { month, plans, mrr: sum(paying, (s) => s.price), churned: ended.length, churnedMrr: sum(ended, (s) => s.price ?? 0), fresh: fresh.length, freshMrr: sum(fresh, (s) => s.price) }
}
// the stored months plus this one, each with its paying total and churn rate (accounts that ended ÷ paying a month before)
export function series(history, subs, today = TODAY) {
  const all = [...history, thisMonth(subs, today)].map((m) => ({ ...m, paying: sum(Object.values(m.plans)) }))
  return all.map((m, i) => ({ ...m, churnPct: i === 0 || !all[i - 1].paying ? 0 : (m.churned / all[i - 1].paying) * 100 }))
}
// the last n months of a series (3, 6 or 12)
export const lastMonths = (s, n) => s.slice(Math.max(0, s.length - n))

// the three numbers on the strip, with last month's for the change
export function kpis(s) {
  const now = s[s.length - 1]
  const prev = s[s.length - 2] ?? now
  return {
    mrr: now.mrr, mrrPrev: prev.mrr, mrrDeltaPct: prev.mrr ? ((now.mrr - prev.mrr) / prev.mrr) * 100 : 0,
    paying: now.paying, payingDelta: now.paying - prev.paying, fresh: now.fresh ?? 0,
    churnPct: now.churnPct, churnPrevPct: prev.churnPct, churnDeltaPts: now.churnPct - prev.churnPct, churned: now.churned,
  }
}
// this month's MRR movement: last month's MRR + new + expansion (net of downgrades) − churned = this month's
export function movement(s) {
  const now = s[s.length - 1]
  const start = (s[s.length - 2] ?? now).mrr
  const fresh = now.freshMrr ?? 0
  const churned = now.churnedMrr ?? 0
  return { start, fresh, churned, expansion: now.mrr - start - fresh + churned, end: now.mrr }
}

// whole percentages that add up to 100 (largest remainder)
export function shares(values) {
  const total = sum(values)
  if (!total) return values.map(() => 0)
  const raw = values.map((v) => (v / total) * 100)
  const out = raw.map(Math.floor)
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0])
  const rest = 100 - sum(out)
  for (let k = 0; k < rest; k++) out[order[k % order.length][1]] += 1
  return out
}
// paying accounts and MRR per plan
export function byPlan(subs) {
  const paying = subs.filter(isPaying)
  const rows = PLAN_ORDER.map((plan) => {
    const list = paying.filter((s) => s.plan === plan)
    const prices = list.map((s) => s.price)
    return { plan, count: list.length, mrr: sum(prices), low: prices.length ? Math.min(...prices) : null, high: prices.length ? Math.max(...prices) : null }
  })
  const pct = shares(rows.map((r) => r.count))
  const mrrPct = shares(rows.map((r) => r.mrr))
  return rows.map((r, i) => ({ ...r, pct: pct[i], mrrPct: mrrPct[i] }))
}
// per seller: live (paying) subscriptions, how many are overdue, MRR
export function bySeller(subs, sellers) {
  const total = sum(subs.filter(isPaying), (s) => s.price)
  return sellers.map((x) => {
    const mine = subs.filter((s) => s.seller === x.name)
    const paying = mine.filter(isPaying)
    const mrr = sum(paying, (s) => s.price)
    return { ...x, active: paying.length, overdue: mine.filter((s) => s.state === 'Overdue').length, mrr, mrrPct: total ? (mrr / total) * 100 : 0 }
  })
}

// "+8.7%", "−0.3 pts" (a true minus), "+2"
export const signed = (n, digits = 1, unit = '') => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}${unit}`
// "$80k", "$80.5k", "$950"
export const compactMoney = (n) => (Math.abs(n) >= 1000 ? `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace(/\.0$/, '')}k` : `$${n}`)
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
// "2026-11" → "Nov"; long: "November 2026"
export const monthLabel = (m, long = false) => (long ? `${MON_LONG[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}` : MON[+m.slice(5, 7) - 1])
