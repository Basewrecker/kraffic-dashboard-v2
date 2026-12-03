// Choose what to keep, step by step (owner, 2026-12-03): one flow for a downgrade AND an upgrade. Every step always
// shows (Prompts → Engines → Logins → Competitors), also when nothing is over its limit; a step with room can add to
// it right there (a competitor, an invite; prompts on an upgrade). Nothing is saved until the last button: the draft
// below lives in the page only, and `result(draft)` is what the last button hands back in one go.
// Pure rules only (no window, no data): the page and the app both call these. Tested in keepFlow.test.js.
//
// tabs      [{ kind, limit (null = no limit), count, items }] in STEPS' order; items as plan/keep.js describes them,
//           already in the pre-selection's order (keep.js `ranked`). pick: true forces the checkboxes (swap, restore)
// mode      'downgrade' | 'upgrade' (a plan change being made: the app's `direction`) · 'change' (a booked downgrade,
//           until the renewal) · 'swap' · 'restore' (after the change: one screen, as before)
// draft     { keep: { prompts: [id], engines: [id], logins: [id], competitors: [id] },
//             add:  { competitors: [{ domain, name }], logins: [{ email, role }], prompts: [{ text }] } }
import { lockedIds, toggle, withinLimit, word } from './keep.js'

export const STEPS = ['prompts', 'engines', 'logins', 'competitors']
export const ADD_KINDS = ['competitors', 'logins', 'prompts']
// the flows that walk every step with Continue; swap and restore stay one screen with one button
export const stepped = (mode) => ['downgrade', 'upgrade', 'change'].includes(mode)
const n = (x) => Number(x).toLocaleString('en-US')

export const emptyAdd = () => ({ competitors: [], logins: [], prompts: [] })
const limitOf = (tab) => tab.limit ?? null
// the step asks the client to choose (checkboxes): only when it holds more than the plan allows
export const startedOver = (tab) => !withinLimit(tab.items.length, limitOf(tab))
// what is ticked when the flow opens: everything within the limit, the first `limit` when over (the pre-selection)
export const startKeep = (tab) => tab.items.slice(0, startedOver(tab) ? tab.limit : tab.items.length).map((x) => x.id)
export function startDraft(tabs, start = null) {
  return {
    keep: Object.fromEntries(tabs.map((t) => [t.kind, [...(start?.keep?.[t.kind] ?? startKeep(t))]])),
    add: { ...emptyAdd(), ...Object.fromEntries(ADD_KINDS.map((k) => [k, [...(start?.add?.[k] ?? [])]])) },
  }
}

// a step's numbers: what counts toward the limit is what is kept plus what was added here
export function stepOf(tab, draft) {
  const added = draft.add[tab.kind]?.length ?? 0
  const count = (draft.keep[tab.kind]?.length ?? 0) + added
  const limit = limitOf(tab)
  return { kind: tab.kind, count, limit, added, ok: withinLimit(count, limit), over: limit == null ? 0 : Math.max(0, count - limit), room: limit == null ? Infinity : Math.max(0, limit - count), pick: tab.pick ?? startedOver(tab) }
}
export const allOk = (tabs, draft) => tabs.every((t) => stepOf(t, draft).ok)

// what can be added in the flow: a competitor and an invite on any plan change; prompts on an upgrade only. Engines
// are turned on in Tracking. Never on a step that opened over its limit (there the client is choosing what stays)
export const canAdd = (tab, mode) => stepped(mode) && !startedOver(tab) && tab.limit !== 0
  && (tab.kind === 'competitors' || tab.kind === 'logins' || (tab.kind === 'prompts' && mode === 'upgrade'))

// ---------------------------------------------------------------- the words
// the step's line. Over: what the plan includes and what to choose. Within: "You have 3 of 10. You can add 7 more."
export function stepLine(tab, draft, mode, { brand = null } = {}) {
  const s = stepOf(tab, draft)
  const have = tab.items.length
  const w = word(tab.kind, s.limit ?? have)
  if (mode === 'restore') return `Your plan has room for ${n(s.limit)} more ${w}. Choose up to ${n(s.limit)} to turn back on.`
  const lead = mode === 'swap' ? 'Your plan includes' : 'Your new plan includes'
  if (s.pick || mode === 'swap') {
    if (tab.kind === 'prompts') return `${lead} ${n(s.limit)} ${w}. You have ${n(have)}. Choose the ${n(s.limit)} to keep tracking.`
    if (tab.kind === 'engines') return `${lead} ${n(s.limit)} ${w}. Choose ${n(s.limit)} of your ${n(have)} engines.`
    if (tab.kind === 'competitors') return `${lead} ${n(s.limit)} ${w} per brand. ${brand ?? 'Your brand'} has ${n(have)}. Choose the ${n(s.limit)} to keep tracking.`
    const pending = tab.items.filter((m) => m.pending).length
    return `${lead} ${n(s.limit)} ${w}. Your team has ${n(have)}${pending ? ', counting pending invites' : ''}. Choose who keeps access.`
  }
  if (s.limit == null) return `You have ${n(s.count)}. Your new plan has no limit.`
  if (s.room > 0) return `You have ${n(s.count)} of ${n(s.limit)}. You can add ${n(s.room)} more.`
  return `You have ${n(s.count)} of ${n(s.limit)}. That’s all your new plan includes.`
}
// where to add when the step itself can't (muted, under the line); null when the step adds in place or has no room
export function addHint(tab, draft, mode) {
  if (!stepped(mode) || canAdd(tab, mode) || startedOver(tab) || stepOf(tab, draft).room < 1) return null
  if (tab.kind === 'engines') return 'Turn engines on in Tracking once the change is live.'
  if (tab.kind === 'prompts') return 'Add prompts in Prompt Hub once the change is live.'
  return null
}
// when what is added here happens: an upgrade after the payment, a downgrade on the day the change takes effect
export const inviteWhen = (mode, day) => (mode === 'upgrade' ? 'Invites are sent after payment.' : `Invites are sent on ${day}, when the change takes effect.`)
export const inviteTag = (mode, day) => (mode === 'upgrade' ? 'Sends after payment' : `Sends ${day}`)
export const addWhen = (mode, day) => (mode === 'upgrade' ? 'Tracked from the first sync after payment.' : `Tracked from ${day}, when the change takes effect.`)
// "2 competitors, 1 invite and 3 prompts": what the flow added, for the line on the next screen; null = nothing
export function addSummary(add = emptyAdd()) {
  const parts = [[add.competitors?.length ?? 0, 'competitor', 'competitors'], [add.logins?.length ?? 0, 'invite', 'invites'], [add.prompts?.length ?? 0, 'prompt', 'prompts']]
    .filter(([c]) => c > 0).map(([c, one, many]) => `${n(c)} ${c === 1 ? one : many}`)
  if (!parts.length) return null
  return parts.length < 2 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

// ---------------------------------------------------------------- moving through the steps
export const nextStep = (kinds, kind) => kinds[kinds.indexOf(kind) + 1] ?? null
export const prevStep = (kinds, kind) => kinds[kinds.indexOf(kind) - 1] ?? null
export const finalLabel = (mode) => ({ downgrade: 'Schedule change', upgrade: 'Continue to payment', change: 'Save choices', swap: 'Save', restore: 'Turn back on' }[mode] ?? 'Continue')
// the primary button: Continue to the next step; the last step (or a one-screen mode) carries the flow's last button
export const isLast = (kinds, kind, mode) => !stepped(mode) || nextStep(kinds, kind) == null
export const primaryLabel = (kinds, kind, mode) => (isLast(kinds, kind, mode) ? finalLabel(mode) : 'Continue')
const whyOf = (s) => `Choose ${n(s.limit)} or fewer ${word(s.kind, s.limit)} to continue.`
// why the button waits (null = it doesn't): Continue waits for this step; the last button for every step
export function blockedWhy(tabs, draft, kind, mode) {
  const kinds = tabs.map((t) => t.kind)
  const here = stepOf(tabs.find((t) => t.kind === kind), draft)
  if (!isLast(kinds, kind, mode)) return here.ok ? null : whyOf(here)
  const first = [here, ...tabs.map((t) => stepOf(t, draft))].find((s) => !s.ok)
  return first ? whyOf(first) : null
}

// ---------------------------------------------------------------- changing the draft (never in place)
const withKeep = (draft, kind, ids) => ({ ...draft, keep: { ...draft.keep, [kind]: ids } })
const withAdd = (draft, kind, list) => ({ ...draft, add: { ...draft.add, [kind]: list } })
export const toggleKeep = (draft, tab, id) => withKeep(draft, tab.kind, toggle(draft.keep[tab.kind], id, lockedIds(tab.kind, tab.items)))
export const setKeep = (draft, kind, ids) => withKeep(draft, kind, [...ids])
export const removeAdd = (draft, kind, index) => withAdd(draft, kind, draft.add[kind].filter((_, i) => i !== index))

// "https://www.Example.com/shop" → "example.com"
export const cleanDomain = (s) => String(s ?? '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '')
const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const full = (tab, s) => `Your new plan’s ${n(s.limit)} ${word(tab.kind, s.limit)} are all used.`
// each returns { draft, error }: error is the words under the field, and the draft is then unchanged
export function addCompetitor(draft, tab, input, { name = null, own = null } = {}) {
  const domain = cleanDomain(input)
  const s = stepOf(tab, draft)
  if (!domain || !DOMAIN.test(domain)) return { draft, error: 'Enter a domain, like example.com.' }
  if (own && cleanDomain(own) === domain) return { draft, error: 'That’s your own site.' }
  if (tab.items.some((c) => cleanDomain(c.domain) === domain) || draft.add.competitors.some((c) => c.domain === domain)) return { draft, error: 'That competitor is already on your list.' }
  if (s.room < 1) return { draft, error: full(tab, s) }
  return { draft: withAdd(draft, 'competitors', [...draft.add.competitors, { domain, name: name ?? domain }]), error: null }
}
export function addInvite(draft, tab, { email, role = 'member' } = {}) {
  const mail = String(email ?? '').trim().toLowerCase()
  const s = stepOf(tab, draft)
  if (!EMAIL.test(mail)) return { draft, error: 'Enter an email address, like sam@example.com.' }
  const there = tab.items.find((m) => String(m.email).toLowerCase() === mail)
  if (there) return { draft, error: there.pending ? 'That person already has a pending invite.' : 'That person is already on your team.' }
  if (draft.add.logins.some((m) => m.email === mail)) return { draft, error: 'You’ve already added that invite.' }
  if (s.room < 1) return { draft, error: full(tab, s) }
  return { draft: withAdd(draft, 'logins', [...draft.add.logins, { email: mail, role }]), error: null }
}
// one prompt per line; ones already tracked or added are left out, and only as many as the plan has room for go in.
// → { draft, added, error, note }: note says what was left out when some went in
export function addPrompts(draft, tab, text) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean)
  if (!lines.length) return { draft, added: 0, error: 'Type a prompt first.', note: null }
  const seen = new Set([...tab.items.map((p) => String(p.label).toLowerCase()), ...draft.add.prompts.map((p) => p.text.toLowerCase())])
  const fresh = []
  for (const l of lines) { if (!seen.has(l.toLowerCase())) { seen.add(l.toLowerCase()); fresh.push(l) } }
  const s = stepOf(tab, draft)
  if (!fresh.length) return { draft, added: 0, error: lines.length === 1 ? 'You already track that prompt.' : 'You already track those prompts.', note: null }
  if (s.room < 1) return { draft, added: 0, error: full(tab, s), note: null }
  const take = fresh.slice(0, s.room === Infinity ? fresh.length : s.room)
  const dup = lines.length - fresh.length
  const cut = fresh.length - take.length
  const note = [dup ? `${n(dup)} already tracked` : null, cut ? `${n(cut)} left out: no room on your new plan` : null].filter(Boolean).join(' · ') || null
  return { draft: withAdd(draft, 'prompts', [...draft.add.prompts, ...take.map((t) => ({ text: t }))]), added: take.length, error: null, note }
}
// the suggested competitors still worth showing: not tracked already, not added here
// The last button's save was refused. onFinish may reject with an error carrying `reason` (one plain sentence from
// the server); the line under the button then says that sentence, else the plain one. Either way nothing was changed.
export const failedWhy = (e) => (typeof e?.reason === 'string' && e.reason.trim() ? e.reason.trim() : true)
export const failedLine = (failed) => `${failed === true || !failed ? 'Couldn’t save your choices.' : failed} Nothing was changed.`
// A competitor row's count line: the string the data chose (`note`, e.g. "Named in 41 answers"), else "In N answers
// with you" from `together`, else nothing
export const countLine = (c) => (typeof c?.note === 'string' && c.note ? c.note
  : c?.together == null ? null : `In ${Number(c.together).toLocaleString('en-US')} ${c.together === 1 ? 'answer' : 'answers'} with you`)
export const suggestionsLeft = (suggestions, tab, draft) => (suggestions ?? []).filter((sg) => {
  const d = cleanDomain(sg.domain)
  return !tab.items.some((c) => cleanDomain(c.domain) === d) && !draft.add.competitors.some((c) => c.domain === d)
})

// what the last button hands back, in one object (the app saves it in one request). Abandoning the flow never gets here
export const result = (draft) => ({
  keep: Object.fromEntries(Object.entries(draft.keep).map(([k, ids]) => [k, [...ids]])),
  add: {
    competitors: draft.add.competitors.map((c) => ({ domain: c.domain, name: c.name })),
    logins: draft.add.logins.map((m) => ({ email: m.email, role: m.role })),
    prompts: draft.add.prompts.map((p) => ({ text: p.text })),
  },
})

// the Prompts table shows its Topic column only when some prompt has a topic (never a column of "—")
export const hasTopics = (list) => list.some((p) => Boolean(p.topic))
