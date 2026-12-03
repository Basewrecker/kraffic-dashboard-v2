// Comments: the pure rules (no DOM, no React), so they can be tested and ported as they are.
//   placePopover    where the comment popover sits: under its anchor (above when there is no room), inside the window
//   mentions        "@[Harsh Mehta](u2)" in a stored body ↔ the text you type; the @query under the caret; who matches
//   filters         Open / Resolved / Mine, and the counts
//   versions        a thread belongs to the report version it was written on; a re-run leaves it there, with a note
//   textOffsets     a quote's place in an element's text, mapped back to its text nodes (the highlight's range)
//   when            "Today, 4:10 PM" · "Yesterday, 9:00 AM" · "Oct 27"

// ---- the popover ------------------------------------------------------------------------------------------------------
// Where the comment popover sits (owner, 2026-12-03: "a small popover appears right next to it … follows the selection
// on scroll"). rects: the anchor's boxes on screen, top to bottom [{ left, top, right, bottom }] (a selection's lines, a
// cell, a chart point). Under the last line, from that line's left edge; above the first line when there is no room
// under it and there is above; always inside the window. hidden: the anchor has scrolled out of the window.
export function placePopover(rects, size, view, { gap = 8, pad = 8 } = {}) {
  const list = (rects ?? []).filter((r) => r && r.right - r.left > 0 && r.bottom - r.top > 0)
  if (!list.length) return null
  const top = Math.min(...list.map((r) => r.top))
  const bottom = Math.max(...list.map((r) => r.bottom))
  const last = list.filter((r) => r.bottom === bottom).sort((p, q) => p.left - q.left)[0]
  const x = Math.round(Math.max(pad, Math.min(last.left, view.w - size.w - pad)))
  const fitsBelow = bottom + gap + size.h <= view.h - pad
  const fitsAbove = top - gap - size.h >= pad
  const side = fitsBelow || !fitsAbove ? 'below' : 'above'
  const y = side === 'below' ? Math.max(pad, Math.min(bottom + gap, view.h - size.h - pad)) : top - gap - size.h
  return { x, y: Math.round(y), side, hidden: bottom < 0 || top > view.h }
}

// ---- mentions ---------------------------------------------------------------------------------------------------------
const TOKEN = /@\[([^\]]+)\]\(([^)\s]+)\)/g
// a stored body → [{ text } | { mention: { id, name } }]
export function parseMentions(body) {
  const out = []
  let last = 0
  for (const m of String(body ?? '').matchAll(TOKEN)) {
    if (m.index > last) out.push({ text: body.slice(last, m.index) })
    out.push({ mention: { id: m[2], name: m[1] } })
    last = m.index + m[0].length
  }
  if (last < String(body ?? '').length) out.push({ text: body.slice(last) })
  return out
}
// the ids mentioned in a stored body, once each, in order
export const mentionIds = (body) => [...new Set(parseMentions(body).filter((p) => p.mention).map((p) => p.mention.id))]
// a stored body as plain text ("@Harsh Mehta can you check this?"), for editing, previews and emails
export const plainBody = (body) => parseMentions(body).map((p) => (p.mention ? `@${p.mention.name}` : p.text)).join('')
// the text you typed + the people you picked from the list → a stored body. "@Name" becomes a mention only for a person
// you picked (a typed "@Harsh" that you didn't pick stays text); longer names first, so "@Ana Ruiz" isn't read as "@Ana".
export function serializeMentions(text, picked = []) {
  let out = String(text ?? '')
  const people = [...new Map(picked.map((p) => [p.id, p])).values()].sort((a, b) => b.name.length - a.name.length)
  for (const p of people) {
    const esc = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    out = out.replace(new RegExp(`(^|[^\\w\\]])@${esc}(?![\\w])`, 'g'), (_, pre) => `${pre}@[${p.name}](${p.id})`)
  }
  return out.trim()
}
// the "@query" being typed just before the caret, or null: "@" at the start or after a space, then letters (a space is
// allowed once the query has a letter, so "@harsh m" still matches Harsh Mehta), at most 30 characters
export function mentionQuery(text, caret = String(text ?? '').length) {
  const before = String(text ?? '').slice(0, caret)
  const m = before.match(/(^|\s)@([^\s@][^@\n]{0,29}|)$/)
  if (!m) return null
  const query = m[2]
  if (query.split(/\s+/).length > 2) return null // past a first and last name: not a mention any more
  return { start: before.length - query.length - 1, query }
}
// the people who match a query: a word of the name or the email starts with it (case-insensitive); the signed-in user
// last; pending invites after the active people
export function matchMembers(members, query, { meId = null, limit = 6 } = {}) {
  const q = String(query ?? '').trim().toLowerCase()
  const hit = (m) => !q || [m.name, ...(m.name || '').split(/\s+/), m.email].some((w) => String(w || '').toLowerCase().startsWith(q))
  const rank = (m) => (m.id === meId ? 2 : m.status === 'pending' ? 1 : 0)
  return members.filter(hit).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, limit)
}
// put a picked person in place of the @query: returns the new text and where the caret goes
export function insertMention(text, q, person) {
  const s = String(text ?? '')
  const end = q.start + 1 + q.query.length
  const after = s.slice(end)
  const ins = `@${person.name}${after.startsWith(' ') ? '' : ' '}`
  return { text: s.slice(0, q.start) + ins + after, caret: q.start + ins.length }
}

// ---- filters ----------------------------------------------------------------------------------------------------------
// Mine: threads you started, replied to, or were mentioned in
export const involves = (t, meId) => t.comments.some((c) => c.authorId === meId || mentionIds(c.body).includes(meId))
export function filterThreads(threads, filter, meId) {
  if (filter === 'resolved') return threads.filter((t) => t.status === 'resolved')
  if (filter === 'mine') return threads.filter((t) => involves(t, meId))
  return threads.filter((t) => t.status !== 'resolved')
}
export const counts = (threads, meId) => ({ open: filterThreads(threads, 'open').length, resolved: filterThreads(threads, 'resolved').length, mine: filterThreads(threads, 'mine', meId).length })
// a thread's comments, oldest first; the newest activity, for sorting the panel (newest first)
export const lastActivity = (t) => t.comments.reduce((a, c) => ((c.editedAt ?? c.createdAt) > a ? c.editedAt ?? c.createdAt : a), t.resolvedAt ?? '')
// the panel's order: by place on the page (the anchor's order), else newest activity
export const byPlace = (order) => (a, b) => (order[a.id] ?? 1e9) - (order[b.id] ?? 1e9) || lastActivity(b).localeCompare(lastActivity(a))

// ---- versions ---------------------------------------------------------------------------------------------------------
// versions: the report's versions, newest first [{ id, label }]. viewing: the version on screen (null: the newest).
// Returns the threads on the version shown, and a note for threads that sit on another version:
//   viewingOld  you're on an older version ("This report was re-run on {latest}. These comments are on the {this} version.")
//   elsewhere   [{ version, label, count }]: open threads kept on other versions (shown as a line with "Open that version")
// the version on screen: the page's `version` prop, else the store's field, else the address's ?version= (the mock)
export const onScreen = (prop, stored, url) => prop ?? stored ?? url ?? null
export function versionView(threads, versions, viewing = null) {
  const latest = versions[0] ?? null
  const shownId = viewing && versions.some((v) => v.id === viewing) ? viewing : latest?.id ?? null
  const shown = versions.find((v) => v.id === shownId) ?? null
  const here = threads.filter((t) => !t.version || t.version === shownId)
  const other = new Map()
  for (const t of threads) {
    if (!t.version || t.version === shownId || t.status === 'resolved') continue
    other.set(t.version, (other.get(t.version) ?? 0) + 1)
  }
  const elsewhere = versions.filter((v) => other.has(v.id)).map((v) => ({ version: v.id, label: v.label, count: other.get(v.id) }))
  const viewingOld = !!(latest && shown && shown.id !== latest.id)
  // the threads on the other versions (any status), newest version first: the panel lists them under the page's own,
  // where they can be replied to and resolved (no new ones there)
  // newer: the version is later than the one on screen (a teammate's page came from a later sync). A thread whose version
  // isn't in the list at all is kept too, last, as "another version" (label null, newer null).
  const at = versions.findIndex((v) => v.id === shownId)
  const known = new Set(versions.map((v) => v.id))
  const stray = [...new Set(threads.filter((t) => t.version && !known.has(t.version)).map((t) => t.version))]
  const others = [...versions.map((v, i) => ({ version: v.id, label: v.label, newer: i < at })), ...stray.map((id) => ({ version: id, label: null, newer: null }))]
    .filter((g) => g.version !== shownId).map((g) => ({ ...g, threads: threads.filter((t) => t.version === g.version) })).filter((g) => g.threads.length)
  return { latest, shown, here, elsewhere, others, viewingOld, note: viewingOld ? `This report was re-run on ${latest.label}. These comments are on the ${shown.label} version.` : null }
}

// ---- text anchors -----------------------------------------------------------------------------------------------------
// the n-th place (0-based) a quote appears in a text, or -1. Whitespace runs match any whitespace run, so a quote taken
// across a line break or two cells still finds its place.
export function findQuote(text, quote, occurrence = 0) {
  const q = String(quote ?? '').trim()
  if (!q) return { start: -1, end: -1 }
  const re = new RegExp(q.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'g')
  let m, n = 0
  while ((m = re.exec(String(text ?? '')))) {
    if (n === occurrence) return { start: m.index, end: m.index + m[0].length }
    n++
    re.lastIndex = m.index + 1
  }
  return { start: -1, end: -1 }
}
// which occurrence of a quote starts at a given offset (for a new selection: the quote + its occurrence is the anchor)
export function occurrenceAt(text, quote, start) {
  for (let n = 0; ; n++) {
    const hit = findQuote(text, quote, n)
    if (hit.start < 0 || hit.start >= start) return n
  }
}
// global offsets in a concatenated text → { node, offset } for each end, given each text node's length in order
export function mapOffsets(lengths, start, end) {
  let acc = 0, a = null, b = null
  for (let i = 0; i < lengths.length; i++) {
    const next = acc + lengths[i]
    if (a == null && start < next) a = { node: i, offset: start - acc }
    if (b == null && end <= next) { b = { node: i, offset: end - acc }; break }
    acc = next
  }
  return a && b ? { start: a, end: b } : null
}

// ---- dates ------------------------------------------------------------------------------------------------------------
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// zone: an IANA time zone ('UTC', 'Asia/Kolkata'); none: the viewer's own (the app). The mock passes 'UTC' so its fixed
// clock reads the same on every machine (data/commentsStore.js commentsZone).
export function when(iso, now, zone) {
  const d = new Date(iso), n = new Date(now)
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: zone || undefined, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
  const at = (x) => Object.fromEntries(fmt.formatToParts(x).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]))
  const a = at(d), z = at(n)
  const day = (x) => Date.UTC(x.year, x.month - 1, x.day)
  const diff = Math.round((day(z) - day(a)) / 864e5)
  const time = `${a.hour % 12 || 12}:${String(a.minute).padStart(2, '0')} ${a.hour < 12 ? 'AM' : 'PM'}`
  if (diff === 0) {
    const mins = Math.round((n - d) / 6e4)
    return mins < 1 ? 'Just now' : mins < 60 ? `${mins} min ago` : `Today, ${time}`
  }
  if (diff === 1) return `Yesterday, ${time}`
  return `${MO[a.month - 1]} ${a.day}${a.year === z.year ? '' : `, ${a.year}`}`
}
// "Alex Morgan" → AM
export const initialsOf = (name = '') => { const w = String(name).trim().split(/\s+/).filter(Boolean); return w.length ? (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase() : '?' }
// "Harsh Mehta, Jordan Lee and Priya Shah"
export const namesLine = (names) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

// ---- who hears about it -----------------------------------------------------------------------------------------------
// The people the @ list offers: active team members. A pending invite can be mentioned only once mentions also email
// (it reaches them by email only).
export const mentionable = (people, { email = false } = {}) => people.filter((p) => email || p.status !== 'pending')
// The line a posted comment or reply shows ("Reply added. Harsh Mehta gets a notification.").
//   mentioned  the people @mentioned (never you)        starter  who started the thread, for a reply to someone else's
//   email      mentions also send an email (off in v1: the bell only). A reply's notification is the bell only, always.
// notifies false (the store: nothing is sent yet, no bell and no email): the verb alone.
export function notifyLine(verb, { mentioned = [], starter = null, email = false, notifies = true } = {}) {
  if (!notifies) return verb
  const active = mentioned.filter((p) => p.status !== 'pending')
  const pending = email ? mentioned.filter((p) => p.status === 'pending') : []
  const replyTo = starter && starter.status !== 'pending' && !mentioned.some((p) => p.id === starter.id) ? [starter] : []
  const says = (ps, what) => (ps.length ? `${namesLine(ps.map((p) => p.name))} ${ps.length === 1 ? 'gets' : 'get'} ${what}` : null)
  const parts = (email
    ? [says(active, 'a notification and an email'), says(replyTo, 'a notification'), says(pending, 'an email (invite pending)')]
    : [says([...active, ...replyTo], 'a notification')]).filter(Boolean)
  return parts.length ? `${verb}. ${parts.join('; ')}.` : verb
}
// The server's own reason for a failed save or read: the error's `reason` when it is one plain sentence, else null
// (the layer then says only "Couldn’t save")
export const failReason = (e) => (typeof e?.reason === 'string' && e.reason.trim() ? e.reason.trim() : null)
// A report written from an older sync (the app: new threads are refused there). from / latest: the syncs' labels
export const staleSyncNote = ({ from, latest } = {}) => (from
  ? `This report was written from the ${from} sync. New comments start on a report from the newest sync${latest ? ` (${latest})` : ''}: make a new report to add one. You can still reply to the comments here and resolve them.`
  : null)
// The panel's heading and line for the threads of another version, whichever way it lies from the one on screen
export const otherVersionTitle = (g) => (g.label ? `On the ${g.label} version` : 'On another version')
export function otherVersionNote(g, shown, { canWrite = true } = {}) {
  const where = g.newer === true ? 'Written on a later version of this page.'
    : g.newer === false ? `Written before the page was updated${shown?.label ? ` on ${shown.label}` : ''}.`
      : 'Written on another version of this page.'
  return canWrite ? `${where} You can reply and resolve here.` : where
}
// The panel's footer: what the page's notifications really do
// notifies false: no line at all (null) while the page can be written to
export const notifyNote = ({ email = false, canWrite = true, notifies = true } = {}) => (!canWrite ? 'View only: you can read these comments, not add or change them.' : !notifies ? null : canWrite
  ? `An @mention notifies that person${email ? ' here and by email' : ''}. A reply notifies whoever started the thread.`
  : 'View only: you can read these comments, not add or change them.')
