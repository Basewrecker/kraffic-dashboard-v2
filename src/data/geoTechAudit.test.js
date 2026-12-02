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
  assert.deepEqual(priorityCounts(a.findings), { high: 2, medium: 7, low: 1 })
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

test('status counts follow the team’s changes; priority and area counts count open findings only', () => {
  const { findings } = buildGeoTechAudit(geoTechAuditSample)
  const statuses = { 'meta-title-issues': 'fixed', 'navigation-duplicated-in-page-markup': 'ignored' }
  assert.deepEqual(statusCounts(findings), { open: 10, fixed: 0, ignored: 0 })
  assert.deepEqual(statusCounts(findings, statuses), { open: 8, fixed: 1, ignored: 1 })
  assert.deepEqual(priorityCounts(findings, statuses), { high: 1, medium: 7, low: 0 })
  const onpage = areaCounts(findings, statuses).find((x) => x.id === 'onpage')
  assert.deepEqual([onpage.open, onpage.total], [4, 5])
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
  assert.deepEqual(h.byPriority, priorityCounts(a.findings))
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
  const after = areaRows(a.findings, a.history, { 'meta-title-issues': 'fixed' })
  assert.equal(after.find((r) => r.id === 'onpage').open, 4)
})

test('sortAreas: by change or open count, either way; ties keep the area order', () => {
  const a = getGeoTechAudit()
  const rows = areaRows(a.findings, a.history)
  assert.deepEqual(sortAreas(rows, 'change', 'asc').map((r) => r.id), ['crawlability', 'structure', 'social', 'performance', 'onpage'])
  assert.deepEqual(sortAreas(rows, 'open', 'desc').map((r) => r.id).slice(0, 2), ['onpage', 'structure'])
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

test('reviewProgress: High first; reviewed = fixed or ignored; next = the first still open', () => {
  const { findings } = getGeoTechAudit()
  const p0 = reviewProgress(findings)
  assert.deepEqual([p0.reviewed, p0.total, p0.next.id], [0, 10, 'meta-title-issues'])
  const p1 = reviewProgress(findings, { 'meta-title-issues': 'fixed', 'missing-or-placeholder-open-graph-share-image': 'ignored' })
  assert.equal(p1.reviewed, 2)
  assert.deepEqual(p1.segments.slice(0, 3), ['fixed', 'ignored', 'open'])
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

import { markedFixedNote } from './geoTechAudit.js'
test('markedFixedNote: the line under the score follows marks and undo; pages don’t count', () => {
  const { findings } = getGeoTechAudit()
  assert.equal(markedFixedNote(findings), null)
  let st = initialReview()
  st = reviewReducer(st, { type: 'set', key: 'meta-title-issues', status: 'fixed' })
  assert.equal(markedFixedNote(findings, st.statuses), '1 marked fixed, re-run to confirm')
  st = reviewReducer(st, { type: 'set', key: 'heading-tag-issues', status: 'fixed' })
  st = reviewReducer(st, { type: 'set', key: 'missing-meta-descriptions|x', status: 'fixed' })
  st = reviewReducer(st, { type: 'set', key: 'navigation-duplicated-in-page-markup', status: 'ignored' })
  assert.equal(markedFixedNote(findings, st.statuses), '2 marked fixed, re-run to confirm')
  st = reviewReducer(reviewReducer(reviewReducer(st, { type: 'undo' }), { type: 'undo' }), { type: 'undo' })
  assert.equal(markedFixedNote(findings, st.statuses), '1 marked fixed, re-run to confirm')
  st = reviewReducer(st, { type: 'undo' })
  assert.equal(markedFixedNote(findings, st.statuses), null)
})
