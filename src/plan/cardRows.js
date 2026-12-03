// A plan card's "This includes" (owner, 2026-12-03, the alignment pass; the app's lib/plans-display.js cardItems): the
// same rows in the same order on every card: (prompts,) competitors, logins, refresh, AI engines. A row the plan has no
// value for stays in its place, muted, as "—" with the row's name (missing: true), so the same row sits at the same
// height on every card. The review call ("Monthly scorecard", "Bi-weekly call") comes after them, only on the plans
// that have one.
//   prompts: true where the price is the card's big number (billing live): prompts is then the first row on every card;
//   false: the prompts are every card's big number and no card has the row.
// Each row: { id, key, rest } (key in medium weight before rest), { id: 'engines', key, rest, engines } or
// { id, key: '', rest: '—', missing: true, name }.
export const CARD_FIXED = ['prompts', 'competitors', 'logins', 'refresh', 'engines']
const NAME = { prompts: 'Prompts', competitors: 'Competitors', logins: 'Logins', refresh: 'Refresh', engines: 'AI engines' }
const missing = (id) => ({ id, key: '', rest: '—', missing: true, name: NAME[id] })
// a number, or null for a plan whose limit is agreed with us ("Custom"); undefined: the plan has no such row
const count = (id, v, one, many) => (v === undefined ? missing(id) : v == null ? { id, key: 'Custom', rest: ` ${many}` } : { id, key: String(v), rest: ` ${v === 1 ? one : many}` })
const split = (s) => { const [first, ...rest] = String(s).trim().split(/\s+/); return { key: first, rest: rest.length ? ` ${rest.join(' ')}` : '' } }

export function cardRows(plan, { prompts = false } = {}) {
  const rows = []
  if (prompts) rows.push(plan.prompts == null ? missing('prompts') : { id: 'prompts', key: `${plan.prompts}${plan.promptsPlus ? '+' : ''}`, rest: ' prompts' })
  rows.push(count('competitors', plan.competitors, 'competitor', 'competitors'))
  rows.push(count('logins', plan.logins, 'login', 'logins'))
  rows.push(plan.refresh ? { id: 'refresh', ...split(plan.refresh) } : missing('refresh'))
  rows.push(plan.engines?.length && plan.enginesLabel ? { id: 'engines', ...split(plan.enginesLabel), engines: plan.engines } : missing('engines'))
  if (plan.call) rows.push({ id: 'review', key: plan.call, rest: '' })
  return rows
}
// the rows the card row needs under "This includes:": the longest list of the tab (the cards share their rows)
export const itemRowCount = (plans, opts) => Math.max(1, ...plans.map((p) => cardRows(p, opts).length))
// the card's parts above its list: name, number, divider, (the note slot,) button, "This includes:"
export const cardRowCount = (plans, { slot = true, ...opts } = {}) => (slot ? 6 : 5) + itemRowCount(plans, opts)
