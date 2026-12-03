// Comments (design/comments): the mock's threads, in the shape an app API would return. Mock data only: no request is
// made and nothing is saved past a reload.
//
// A thread:  { id, docId (a report id, or 'benchmarking'), version (the report version / sync it was written on),
//              anchor: { kind: 'text' | 'cell' | 'chart-point', key, quote, occurrence? },
//              status: 'open' | 'resolved', resolvedBy?, resolvedAt?,
//              comments: [{ id, authorId, body, createdAt, editedAt? }] }       body: plain text, "@[Name](userId)" for a mention
// People are the workspace's team (pages/team/team.js seedMembers, the Team page's own list): the signed-in user, the
// active members, and pending invites. v1 (owner, 2026-12-03): only active members can be mentioned and a mention is a
// bell notification; once mentions also email, a pending invite can be mentioned and gets the email only.
import { seedMembers } from '../pages/team/team.js'

export const COMMENTS_NOW = '2026-11-03T18:00:00Z' // the mock's "now", the same as the notification feed's
export const ME = 'u1'
export const commentPeople = () => seedMembers('normal', Date.parse(COMMENTS_NOW))

// a document's versions, newest first. A report: each run (a re-run or the next scheduled run is a new version). The
// Benchmarking page: each sync.
const VERSIONS = {
  'r-ds-week': [{ id: '2026-10-26', label: 'Oct 26' }, { id: '2026-10-19', label: 'Oct 19' }],
  'r-foa-ceo': [{ id: '2026-10-22', label: 'Oct 22' }],
  benchmarking: [{ id: '2026-10-05', label: 'Oct 5' }],
}
const RERUN = { 'r-ds-week': { id: '2026-11-02', label: 'Nov 2' }, 'r-foa-ceo': { id: '2026-11-02', label: 'Nov 2' }, benchmarking: { id: '2026-10-12', label: 'Oct 12' } }

export const CONTENT_DOC = 'content:how to fix damaged skin barrier'
const c = (id, authorId, createdAt, body, editedAt) => ({ id, authorId, createdAt, body, ...(editedAt ? { editedAt } : {}) })
const text = (key, quote, occurrence = 0) => ({ kind: 'text', key, quote, occurrence })
const cell = (key, quote) => ({ kind: 'cell', key, quote })
const point = (key, quote) => ({ kind: 'chart-point', key, quote })

// ---- the threads on each page (the "many" set; the other scenarios are built from it)
const SEEDS = {
  // Weekly summary for Dermasuri (a scheduled report; /reports/r-ds-week)
  'r-ds-week': [
    { id: 'w1', anchor: text('report.answer', 'up 7 since Oct 19'), status: 'open', comments: [
      c('w1a', 'u1', '2026-11-03T09:12:00Z', 'Is the +7 all from ChatGPT? Worth saying in the client email if so.'),
      c('w1b', 'u2', '2026-11-03T10:40:00Z', 'Mostly. 5 of the 7 are ChatGPT, the other 2 are AI Overview.'),
    ] },
    { id: 'w2', anchor: point('report.history.named.you.Oct 26', 'Prompts named · Oct 26 · 111'), status: 'open', comments: [
      c('w2a', 'u2', '2026-11-02T15:05:00Z', '@[Alex Morgan](u1) this jump lines up with the exfoliating mitt page going live. Can we call that out?'),
    ] },
    { id: 'w3', anchor: cell('report.panel.engines.engines.ChatGPT.Share', 'ChatGPT · Share · 58%'), status: 'open', comments: [
      c('w3a', 'u1', '2026-11-01T11:20:00Z', 'Lower than AI Overview by 15 points. Let’s keep an eye on this one next week.'),
    ] },
    { id: 'w4', anchor: text('report', 'Win back sensitive skin'), status: 'open', comments: [
      c('w4a', 'u2', '2026-10-30T08:30:00Z', 'I can write the brief for this. Due Friday?'),
      c('w4b', 'u1', '2026-10-30T09:02:00Z', 'Yes, Friday works. Loop in @[Jordan Lee](u3) once the draft is ready.', '2026-10-30T09:05:00Z'),
    ] },
    { id: 'w5', anchor: text('report.question', 'What moved this week?'), status: 'resolved', resolvedBy: 'u1', resolvedAt: '2026-10-29T16:00:00Z', comments: [
      c('w5a', 'u2', '2026-10-29T14:10:00Z', 'Should the title say “this week” when the range is Oct 19 – Oct 26?'),
      c('w5b', 'u1', '2026-10-29T15:58:00Z', 'Fine as it is, the footer has the dates.'),
    ] },
  ],
  // CEO summary for Finance of America (a one-off report; /reports/r-foa-ceo)
  'r-foa-ceo': [
    { id: 'e1', anchor: text('report.answer', '4 points ahead of Rocket'), status: 'open', comments: [
      c('e1a', 'u2', '2026-11-02T13:00:00Z', 'Graham will ask how that compares with last month. Can we add it?'),
      c('e1b', 'u1', '2026-11-02T13:30:00Z', 'Last month was 2 points. I’ll add a line.'),
    ] },
    { id: 'e2', anchor: cell('report.competitors.rocketmortgage.com.share', 'Rocket Mortgage · Share · 27%'), status: 'open', comments: [
      c('e2a', 'u1', '2026-11-03T08:45:00Z', '@[Harsh Mehta](u2) is this before or after their campaign started?'),
    ] },
    { id: 'e3', anchor: point('report.snapshot.aag.com', 'American Advisors Group · 14% this sync'), status: 'open', comments: [
      c('e3a', 'u2', '2026-11-01T10:10:00Z', 'AAG rebranded; their old domain still gets cited. Worth a footnote.'),
    ] },
    { id: 'e4', anchor: text('report.question', 'Are we winning in AI search?'), status: 'resolved', resolvedBy: 'u2', resolvedAt: '2026-10-31T12:00:00Z', comments: [
      c('e4a', 'u1', '2026-10-31T11:00:00Z', 'Title approved by Graham.'),
    ] },
  ],
  // the content draft for "how to fix damaged skin barrier" (/opportunities/content/5, the Draft step)
  [CONTENT_DOC]: [
    { id: 'd1', anchor: text('draft', 'Keep the rest of the routine simple and add sunscreen in the morning.'), status: 'open', comments: [
      c('d1a', 'u2', '2026-11-03T14:20:00Z', 'Can we name our SPF here? @[Alex Morgan](u1) which one do we lead with?'),
    ] },
    { id: 'd2', anchor: text('draft', 'Check your skin after four weeks before changing anything.'), status: 'open', comments: [
      c('d2a', 'u1', '2026-11-03T15:02:00Z', 'Four weeks matches the dermatologist’s note. Keep.'),
      c('d2b', 'u2', '2026-11-03T15:40:00Z', 'Agreed.'),
    ] },
  ],
  // Benchmarking (/benchmarking)
  benchmarking: [
    { id: 'b1', anchor: cell('bench.engine.cerave.gemini', 'CeraVe · Gemini · 10%'), status: 'open', comments: [
      c('b1a', 'u2', '2026-11-03T11:15:00Z', 'CeraVe doubled on Gemini in two syncs. @[Alex Morgan](u1) worth a competitor report?'),
      c('b1b', 'u1', '2026-11-03T12:02:00Z', 'Yes, I’ll schedule one after the next sync.'),
    ] },
    { id: 'b2', anchor: point('bench.rank.ordinary.2026-09-21', 'The Ordinary · #4 · Sep 21'), status: 'open', comments: [
      c('b2a', 'u1', '2026-11-02T09:30:00Z', 'The dip lines up with Paula’s Choice’s new routine guide. Worth a look?'),
    ] },
    { id: 'b3', anchor: text('bench.rankline', 'It leads CeraVe by 55 points'), status: 'open', comments: [
      c('b3a', 'u2', '2026-11-01T16:40:00Z', 'Can we use this line in the QBR deck?'),
    ] },
    { id: 'b4', anchor: cell('bench.engine.dermasuri.chatgpt', 'Dermasuri · ChatGPT · 36%'), status: 'resolved', resolvedBy: 'u1', resolvedAt: '2026-10-30T10:00:00Z', comments: [
      c('b4a', 'u2', '2026-10-29T10:00:00Z', 'ChatGPT is our weakest engine. Content plan?'),
      c('b4b', 'u1', '2026-10-30T09:55:00Z', 'Added to the content plan for November.'),
    ] },
  ],
}

// a draft opened from a selection (the compose and mention states)
const DRAFTS = {
  'r-ds-week': text('report', 'Build on keratosis pilaris'),
  'r-foa-ceo': text('report', 'Build on lender comparisons'),
  benchmarking: cell('bench.engine.ordinary.aio', 'The Ordinary · AI Overview · 4%'),
  [CONTENT_DOC]: text('draft', 'Thinnest texture first, then moisturiser, then sunscreen in the morning.'),
}

export const SCENARIOS = ['empty', 'one', 'many', 'resolved', 'mention', 'other', 'compose', 'rerun', 'edit', 'delete', 'failpost', 'failresolve']
// ?comments=<scenario> → what the page opens with:
//   { threads, versions, draft (an anchor, with draftText for the mention state), activeId, editing, confirm,
//     draftError (the new comment couldn't be saved: its text is kept), failed ({ threadId: { what } }: a change that couldn't be saved) }
export function commentScenario(docId, name = 'many') {
  const seeds = (SEEDS[docId] ?? []).map((t) => ({ ...t, docId, version: (VERSIONS[docId] ?? [])[0]?.id ?? null }))
  const versions = VERSIONS[docId] ?? []
  const first = seeds[0]?.id ?? null
  const other = seeds.find((t) => t.status === 'open' && t.comments[0].authorId !== ME)?.id ?? null
  const base = { threads: seeds, versions, draft: null, draftText: '', draftError: false, activeId: null, editing: null, confirm: null, failed: {} }
  switch (name) {
    case 'empty': return { ...base, threads: [] }
    case 'one': return { ...base, threads: seeds.slice(0, 1), activeId: first }
    case 'resolved': return { ...base, threads: seeds.map((t, i) => (i === 0 || t.anchor.kind === 'cell' ? { ...t, status: 'resolved', resolvedBy: ME, resolvedAt: '2026-11-03T12:30:00Z' } : t)) }
    case 'mention': return { ...base, draft: DRAFTS[docId] ?? null, draftText: 'Worth a brief for the team? @' }
    case 'compose': return { ...base, draft: DRAFTS[docId] ?? null }
    case 'other': return { ...base, activeId: other }
    case 'rerun': return { ...base, versions: RERUN[docId] ? [RERUN[docId], ...versions] : versions }
    case 'edit': return { ...base, activeId: first, editing: seeds[0]?.comments[0]?.id ?? null }
    case 'delete': return { ...base, activeId: first, confirm: seeds[0]?.comments[0]?.id ?? null }
    case 'failpost': return { ...base, draft: DRAFTS[docId] ?? null, draftText: 'Worth a brief for the team?', draftError: true }
    case 'failresolve': return { ...base, activeId: first, failed: first ? { [first]: { what: 'resolve' } } : {} }
    default: return base
  }
}

// the mentions of the signed-in user, for the notification feed (bell): one item per comment that mentions them,
// written by someone else. In the app: the comments API's mention events (the email is a later step).
const TITLES = { 'r-ds-week': 'Weekly summary', 'r-foa-ceo': 'CEO summary', benchmarking: 'Benchmarking', [CONTENT_DOC]: 'the draft for “how to fix damaged skin barrier”' }
const HREFS = { 'r-ds-week': '/reports/r-ds-week', 'r-foa-ceo': '/reports/r-foa-ceo', benchmarking: '/benchmarking', [CONTENT_DOC]: '/opportunities/content/5' }
export function mentionsOf(userId = ME) {
  const people = Object.fromEntries(commentPeople().map((p) => [p.id, p]))
  const out = []
  for (const [docId, threads] of Object.entries(SEEDS)) {
    for (const t of threads) {
      for (const cm of t.comments) {
        if (cm.authorId === userId || !cm.body.includes(`](${userId})`)) continue
        out.push({ id: cm.id, threadId: t.id, docId, title: TITLES[docId], author: people[cm.authorId]?.name ?? 'Someone', body: cm.body, at: cm.createdAt, href: `${HREFS[docId]}?comments=many&thread=${t.id}` })
      }
    }
  }
  return out
}

// replies to a thread the signed-in user started, by someone else, for the bell (owner, 2026-12-03: a reply notifies the
// person who started the thread; the bell only, never an email). A reply that also mentions them is the mention's item.
export function repliesTo(userId = ME) {
  const people = Object.fromEntries(commentPeople().map((p) => [p.id, p]))
  const out = []
  for (const [docId, threads] of Object.entries(SEEDS)) {
    for (const t of threads) {
      if (t.comments[0].authorId !== userId) continue
      for (const cm of t.comments.slice(1)) {
        if (cm.authorId === userId || cm.body.includes(`](${userId})`)) continue
        out.push({ id: cm.id, threadId: t.id, docId, title: TITLES[docId], author: people[cm.authorId]?.name ?? 'Someone', body: cm.body, at: cm.createdAt, href: `${HREFS[docId]}?comments=many&thread=${t.id}` })
      }
    }
  }
  return out
}

// /comments-states: every state, by page (mock only)
const W = '/reports/r-ds-week', C = '/reports/r-foa-ceo', B = '/benchmarking', D = '/opportunities/content/5'
const enc = encodeURIComponent
const LONG = 'Most people see the best results when they use it consistently rather than heavily: a gentle cleanser and a ceramide moisturiser twice a day.'
export const COMMENT_STATES = [
  { title: 'Report view (Weekly summary, scheduled)', items: [
    ['Empty: no comments yet', `${W}?comments=empty`],
    ['Empty: the panel', `${W}?comments=empty&panel=1`],
    ['One thread', `${W}?comments=one`],
    ['Many threads (text, a chart point, a table cell)', `${W}?comments=many`],
    ['The composer, just opened from a selection', `${W}?comments=compose`],
    ['The mention picker', `${W}?comments=mention`],
    ['Someone else’s comment, active', `${W}?comments=other`],
    ['A chart point’s thread, active', `${W}?comments=many&thread=w2`],
    ['Editing your comment', `${W}?comments=edit`],
    ['Deleting your comment (confirm)', `${W}?comments=delete`],
    ['Resolved (gone from the margin)', `${W}?comments=resolved`],
    ['Panel: Open', `${W}?comments=many&panel=1`],
    ['Panel: Resolved (reopen)', `${W}?comments=resolved&panel=1&filter=resolved`],
    ['Panel: Mine', `${W}?comments=many&panel=1&filter=mine`],
    ['Re-run: the latest version, comments kept on the old one', `${W}?comments=rerun`],
    ['Re-run: the old version, with its comments and the note', `${W}?comments=rerun&version=2026-10-26`],
  ] },
  { title: 'Report view (CEO summary, one-off)', items: [
    ['Many threads (a table cell, a chart bar, text)', `${C}?comments=many`],
    ['A table cell’s thread, active', `${C}?comments=many&thread=e2`],
    ['The composer', `${C}?comments=compose`],
  ] },
  { title: 'Selection toolbar: content draft (editable)', items: [
    ['The toolbar on a selection', `${D}?select=${enc('a ceramide moisturiser twice a day')}`],
    ['Ask AI menu', `${D}?select=${enc('a ceramide moisturiser twice a day')}&ask=menu`],
    ['AI suggestion: Shorten', `${D}?select=${enc(LONG)}&ask=shorten`],
    ['AI suggestion: Match brand guidelines', `${D}?select=${enc(LONG)}&ask=brand`],
    ['Link field', `${D}?select=${enc('a ceramide moisturiser')}&ask=link`],
    ['Comment card open', `${D}?comments=compose`],
  ] },
  { title: 'Selection toolbar: report and Benchmarking (read-only)', items: [
    ['Report: toolbar on a chart point', `${W}?select=${enc('point:report.history.named.you.Oct 26')}`],
    ['Report: Ask AI menu', `${W}?select=${enc('point:report.history.named.you.Oct 26')}&ask=menu`],
    ['Report: Why did this change?', `${W}?select=${enc('point:report.history.named.you.Oct 26')}&ask=why`],
    ['Report: Explain this (a table cell)', `${W}?select=${enc('cell:report.panel.engines.engines.ChatGPT.Share')}&ask=explain`],
    ['Benchmarking: toolbar on a cell', `${B}?select=${enc('cell:bench.engine.cerave.gemini')}`],
    ['Benchmarking: Ask AI menu', `${B}?select=${enc('cell:bench.engine.cerave.gemini')}&ask=menu`],
    ['Benchmarking: Why did this change? (Over time)', `${B}?select=${enc('point:bench.rank.ordinary.2026-09-21')}&ask=why`],
  ] },
  { title: 'From the app: an older sync, and the server’s reason', items: [
    ['A report written from an older sync (note, no new threads)', `${W}?comments=many&stale=1`],
    ['A save that fails with the server’s reason (send a reply)', `${W}?comments=one&fail=reason`],
    ['The threads couldn’t be read: the server’s reason', `${W}?comments=empty&read=reason`],
    ['The threads couldn’t be read: no reason given', `${W}?comments=empty&read=fail`],
  ] },
  { title: 'v1: Copy and Comment, no Ask AI (Benchmarking and the draft)', items: [
    ['Benchmarking: the toolbar without Ask AI', `${B}?ai=0&select=${enc('cell:bench.engine.cerave.gemini')}`],
    ['Draft: the toolbar without Ask AI', `${D}?ai=0&select=${enc('a ceramide moisturiser twice a day')}`],
    ['The mention picker: active members only', `${B}?comments=mention`],
    ['A reply in the bell', `${W}?comments=many&inbox=all`],
  ] },
  { title: 'Read only (view as, the read-only preview)', items: [
    ['Benchmarking: threads, nothing to add or change', `${B}?comments=many&write=0&thread=b1`],
    ['The toolbar: Copy only', `${B}?write=0&ai=0&select=${enc('cell:bench.engine.cerave.gemini')}`],
    ['Panel', `${B}?comments=many&write=0&panel=1`],
    ['Panel: empty', `${B}?comments=empty&write=0&panel=1`],
  ] },
  { title: 'Reply and resolve only (no new thread)', items: [
    ['Benchmarking: threads with reply and resolve, no new comment', `${B}?comments=many&start=0&thread=b1`],
    ['The toolbar: Copy only', `${B}?start=0&ai=0&select=${enc('cell:bench.engine.cerave.gemini')}`],
    ['Panel: empty', `${B}?comments=empty&start=0&panel=1`],
    ['An older version on screen: the panel lists the newer version’s threads', `${W}?comments=rerun&version=2026-10-26&panel=1`],
  ] },
  { title: 'Comments on an older version, in the panel', items: [
    ['Re-run: older-version threads listed in the panel', `${W}?comments=rerun&panel=1`],
    ['Re-run, no way to open the older version: the page note', `${W}?comments=rerun&openv=0`],
    ['Re-run, no way to open the older version: the panel', `${W}?comments=rerun&openv=0&panel=1`],
    ['Benchmarking after a new sync: the panel', `${B}?comments=rerun&openv=0&panel=1`],
  ] },
  { title: 'A save that failed', items: [
    ['A new comment: the text is kept, Retry', `${B}?comments=failpost`],
    ['A new comment in the panel (narrow screens)', `${B}?comments=failpost&panel=1`],
    ['Resolve couldn’t be saved', `${B}?comments=failresolve`],
    ['Try it: every save fails', `${B}?comments=many&fail=1&thread=b1`],
  ] },
  { title: 'Benchmarking', items: [
    ['Many threads', `${B}?comments=many`],
    ['A table cell’s thread, active (By engine)', `${B}?comments=many&thread=b1`],
    ['A chart point’s thread, active (Over time)', `${B}?comments=many&thread=b2`],
    ['A new comment on a cell', `${B}?comments=compose`],
    ['Panel', `${B}?comments=many&panel=1`],
    ['A mention in the bell', `${B}?comments=many&inbox=all`],
  ] },
]
