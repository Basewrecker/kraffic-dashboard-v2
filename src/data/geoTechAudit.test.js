import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AREAS, areaCounts, buildFindings, buildGeoTechAudit, dedupePages, fixFirst, geoTechAuditSample, groupByArea, parsePriority,
  priorityCounts, sinceLastAudit, statusCounts, stepsOf,
} from './geoTechAudit.js'

const pages = [{ url: 'https://www.example.com/about', title: 'About us' }, { url: 'https://www.example.com/', title: 'Home' }]

test('dedupePages: www, http, trailing slash, tracking parameters and #fragments are one page', () => {
  const rows = dedupePages([
    { url: 'https://www.example.com/about', count: 1 },
    { url: 'http://example.com/about/?utm_source=footer', count: 2 },
    { url: 'https://www.example.com/about#team', count: 1 },
    { url: 'https://www.example.com/', count: 1 },
  ], pages, 'sum')
  assert.deepEqual(rows.map((r) => [r.title, r.path, r.count]), [['About us', '/about', 4], ['Home', '/', 1]])
})

test('dedupePages: max keeps the largest count; no count stays null; an unsampled address has no title', () => {
  assert.equal(dedupePages([{ url: 'https://a.com/x', count: 14 }, { url: 'https://a.com/x/', count: 22 }], [], 'max')[0].count, 22)
  const [row] = dedupePages([{ url: 'http://a.com/x' }, { url: 'https://www.a.com/x' }])
  assert.equal(row.count, null)
  assert.equal(row.title, null)
  assert.equal(row.url, 'https://a.com/x') // http shown as https
})

test('parsePriority reads the builder’s strings', () => {
  assert.deepEqual(parsePriority('High'), { id: 'high', verify: false })
  assert.deepEqual(parsePriority('High (verify)'), { id: 'high', verify: true })
  assert.deepEqual(parsePriority('Low'), { id: 'low', verify: false })
  assert.deepEqual(parsePriority(undefined), { id: 'medium', verify: false })
})

test('stepsOf: a string, a list, or steps with a snippet', () => {
  assert.deepEqual(stepsOf('Do it.'), [{ text: 'Do it.' }])
  assert.deepEqual(stepsOf(['a', { text: 'b', code: { lang: 'HTML', text: '<x>' } }]), [{ text: 'a' }, { text: 'b', code: { lang: 'HTML', text: '<x>' } }])
  assert.deepEqual(stepsOf(null), [])
})

test('the sample: Finance of America, 10 findings, High 2 · Medium 7 · Low 1, in all 5 areas, 11 pages sampled', () => {
  const a = buildGeoTechAudit(geoTechAuditSample)
  assert.equal(a.site.name, 'Finance of America')
  assert.equal(a.site.domain, 'financeofamerica.com')
  assert.equal(a.findings.length, geoTechAuditSample.report.totalFindings)
  assert.equal(a.pagesSampled, 11)
  assert.equal(a.date, 'Dec 2')
  assert.deepEqual(byPriority(a.findings), { high: 2, medium: 7, low: 1 })
  assert.ok(a.areas.every((g) => g.findings.length > 0))
})

test('buildFindings: numbered 1…n section by section (as the app numbers them); pages deduped', () => {
  const list = buildFindings(geoTechAuditSample.report)
  assert.deepEqual(list.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  const order = AREAS.map((a) => a.id)
  for (let i = 1; i < list.length; i++) assert.ok(order.indexOf(list[i - 1].area) <= order.indexOf(list[i].area))
  const meta = list.find((f) => f.id === 'missing-meta-descriptions')
  assert.equal(meta.pages.length, 4) // the About page came in at two addresses
  const titles = list.find((f) => f.id === 'meta-title-issues')
  assert.equal(titles.pages.length, 3) // /contact-us and /contact-us/#form are one page
  assert.equal(list.find((f) => f.id === 'non-canonical-forms-of-internal-links').pages.find((p) => p.path === '/learning-center').count, 4)
})

test('groupByArea lists every area, in order, even an empty one', () => {
  const groups = groupByArea([{ id: 'x', area: 'social' }])
  assert.deepEqual(groups.map((g) => g.id), AREAS.map((a) => a.id))
  assert.deepEqual(groups.map((g) => g.findings.length), [0, 0, 0, 1, 0])
})

test('status counts follow the team’s changes; priority and area counts count open findings (To fix, In progress)', () => {
  const { findings } = buildGeoTechAudit(geoTechAuditSample)
  // saved with the sample: 2 In progress, 1 For review, the rest To fix
  assert.deepEqual(statusCounts(findings), { todo: 7, progress: 2, review: 1, fixed: 0, ignored: 0 })
  const statuses = { 'meta-title-issues': 'review', 'heading-tag-issues': 'ignored' }
  assert.deepEqual(statusCounts(findings, statuses), { todo: 6, progress: 1, review: 2, fixed: 0, ignored: 1 })
  assert.deepEqual(priorityCounts(findings, statuses), { high: 1, medium: 6, low: 0 })
  assert.deepEqual(byPriority(findings), { high: 2, medium: 7, low: 1 }) // the audit's own counts don't move
  const onpage = areaCounts(findings, statuses).find((x) => x.id === 'onpage')
  assert.deepEqual([onpage.open, onpage.total], [3, 5])
})

test('fixFirst: the High findings, in page order', () => {
  const { findings } = buildGeoTechAudit(geoTechAuditSample)
  assert.deepEqual(fixFirst(findings).map((f) => f.id), ['meta-title-issues', 'missing-or-placeholder-open-graph-share-image'])
})

test('sinceLastAudit: new, fixed and still open, matched by title; none on a first audit', () => {
  const { findings } = buildGeoTechAudit(geoTechAuditSample)
  const s = sinceLastAudit(findings, geoTechAuditSample.previous)
  assert.equal(s.date, 'Nov 18')
  assert.deepEqual([...s.added].sort(), ['heavy-eager-loaded-media-on-key-pages', 'missing-alt-text-alt-attributes-and-size-attributes', 'no-faqs-or-faq-schema-on-key-pages'])
  assert.deepEqual(s.fixed.map((f) => f.title).sort(), ['Internal links to redirecting URLs', 'Low Core Web Vitals scores'])
  assert.equal(s.stillOpen.length, 7)
  assert.equal(sinceLastAudit(findings, null), null)
  assert.equal(buildGeoTechAudit(geoTechAuditSample, { first: true }).since, null)
})

// ---- round 2
import {
  areaRows, breadcrumbTrail, cutText, faqItems, getGeoTechAudit, headingIssues, healthScore, initialReview, parseJsonLd,
  reviewProgress, reviewReducer, scoreTrend, sortAreas, splitFixed, summarize,
} from './geoTechAudit.js'

test('healthScore: weight lost over the worst case (3 per check), explained in one line', () => {
  assert.equal(healthScore({ byPriority: { high: 2, medium: 7, low: 1 }, checksRun: 18 }), 61) // 1 − 21/54
  assert.equal(healthScore({ byPriority: { high: 0, medium: 0, low: 0 }, checksRun: 18 }), 100)
  assert.equal(healthScore({ byPriority: { high: 18 }, checksRun: 18 }), 0)
  assert.equal(healthScore({ byPriority: { high: 1 } }), null) // no checks run: no number
})

test('scoreTrend: the score now and its change since the audit before', () => {
  const t = scoreTrend(geoTechAuditSample.history)
  assert.deepEqual([t.score, t.change, t.since], [61, -4, 'Nov 18']) // Nov 18: 1 − 19/54 = 65
  assert.equal(scoreTrend(geoTechAuditSample.history.slice(0, 1)).change, null)
})

test('the newest history entry matches the report', () => {
  const a = getGeoTechAudit()
  const [h] = geoTechAuditSample.history
  assert.equal(h.totalFindings, a.findings.length)
  assert.deepEqual(h.byPriority, byPriority(a.findings))
  for (const g of a.areas) assert.equal(h.byArea[g.id], g.findings.length)
  assert.equal(h.checksRun, a.findings.length + a.passed.length)
})

test('areaRows: a series per area, oldest first; the change since the audit before; open counts follow statuses', () => {
  const a = getGeoTechAudit()
  const rows = areaRows(a.findings, a.history)
  const crawl = rows.find((r) => r.id === 'crawlability')
  assert.deepEqual(crawl.series, [3, 3, 2, 1])
  assert.equal(crawl.change, -1)
  assert.equal(rows.find((r) => r.id === 'onpage').change, 2)
  const after = areaRows(a.findings, a.history, { 'meta-title-issues': 'review' })
  assert.equal(after.find((r) => r.id === 'onpage').open, 4)
  assert.equal(rows.find((r) => r.id === 'structure').open, 1) // the nav finding waits in For review
})

test('sortAreas: by change or open count, either way; ties keep the area order', () => {
  const a = getGeoTechAudit()
  const rows = areaRows(a.findings, a.history)
  assert.deepEqual(sortAreas(rows, 'change', 'asc').map((r) => r.id), ['crawlability', 'structure', 'social', 'performance', 'onpage'])
  assert.deepEqual(sortAreas(rows, 'open', 'desc').map((r) => r.id).slice(0, 2), ['onpage', 'crawlability'])
  assert.equal(sortAreas(rows), rows)
})

test('summarize: written from the audit only', () => {
  const s = summarize(getGeoTechAudit())
  assert.equal(s.headline, 'Two fixes clear both High issues')
  assert.equal(s.line, 'Meta title issues on 3 pages and missing or placeholder Open Graph share image on 7 pages come first; 7 Medium and 1 Low after that.')
  assert.deepEqual(s.points.map((p) => p.id), ['new', 'fixed', 'area', 'page', 'snippets'])
  assert.match(s.points[2].text, /^On-page content and metadata holds half the findings\.$/)
  assert.equal(s.points[3].text, 'Learning Center shows up in 8 findings, more than any other page.')
  const first = summarize(getGeoTechAudit(true))
  assert.ok(!first.points.some((p) => p.id === 'new' || p.id === 'fixed')) // a first audit has nothing to compare
})

test('reviewProgress: High first; reviewed = For review, Fixed or Ignored; next = the first still open', () => {
  const { findings } = getGeoTechAudit()
  const p0 = reviewProgress(findings)
  assert.deepEqual([p0.reviewed, p0.total, p0.next.id], [1, 10, 'meta-title-issues']) // the nav finding is in For review
  const p1 = reviewProgress(findings, { 'meta-title-issues': 'review', 'missing-or-placeholder-open-graph-share-image': 'ignored' })
  assert.equal(p1.reviewed, 3)
  assert.deepEqual(p1.segments.slice(0, 3), ['review', 'ignored', 'todo'])
  assert.equal(p1.next.priority, 'medium')
})

test('splitFixed: fixed rows leave their place for the group at the end; ignored ones stay', () => {
  const { areas } = getGeoTechAudit()
  const onpage = areas.find((g) => g.id === 'onpage').findings
  const { active, fixed } = splitFixed(onpage, { 'meta-title-issues': 'fixed', 'heading-tag-issues': 'ignored' })
  assert.deepEqual(fixed.map((f) => f.id), ['meta-title-issues'])
  assert.equal(active.length, 4)
  assert.ok(active.some((f) => f.id === 'heading-tag-issues'))
})

test('reviewReducer: every change can be undone, in reverse order, back to nothing set', () => {
  let s = initialReview()
  s = reviewReducer(s, { type: 'set', key: 'a', status: 'fixed' })
  s = reviewReducer(s, { type: 'set', key: 'a', status: 'ignored' })
  s = reviewReducer(s, { type: 'set', key: 'a|/x', status: 'fixed' })
  assert.deepEqual(s.statuses, { a: 'ignored', 'a|/x': 'fixed' })
  s = reviewReducer(s, { type: 'undo' })
  assert.deepEqual(s.statuses, { a: 'ignored' })
  s = reviewReducer(s, { type: 'undo' })
  assert.deepEqual(s.statuses, { a: 'fixed' })
  s = reviewReducer(s, { type: 'undo' })
  assert.deepEqual(s.statuses, {})
  assert.equal(reviewReducer(s, { type: 'undo' }), s) // nothing left to undo
  assert.equal(reviewReducer(s, { type: 'set', key: 'b', status: undefined }), s)
})

test('visual helpers: snippet cut, heading issues, schema previews', () => {
  assert.deepEqual(cutText('Short', 60), { shown: 'Short', cut: '', length: 5, over: false })
  const c = cutText('a'.repeat(30) + ' ' + 'b'.repeat(40), 60)
  assert.equal(c.over, true)
  assert.equal(c.length, 71)
  const h = headingIssues([{ level: 1, text: 'A' }, { level: 1, text: 'B' }, { level: 3, text: 'C' }, { level: 2, text: 'D' }])
  assert.deepEqual(h.map((x) => x.issue), [null, 'extra-h1', 'skip', null])
  const { findings } = getGeoTechAudit()
  const bc = findings.find((f) => f.id === 'pages-lack-breadcrumblist-structured-data').visual
  assert.deepEqual(breadcrumbTrail(parseJsonLd(bc.jsonld)), ['Reverse mortgage', 'HECM'])
  const faq = findings.find((f) => f.id === 'no-faqs-or-faq-schema-on-key-pages').visual
  assert.equal(faqItems(parseJsonLd(faq.jsonld))[0].q, 'Who qualifies for a HECM?')
  assert.equal(parseJsonLd('{nope'), null)
})

import {
  activeFilterCount, areaChips, boardColumns, byPriority, collapseEvents, commentCount, filterFindings, headlineOf, manualStatus,
  markedFixedNote, orderFindings, reauditMoves,
} from './geoTechAudit.js'
test('markedFixedNote: counts findings in For review; follows marks and undo; pages don’t count', () => {
  const { findings } = getGeoTechAudit()
  assert.equal(markedFixedNote(findings), '1 marked fixed, re-run to confirm') // saved: the nav finding
  assert.equal(markedFixedNote(getGeoTechAudit(true).findings), null) // a first audit
  let st = initialReview()
  st = reviewReducer(st, { type: 'set', key: 'meta-title-issues', status: manualStatus('fixed') })
  assert.equal(markedFixedNote(findings, st.statuses), '2 marked fixed, re-run to confirm')
  st = reviewReducer(st, { type: 'set', key: 'missing-meta-descriptions|x', status: 'review' })
  st = reviewReducer(st, { type: 'set', key: 'navigation-duplicated-in-page-markup', status: 'ignored' })
  assert.equal(markedFixedNote(findings, st.statuses), '1 marked fixed, re-run to confirm')
  st = reviewReducer(reviewReducer(st, { type: 'undo' }), { type: 'undo' })
  assert.equal(markedFixedNote(findings, st.statuses), '2 marked fixed, re-run to confirm')
})

// ---- round 3
test('manualStatus: a manual Fixed lands in For review; other moves stand', () => {
  assert.equal(manualStatus('fixed'), 'review')
  for (const s of ['todo', 'progress', 'review', 'ignored']) assert.equal(manualStatus(s), s)
})

test('boardColumns: four columns in order; Ignored stays in To fix; confirmed fixes in Fixed', () => {
  const a = getGeoTechAudit()
  const cols = boardColumns([...a.findings, ...a.resolved])
  assert.deepEqual(cols.map((c) => c.id), ['todo', 'progress', 'review', 'fixed'])
  assert.deepEqual(cols.map((c) => c.cards.length), [7, 2, 1, 2])
  const moved = boardColumns(a.findings, { 'heading-tag-issues': 'ignored', 'meta-title-issues': 'todo' })
  assert.deepEqual(moved.map((c) => c.cards.length), [8, 1, 1, 0])
  const first = boardColumns(getGeoTechAudit(true).findings) // a first audit: everything To fix, the rest empty
  assert.deepEqual(first.map((c) => c.cards.length), [10, 0, 0, 0])
})

test('reauditMoves: For review and no longer found → Fixed; still found → back to To fix, with events', () => {
  const { findings } = getGeoTechAudit()
  const statuses = { 'meta-title-issues': 'review' }
  const r = reauditMoves(findings, statuses, ['navigation-duplicated-in-page-markup'], '2026-12-02T16:20:00Z')
  assert.deepEqual(r.patch, { 'navigation-duplicated-in-page-markup': 'fixed', 'meta-title-issues': 'todo' })
  assert.equal(r.events['navigation-duplicated-in-page-markup'].type, 'confirmed')
  assert.deepEqual(r.events['meta-title-issues'], { type: 'reaudit', at: '2026-12-02T16:20:00Z', pages: 3 })
  assert.deepEqual(reauditMoves(findings, { 'navigation-duplicated-in-page-markup': 'todo' }, [], 'x').patch, {}) // nothing in For review
})

test('filterFindings: areas, priorities, assignees (none = unassigned) and New combine; empty sets mean all', () => {
  const a = getGeoTechAudit()
  const none = { areas: new Set(), priorities: new Set(), assignees: new Set(), onlyNew: false }
  assert.equal(filterFindings(a.findings, none).length, 10)
  assert.equal(activeFilterCount(none), 0)
  const high = { ...none, priorities: new Set(['high']) }
  assert.deepEqual(filterFindings(a.findings, high).map((f) => f.id), ['meta-title-issues', 'missing-or-placeholder-open-graph-share-image'])
  const harshOnPage = { ...none, areas: new Set(['onpage']), assignees: new Set(['u2']) }
  assert.deepEqual(filterFindings(a.findings, harshOnPage).map((f) => f.id), ['meta-title-issues'])
  const unassigned = filterFindings(a.findings, { ...none, assignees: new Set(['none']) })
  assert.equal(unassigned.length, 6)
  const fresh = filterFindings(a.findings, { ...none, onlyNew: true }, { isNew: a.isNew })
  assert.equal(fresh.length, 3)
  assert.equal(activeFilterCount({ ...harshOnPage, onlyNew: true }), 3)
})

test('orderFindings: priority, pages affected, newest found', () => {
  const { findings } = getGeoTechAudit()
  assert.deepEqual(orderFindings(findings, 'priority').slice(0, 3).map((f) => f.n), [5, 9, 1])
  assert.equal(orderFindings(findings, 'pages')[0].id, 'navigation-duplicated-in-page-markup') // 11 pages
  const newest = orderFindings(findings, 'newest').slice(0, 3).map((f) => f.id)
  assert.deepEqual(newest.sort(), ['heavy-eager-loaded-media-on-key-pages', 'missing-alt-text-alt-attributes-and-size-attributes', 'no-faqs-or-faq-schema-on-key-pages'])
})

test('areaChips: open count now and the change since the audit before', () => {
  const a = getGeoTechAudit()
  const chips = areaChips(a.findings, a.history)
  assert.deepEqual(chips.map((c) => [c.id, c.open, c.change]), [['crawlability', 1, -1], ['structure', 1, 0], ['onpage', 5, 2], ['social', 1, 0], ['performance', 1, 0]])
})

test('collapseEvents: oldest first, the latest 4 shown, the rest behind "Show n more"; a single hidden one isn’t hidden', () => {
  const ev = (d) => ({ type: 'x', at: `2026-11-${d}T00:00:00Z` })
  const list = [ev('09'), ev('03'), ev('05'), ev('01'), ev('07'), ev('11'), ev('13')]
  const c = collapseEvents(list)
  assert.equal(c.hidden, 3)
  assert.deepEqual(c.shown.map((e) => e.at.slice(8, 10)), ['07', '09', '11', '13'])
  assert.equal(collapseEvents(list, 4, true).shown.length, 7)
  assert.equal(collapseEvents(list.slice(0, 5)).hidden, 0) // 5 events: all shown rather than "Show 1 more"
  const meta = getGeoTechAudit().findings.find((f) => f.id === 'meta-title-issues')
  assert.equal(commentCount(meta.events), 2)
})

test('headlineOf: the summary as one sentence, numbers bold; singulars and no High read right', () => {
  const a = getGeoTechAudit()
  const text = (segs) => segs.map((x) => x.t).join('')
  assert.equal(text(headlineOf(a)), '10 issues hold back how AI reads financeofamerica.com. 2 are High.')
  assert.deepEqual(headlineOf(a).filter((x) => x.b).map((x) => x.t), ['10', '2'])
  const one = { site: a.site, findings: [{ priority: 'high' }] }
  assert.equal(text(headlineOf(one)), '1 issue holds back how AI reads financeofamerica.com. 1 is High.')
  assert.equal(text(headlineOf({ site: a.site, findings: [{ priority: 'low' }, { priority: 'medium' }] })), '2 issues hold back how AI reads financeofamerica.com. None is High.')
  assert.equal(text(headlineOf({ site: a.site, findings: [] })), 'Nothing holds back how AI reads financeofamerica.com.')
})
