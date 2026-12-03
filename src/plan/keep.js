// Choose what to keep (owner, 2026-12-02): on a downgrade that lowers a limit below what the account uses now, the
// client picks what stays active; the rest is paused (listed, greyed, "Paused: not in your plan"), never deleted.
// Pure rules only (no window, no data): the page code and the app's adapter both call these. Tested in keep.test.js.
//
// items, per kind (the shape data/keep.js builds from the mock's data; the app's adapter returns the same):
//   prompts      { id, label, topic, since (ISO: when tracking started), visibility (0–100, latest sync) }
//   engines      { id, label }                                  (the account's engines that are on, Tracking's order)
//   competitors  { id, label, domain, mentions, together, brand } (mentions: answers that named it, latest sync;
//                together: answers that named it AND the brand: "In N answers with you")
//   logins       { id, label, email, owner, lastActiveAt, pending }  (members and pending invites; lastActiveAt ms or null)
// the order of the steps everywhere (owner, 2026-12-03): Prompts → Engines → Logins → Competitors
export const KINDS = ['prompts', 'engines', 'logins', 'competitors']
export const KIND_WORDS = {
  prompts: ['prompt', 'prompts'],
  engines: ['engine', 'engines'],
  competitors: ['competitor', 'competitors'],
  logins: ['login', 'logins'],
}
export const word = (kind, n) => KIND_WORDS[kind][n === 1 ? 0 : 1]

// a plan's limits; null = no limit (Enterprise: custom, "500+" prompts, "All AI engines")
export const limitsOf = (plan) => ({
  prompts: plan.custom || plan.promptsPlus ? null : plan.prompts ?? null,
  engines: plan.custom ? null : plan.engines?.length ?? null,
  competitors: plan.competitors ?? null,
  logins: plan.logins ?? null,
})

export const withinLimit = (count, limit) => limit == null || count <= limit
export const overBy = (count, limit) => (limit == null ? 0 : Math.max(0, count - limit))
// the kinds whose count is over the plan's limit (the step's tabs, in this order); none = the step is skipped
export const overKinds = (items, limits) => KINDS.filter((k) => (items[k]?.length ?? 0) > 0 && !withinLimit(items[k].length, limits[k]))

const byLabel = (a, b) => String(a.label).localeCompare(String(b.label))
const time = (iso) => (iso ? Date.parse(iso) : Infinity)
// The pre-selection's order, per kind (the owner's rules):
//   prompts      the longest tracking history first (earliest `since`); a tie: higher visibility, then A→Z
//   engines      the new plan's listed order (its catalogue list); engines it doesn't list after, in Tracking's order
//   competitors  the most mentioned first; a tie A→Z
//   logins       the owner first, then the most recently active; never seen after them; pending invites last (they
//                count toward the limit: owner, 2026-12-02)
export function ranked(kind, list, plan = null) {
  const items = [...list]
  if (kind === 'prompts') return items.sort((a, b) => time(a.since) - time(b.since) || (b.visibility ?? 0) - (a.visibility ?? 0) || byLabel(a, b))
  if (kind === 'engines') {
    const order = (plan?.engines ?? []).map((e) => e.engine ?? e.id ?? (e.domain === 'perplexity.ai' ? 'perplexity' : null))
    const at = (e) => { const i = order.indexOf(e.id); return i === -1 ? order.length + list.indexOf(e) : i }
    return items.sort((a, b) => at(a) - at(b))
  }
  if (kind === 'competitors') return items.sort((a, b) => (b.mentions ?? 0) - (a.mentions ?? 0) || byLabel(a, b))
  if (kind === 'logins') return items.sort((a, b) => Number(Boolean(b.owner)) - Number(Boolean(a.owner)) || Number(Boolean(a.pending)) - Number(Boolean(b.pending)) || (b.lastActiveAt ?? -Infinity) - (a.lastActiveAt ?? -Infinity) || byLabel(a, b))
  return items
}
// what the step shows ticked when it opens, and what applies at the renewal if the client never confirms
export const preselect = (kind, list, plan, limit) => ranked(kind, list, plan).slice(0, limit ?? list.length).map((x) => x.id)
export const preselectAll = (items, plan, kinds = KINDS) => {
  const limits = limitsOf(plan)
  return Object.fromEntries(kinds.map((k) => [k, preselect(k, items[k] ?? [], plan, limits[k])]))
}

// the owner's login can't be unticked
export const lockedIds = (kind, list) => (kind === 'logins' ? list.filter((m) => m.owner).map((m) => m.id) : [])
// tick or untick one; a locked one stays ticked. Ticking past the limit is allowed (the counter says so and Continue
// waits): the client may tick a new one before unticking an old one
export function toggle(ids, id, locked = []) {
  if (ids.includes(id)) return locked.includes(id) ? ids : ids.filter((x) => x !== id)
  return [...ids, id]
}
// Continue: every tab within its limit
export const canContinue = (selection, limits, kinds) => kinds.every((k) => withinLimit((selection[k] ?? []).length, limits[k]))
// "Select top 10 by visibility": the highest visibility first; a tie, the longer history
export const topByVisibility = (list, n) => [...list].sort((a, b) => (b.visibility ?? 0) - (a.visibility ?? 0) || time(a.since) - time(b.since) || byLabel(a, b)).slice(0, n).map((x) => x.id)
// keep the locked ones in any shortcut's result (the owner's login)
export const withLocked = (ids, locked) => [...locked.filter((id) => !ids.includes(id)), ...ids]

// ---------------------------------------------------------------- after the change takes effect
// What counts as active: every item not paused (an item added after the change is active, within the limit).
export const pausedFrom = (list, keptIds) => list.filter((x) => !keptIds.includes(x.id)).map((x) => x.id)
export const activeCount = (list, paused) => list.filter((x) => !paused.includes(x.id)).length
// room left under the plan's limit for turning paused items back on
export const roomLeft = (list, paused, limit) => (limit == null ? Infinity : Math.max(0, limit - activeCount(list, paused)))
// turn one paused item back on: only within the limit → { paused, ok }
export function turnOn(list, paused, id, limit) {
  if (!paused.includes(id)) return { paused, ok: true }
  if (roomLeft(list, paused, limit) < 1) return { paused, ok: false }
  return { paused: paused.filter((x) => x !== id), ok: true }
}
// pause an active one (frees a place); the owner's login can't be paused
export const pause = (paused, id, locked = []) => (locked.includes(id) || paused.includes(id) ? paused : [...paused, id])
// swap: one paused item on, one active item off, in one move (the count never goes over the limit)
export function swap(paused, onId, offId, locked = []) {
  if (!paused.includes(onId) || paused.includes(offId) || locked.includes(offId)) return paused
  return [...paused.filter((x) => x !== onId), offId]
}
// set the active ones from a picker's selection (the "Choose what's active" step): everything else is paused
export const pausedFromSelection = (list, selected) => pausedFrom(list, selected)

// ---------------------------------------------------------------- upgrading later
// "Turn paused items back on": the paused items, in the same pre-selection order, up to the room the new plan gives
export const restorePreselect = (kind, pausedList, plan, room) => ranked(kind, pausedList, plan).slice(0, room === Infinity ? pausedList.length : room).map((x) => x.id)

// ---------------------------------------------------------------- the note on the data pages
// "Based on 10 active prompts" (owner, 2026-12-02): only while something is paused; engines are named only on a page
// whose numbers depend on the engines (withEngines) and only when an engine is paused. null = no note.
export function activeNote({ prompts = { active: 0, paused: 0 }, engines = { active: 0, paused: 0 } } = {}, { withEngines = false } = {}) {
  const p = prompts.paused > 0
  const e = withEngines && engines.paused > 0
  if (!p && !e) return null
  if (p && e) return `Based on ${prompts.active} active ${word('prompts', prompts.active)} and ${engines.active} ${word('engines', engines.active)}`
  if (p) return `Based on ${prompts.active} active ${word('prompts', prompts.active)}`
  return `Based on ${engines.active} active ${word('engines', engines.active)}`
}

// Pending invites count toward the logins limit; the ones left out of the choice are cancelled at the renewal and the
// owner can send them again later (owner, 2026-12-02). dropped: the pending invites in `list` not in `kept`
export const droppedInvites = (list, kept) => list.filter((m) => m.pending && !kept.includes(m.id)).length
export function inviteNote(dropped, day) {
  if (!dropped) return null
  return dropped === 1
    ? `Your extra pending invite is cancelled on ${day}. You can send it again later.`
    : `${dropped} extra pending invites are cancelled on ${day}. You can send them again later.`
}
