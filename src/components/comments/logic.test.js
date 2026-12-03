import { test } from 'node:test'
import assert from 'node:assert/strict'
import { failReason, staleSyncNote, counts, filterThreads, findQuote, initialsOf, insertMention, mapOffsets, matchMembers, mentionIds, mentionQuery, mentionable, namesLine, notifyLine, notifyNote, occurrenceAt, placePopover, otherVersionNote, otherVersionTitle, parseMentions, plainBody, serializeMentions, versionView, when, onScreen } from './logic.js'
import { ME, commentPeople, commentScenario, mentionsOf, repliesTo, SCENARIOS } from '../../data/comments.js'

const VIEW = { w: 1440, h: 900 }
const SIZE = { w: 360, h: 180 }
test('the popover sits under the selection, from its last line’s left edge', () => {
  const one = [{ left: 400, top: 300, right: 620, bottom: 322 }]
  assert.deepEqual(placePopover(one, SIZE, VIEW), { x: 400, y: 330, side: 'below', hidden: false })
  // a selection over two lines: under the last line, from where that line starts
  const two = [{ left: 700, top: 300, right: 1000, bottom: 322 }, { left: 320, top: 322, right: 480, bottom: 344 }]
  assert.deepEqual(placePopover(two, SIZE, VIEW), { x: 320, y: 352, side: 'below', hidden: false })
})
test('the popover stays inside the window: pulled in from the right edge, above when there is no room under', () => {
  assert.equal(placePopover([{ left: 1300, top: 300, right: 1420, bottom: 322 }], SIZE, VIEW).x, 1440 - 360 - 8)
  assert.equal(placePopover([{ left: -40, top: 300, right: 60, bottom: 322 }], SIZE, VIEW).x, 8)
  const low = placePopover([{ left: 400, top: 800, right: 620, bottom: 822 }], SIZE, VIEW)
  assert.deepEqual([low.side, low.y], ['above', 800 - 8 - 180])
  // no room either way (a tall card on a short window): under, pushed up to fit
  const tight = placePopover([{ left: 400, top: 100, right: 620, bottom: 122 }], { w: 360, h: 400 }, { w: 1440, h: 420 })
  assert.deepEqual([tight.side, tight.y], ['below', 12])
})
test('the popover follows the anchor on scroll and hides once it has left the window', () => {
  const at = (top) => placePopover([{ left: 400, top, right: 620, bottom: top + 22 }], SIZE, VIEW)
  assert.equal(at(300).y - at(200).y, 100)
  assert.equal(at(-60).hidden, true)
  assert.equal(at(940).hidden, true)
  assert.equal(at(10).hidden, false)
  assert.equal(placePopover([], SIZE, VIEW), null)
  assert.equal(placePopover([{ left: 0, top: 0, right: 0, bottom: 0 }], SIZE, VIEW), null)
})

test('mentions are parsed out of a stored body', () => {
  const body = '@[Harsh Mehta](u2) can you check this with @[Jordan Lee](u3)?'
  assert.deepEqual(parseMentions(body), [
    { mention: { id: 'u2', name: 'Harsh Mehta' } }, { text: ' can you check this with ' }, { mention: { id: 'u3', name: 'Jordan Lee' } }, { text: '?' },
  ])
  assert.deepEqual(mentionIds(`${body} @[Harsh Mehta](u2)`), ['u2', 'u3'])
  assert.equal(plainBody(body), '@Harsh Mehta can you check this with @Jordan Lee?')
  assert.deepEqual(parseMentions('no mentions'), [{ text: 'no mentions' }])
})
test('only people picked from the list become mentions', () => {
  const harsh = { id: 'u2', name: 'Harsh Mehta' }
  assert.equal(serializeMentions('@Harsh Mehta look at this, and @Jordan too', [harsh]), '@[Harsh Mehta](u2) look at this, and @Jordan too')
  assert.equal(serializeMentions('ask @Harsh Mehtas', [harsh]), 'ask @Harsh Mehtas')
  assert.equal(serializeMentions('email@Harsh Mehta', [harsh]), 'email@Harsh Mehta')
  // a longer name first: "@Ana Ruiz" isn't read as "@Ana"
  assert.equal(serializeMentions('@Ana Ruiz and @Ana', [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Ana Ruiz' }]), '@[Ana Ruiz](b) and @[Ana](a)')
  // round trip
  const stored = serializeMentions('hi @Harsh Mehta', [harsh])
  assert.equal(serializeMentions(plainBody(stored), [harsh]), stored)
})
test('the @query under the caret', () => {
  assert.deepEqual(mentionQuery('Worth a brief? @ha'), { start: 15, query: 'ha' })
  assert.deepEqual(mentionQuery('@'), { start: 0, query: '' })
  assert.deepEqual(mentionQuery('@harsh m'), { start: 0, query: 'harsh m' })
  assert.equal(mentionQuery('mail me at a@b'), null)
  assert.equal(mentionQuery('@harsh mehta and more'), null)
  assert.deepEqual(mentionQuery('@ha and', 3), { start: 0, query: 'ha' })
})
test('people matching a query, active members first, you last', () => {
  const people = commentPeople()
  assert.deepEqual(matchMembers(people, 'ha').map((p) => p.name), ['Harsh Mehta'])
  assert.deepEqual(matchMembers(people, 'me').map((p) => p.name), ['Harsh Mehta'])
  assert.deepEqual(matchMembers(people, '', { meId: ME }).map((p) => p.id), ['u2', 'u3', 'u1'])
  assert.deepEqual(matchMembers(people, 'zz'), [])
})
test('picking a person replaces the @query', () => {
  const t = 'Worth a brief? @ha'
  const r = insertMention(t, mentionQuery(t), { name: 'Harsh Mehta' })
  assert.equal(r.text, 'Worth a brief? @Harsh Mehta ')
  assert.equal(r.caret, r.text.length)
  const mid = insertMention('@ha thanks', { start: 0, query: 'ha' }, { name: 'Harsh Mehta' })
  assert.equal(mid.text, '@Harsh Mehta thanks')
})

test('filters: Open, Resolved and Mine', () => {
  const { threads } = commentScenario('r-ds-week', 'many')
  assert.deepEqual(filterThreads(threads, 'open').map((t) => t.id), ['w1', 'w2', 'w3', 'w4'])
  assert.deepEqual(filterThreads(threads, 'resolved').map((t) => t.id), ['w5'])
  // mine: started, replied to or mentioned in (w2 mentions you; w5 you replied to)
  assert.deepEqual(filterThreads(threads, 'mine', 'u1').map((t) => t.id), ['w1', 'w2', 'w3', 'w4', 'w5'])
  assert.deepEqual(filterThreads(threads, 'mine', 'u3').map((t) => t.id), ['w4'])
  assert.deepEqual(counts(threads, 'u1'), { open: 4, resolved: 1, mine: 5 })
})

test('versions: comments stay on the version they were written on', () => {
  const versions = [{ id: 'v3', label: 'Nov 2' }, { id: 'v2', label: 'Oct 26' }]
  const threads = [{ id: 'a', version: 'v2', status: 'open' }, { id: 'b', version: 'v2', status: 'open' }, { id: 'c', version: 'v2', status: 'resolved' }, { id: 'd', version: 'v3', status: 'open' }]
  const latest = versionView(threads, versions)
  assert.deepEqual(latest.here.map((t) => t.id), ['d'])
  assert.deepEqual(latest.elsewhere, [{ version: 'v2', label: 'Oct 26', count: 2 }])
  assert.equal(latest.viewingOld, false)
  assert.equal(latest.note, null)
  const old = versionView(threads, versions, 'v2')
  assert.deepEqual(old.here.map((t) => t.id), ['a', 'b', 'c'])
  assert.equal(old.viewingOld, true)
  assert.equal(old.note, 'This report was re-run on Nov 2. These comments are on the Oct 26 version.')
  // an unknown version: the latest
  assert.equal(versionView(threads, versions, 'nope').shown.id, 'v3')
})
test('the re-run scenario moves every thread to the older version', () => {
  const s = commentScenario('r-ds-week', 'rerun')
  const v = versionView(s.threads, s.versions)
  assert.equal(v.here.length, 0)
  assert.equal(v.elsewhere[0].count, 4)
})

test('a quote is found again in the text, across whitespace, by occurrence', () => {
  const text = 'up 7 since Oct 19. Again: up 7\nsince Oct 19.'
  assert.deepEqual(findQuote(text, 'up 7 since Oct 19'), { start: 0, end: 17 })
  assert.equal(findQuote(text, 'up 7 since Oct 19', 1).start, 26)
  assert.equal(findQuote(text, 'up 7 since Oct 19', 2).start, -1)
  assert.equal(findQuote(text, '').start, -1)
  assert.equal(findQuote('price (USD) $32', '(USD) $32').start, 6)
  assert.equal(occurrenceAt(text, 'up 7 since Oct 19', 26), 1)
  assert.equal(occurrenceAt(text, 'up 7 since Oct 19', 0), 0)
})
test('offsets map back to text nodes', () => {
  // "Dermasuri is " + "named" + " on 111"
  assert.deepEqual(mapOffsets([13, 5, 7], 13, 18), { start: { node: 1, offset: 0 }, end: { node: 1, offset: 5 } })
  assert.deepEqual(mapOffsets([13, 5, 7], 10, 22), { start: { node: 0, offset: 10 }, end: { node: 2, offset: 4 } })
  assert.equal(mapOffsets([3], 2, 9), null)
})

test('times read like the rest of the app', () => {
  const now = '2026-11-03T18:00:00Z'
  assert.equal(when('2026-11-03T17:59:40Z', now, 'UTC'), 'Just now')
  assert.equal(when('2026-11-03T17:20:00Z', now, 'UTC'), '40 min ago')
  assert.equal(when('2026-11-03T09:12:00Z', now, 'UTC'), 'Today, 9:12 AM')
  assert.equal(when('2026-11-02T15:05:00Z', now, 'UTC'), 'Yesterday, 3:05 PM')
  assert.equal(when('2026-10-29T14:10:00Z', now, 'UTC'), 'Oct 29')
  assert.equal(when('2025-10-29T14:10:00Z', now, 'UTC'), 'Oct 29, 2025')
  assert.equal(initialsOf('Alex Morgan'), 'AM')
  assert.equal(initialsOf(''), '?')
  assert.equal(namesLine(['A', 'B', 'C']), 'A, B and C')
})

test('every scenario builds, and the seeds anchor where they should', () => {
  for (const docId of ['r-ds-week', 'r-foa-ceo', 'benchmarking']) {
    for (const s of SCENARIOS) {
      const sc = commentScenario(docId, s)
      assert.ok(Array.isArray(sc.threads))
      for (const t of sc.threads) {
        assert.ok(['text', 'cell', 'chart-point'].includes(t.anchor.kind))
        assert.ok(t.anchor.key && t.anchor.quote)
        assert.ok(t.comments.length > 0)
      }
    }
  }
  assert.equal(commentScenario('r-ds-week', 'empty').threads.length, 0)
  assert.ok(commentScenario('r-ds-week', 'mention').draftText.includes('@'))
})
test('the bell gets a notification for each mention of you by someone else', () => {
  const m = mentionsOf('u1')
  assert.deepEqual(m.map((x) => x.id).sort(), ['b1a', 'd1a', 'w2a'])
  assert.ok(m.every((x) => x.href.includes('thread=')))
  assert.deepEqual(mentionsOf('u3').map((x) => x.id), ['w4b'])
})

// ---- the app's v1 needs (owner, 2026-12-03) ---------------------------------------------------------------------------
const harsh = { id: 'u2', name: 'Harsh Mehta', status: 'active' }
const jordan = { id: 'u3', name: 'Jordan Lee', status: 'pending' }
const priya = { id: 'u4', name: 'Priya Shah', status: 'active' }

test('versions: the other versions’ threads are listed for the panel, any status, newest version first', () => {
  const versions = [{ id: 'v3', label: 'Nov 2' }, { id: 'v2', label: 'Oct 26' }, { id: 'v1', label: 'Oct 19' }]
  const threads = [{ id: 'a', version: 'v2', status: 'open' }, { id: 'c', version: 'v2', status: 'resolved' }, { id: 'd', version: 'v3', status: 'open' }, { id: 'e', version: 'v1', status: 'open' }]
  const latest = versionView(threads, versions)
  assert.deepEqual(latest.others.map((g) => [g.version, g.label, g.threads.map((t) => t.id)]), [['v2', 'Oct 26', ['a', 'c']], ['v1', 'Oct 19', ['e']]])
  // on an older version, the latest one's threads are the "other" ones
  assert.deepEqual(versionView(threads, versions, 'v2').others.map((g) => g.version), ['v3', 'v1'])
  // a version with no threads isn't listed; a document with one version has none
  assert.deepEqual(versionView([{ id: 'd', version: 'v3', status: 'open' }], versions).others, [])
})
test('the re-run scenario: nothing on the page, every thread listed under the older version', () => {
  const s = commentScenario('benchmarking', 'rerun')
  const v = versionView(s.threads, s.versions)
  assert.equal(v.here.length, 0)
  assert.equal(v.others.length, 1)
  assert.equal(v.others[0].threads.length, s.threads.length)
})

test('the @ list: active members only, until mentions also email', () => {
  assert.deepEqual(mentionable([harsh, jordan, priya]).map((p) => p.id), ['u2', 'u4'])
  assert.deepEqual(mentionable([harsh, jordan, priya], { email: true }).map((p) => p.id), ['u2', 'u3', 'u4'])
})
test('the toast says what really happens: a notification, and an email only when the page sends one', () => {
  assert.equal(notifyLine('Comment added'), 'Comment added')
  assert.equal(notifyLine('Comment added', { mentioned: [harsh] }), 'Comment added. Harsh Mehta gets a notification.')
  assert.equal(notifyLine('Comment added', { mentioned: [harsh, priya] }), 'Comment added. Harsh Mehta and Priya Shah get a notification.')
  // v1: no email is promised and a pending invite gets nothing
  assert.equal(notifyLine('Comment added', { mentioned: [jordan] }), 'Comment added')
  assert.doesNotMatch(notifyLine('Comment added', { mentioned: [harsh, jordan] }), /email|pending/)
  // once mentions also email
  assert.equal(notifyLine('Comment added', { mentioned: [harsh, jordan], email: true }), 'Comment added. Harsh Mehta gets a notification and an email; Jordan Lee gets an email (invite pending).')
})
test('a reply notifies whoever started the thread: the bell only, once', () => {
  assert.equal(notifyLine('Reply added', { starter: harsh }), 'Reply added. Harsh Mehta gets a notification.')
  assert.equal(notifyLine('Reply added', { starter: harsh, mentioned: [priya] }), 'Reply added. Priya Shah and Harsh Mehta get a notification.')
  // mentioned as well: named once
  assert.equal(notifyLine('Reply added', { starter: harsh, mentioned: [harsh] }), 'Reply added. Harsh Mehta gets a notification.')
  // with email on, the reply's notification stays the bell only
  assert.equal(notifyLine('Reply added', { starter: harsh, mentioned: [priya], email: true }), 'Reply added. Priya Shah gets a notification and an email; Harsh Mehta gets a notification.')
  // your own thread (no starter passed): nobody to tell
  assert.equal(notifyLine('Reply added', { starter: null }), 'Reply added')
})
test('the panel’s footer follows what the page supports', () => {
  assert.equal(notifyNote(), 'An @mention notifies that person. A reply notifies whoever started the thread.')
  assert.equal(notifyNote({ email: true }), 'An @mention notifies that person here and by email. A reply notifies whoever started the thread.')
  assert.equal(notifyNote({ canWrite: false }), 'View only: you can read these comments, not add or change them.')
  // nothing is sent yet (the app's first release: no bell, no email): no line, and the toast is the verb alone
  assert.equal(notifyNote({ notifies: false }), null)
  assert.equal(notifyNote({ notifies: false, canWrite: false }), 'View only: you can read these comments, not add or change them.')
  assert.equal(notifyLine('Comment added', { mentioned: [{ id: 'u2', name: 'Harsh Mehta', status: 'active' }], notifies: false }), 'Comment added')
})
test('a failed save or read: the server’s reason when it gives one sentence, else none', () => {
  assert.equal(failReason({ reason: ' This report is from an older sync. ' }), 'This report is from an older sync.')
  assert.equal(failReason(new Error('500')), null)
  assert.equal(failReason({ reason: '' }), null)
  assert.equal(failReason({ reason: { code: 409 } }), null)
  assert.equal(failReason(null), null)
})
test('the note above a report from an older sync', () => {
  assert.equal(staleSyncNote({ from: 'Oct 27', latest: 'Oct 28' }), 'This report was written from the Oct 27 sync. New comments start on a report from the newest sync (Oct 28): make a new report to add one. You can still reply to the comments here and resolve them.')
  assert.equal(staleSyncNote({ from: 'Oct 27' }), 'This report was written from the Oct 27 sync. New comments start on a report from the newest sync: make a new report to add one. You can still reply to the comments here and resolve them.')
  assert.equal(staleSyncNote({}), null)
  assert.equal(staleSyncNote(), null)
})
test('the bell: a reply to a thread you started, by someone else, that doesn’t also mention you', () => {
  const r = repliesTo(ME)
  assert.ok(r.length > 0)
  const mentions = new Set(mentionsOf(ME).map((m) => m.id))
  for (const x of r) {
    assert.ok(!mentions.has(x.id), 'never both a mention and a reply')
    assert.match(x.href, /thread=/)
    assert.notEqual(x.author, 'Someone')
  }
  assert.ok(r.some((x) => x.id === 'w1b'))
})
test('the failed-save states: a new comment that keeps its text, and a resolve that didn’t save', () => {
  const p = commentScenario('benchmarking', 'failpost')
  assert.ok(p.draft && p.draftText && p.draftError)
  const r = commentScenario('benchmarking', 'failresolve')
  assert.deepEqual(Object.values(r.failed), [{ what: 'resolve' }])
  assert.equal(r.threads.find((t) => t.id === Object.keys(r.failed)[0]).status, 'open')
  assert.deepEqual(commentScenario('benchmarking', 'many').failed, {})
})

// ---- what the port found (2026-12-03) ---------------------------------------------------------------------------------
test('a comment’s time is the viewer’s local time, not UTC', () => {
  const now = '2026-11-03T18:00:00Z'
  // 9:12 AM UTC is 2:42 PM in India and 4:12 AM in New York (EST)
  assert.equal(when('2026-11-03T09:12:00Z', now, 'Asia/Kolkata'), 'Today, 2:42 PM')
  assert.equal(when('2026-11-03T09:12:00Z', now, 'America/New_York'), 'Today, 4:12 AM')
  // the day is the viewer's too: 3:05 AM UTC on Nov 3 is still Nov 2 in New York, and "now" is Nov 3 there
  assert.equal(when('2026-11-03T03:05:00Z', now, 'America/New_York'), 'Yesterday, 10:05 PM')
  assert.equal(when('2026-11-03T03:05:00Z', now, 'UTC'), 'Today, 3:05 AM')
  // 8 PM UTC on Nov 2 is already Nov 3 in India, where "now" is 11:30 PM on Nov 3
  assert.equal(when('2026-11-02T20:00:00Z', now, 'Asia/Kolkata'), 'Today, 1:30 AM')
  // no zone: the machine's own, whatever it is (never throws)
  assert.match(when('2026-11-03T09:12:00Z', now), /^(Today|Yesterday), \d{1,2}:\d{2} (AM|PM)$/)
})
test('another version’s threads are worded by which way the version lies', () => {
  const versions = [{ id: 'v3', label: 'Nov 2' }, { id: 'v2', label: 'Oct 26' }, { id: 'v1', label: 'Oct 19' }]
  const threads = [{ id: 'a', version: 'v1', status: 'open' }, { id: 'd', version: 'v3', status: 'open' }, { id: 'x', version: 'v9', status: 'open' }]
  const v = versionView(threads, versions, 'v2')
  assert.deepEqual(v.others.map((g) => [g.version, g.newer]), [['v3', true], ['v1', false], ['v9', null]])
  const [newer, older, stray] = v.others
  assert.equal(otherVersionNote(newer, v.shown), 'Written on a later version of this page. You can reply and resolve here.')
  assert.equal(otherVersionNote(older, v.shown), 'Written before the page was updated on Oct 26. You can reply and resolve here.')
  assert.equal(otherVersionNote(stray, v.shown), 'Written on another version of this page. You can reply and resolve here.')
  assert.equal(otherVersionNote(newer, v.shown, { canWrite: false }), 'Written on a later version of this page.')
  assert.equal(otherVersionTitle(newer), 'On the Nov 2 version')
  assert.equal(otherVersionTitle(stray), 'On another version')
  // a thread on a version the list doesn't know is never dropped
  assert.ok(v.others.flatMap((g) => g.threads).some((t) => t.id === 'x'))
})

test('the version on screen: the page’s prop, else the store’s, else the address’s', () => {
  assert.equal(onScreen('v3', 'v2', 'v1'), 'v3')
  assert.equal(onScreen(undefined, 'v2', 'v1'), 'v2')
  assert.equal(onScreen(undefined, undefined, 'v1'), 'v1')
  assert.equal(onScreen(undefined, undefined, null), null)
})
