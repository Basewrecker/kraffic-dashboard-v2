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
  assert.deepEqual([onpage.open, onpage.total], [3, 4])
})

test('fixFirst: the High findings, in page order', () => {
  const { findings } = buildGeoTechAudit(geoTechAuditSample)
  assert.deepEqual(fixFirst(findings).map((f) => f.id), ['meta-title-issues', 'missing-or-placeholder-open-graph-share-image'])
})

test('sinceLastAudit: new, fixed and still open, matched by title; none on a first audit', () => {
  const { findings } = buildGeoTechAudit(geoTechAuditSample)
  const s = sinceLastAudit(findings, geoTechAuditSample.previous)
  assert.equal(s.date, 'Nov 18')
  assert.deepEqual([...s.added].sort(), ['heavy-eager-loaded-media-on-key-pages', 'no-faqs-or-faq-schema-on-key-pages', 'xml-sitemap-lists-urls-that-should-not-be-there'])
  assert.deepEqual(s.fixed.map((f) => f.title).sort(), ['Internal links to redirecting URLs', 'Low Core Web Vitals scores'])
  assert.equal(s.stillOpen.length, 7)
  assert.equal(sinceLastAudit(findings, null), null)
  assert.equal(buildGeoTechAudit(geoTechAuditSample, { first: true }).since, null)
})
