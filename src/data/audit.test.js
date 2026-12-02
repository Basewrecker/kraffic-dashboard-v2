import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  areaCounts, buildFindings, buildGeoAudit, dedupePages, fixFirst, geoAuditSample, groupByArea, priorityCounts, sinceLastAudit, statusCounts,
} from './audit.js'
import { AREAS } from './auditReference.js'

const pages = [{ url: 'https://www.example.com/about', title: 'About us' }, { url: 'https://www.example.com/', title: 'Home' }]

test('dedupePages: www, trailing slash, tracking parameters and #fragments are one page', () => {
  const rows = dedupePages([
    { url: 'https://www.example.com/about', count: 1 },
    { url: 'https://example.com/about/?utm_source=footer', count: 2 },
    { url: 'https://www.example.com/about#team', count: 1 },
    { url: 'https://www.example.com/', count: 1 },
  ], pages, 'sum')
  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map((r) => [r.title, r.path, r.count]), [['About us', '/about', 4], ['Home', '/', 1]])
})

test('dedupePages: max keeps the largest count of a page’s variants; no count stays null', () => {
  assert.equal(dedupePages([{ url: 'https://a.com/x', count: 900 }, { url: 'https://a.com/x/', count: 1200 }], [], 'max')[0].count, 1200)
  const [row] = dedupePages([{ url: 'https://a.com/x' }, { url: 'https://www.a.com/x' }])
  assert.equal(row.count, null)
  assert.equal(row.title, null) // not a sampled page: no title (the row shows its path)
  assert.equal(row.sampled, false)
})

test('the sample: 10 findings, High 2 · Medium 7 · Low 1, across the 5 areas, 11 pages sampled', () => {
  const a = buildGeoAudit(geoAuditSample)
  assert.equal(a.findings.length, 10)
  assert.equal(a.pagesSampled, 11)
  assert.equal(a.date, 'Dec 2')
  assert.deepEqual(priorityCounts(a.findings), { high: 2, medium: 7, low: 1 })
  assert.deepEqual(a.areas.map((g) => g.findings.length), [2, 2, 2, 2, 2])
  assert.equal(a.site.name, 'Finance of America')
})

test('buildFindings: numbered 1…n in page order (area, then priority), affected pages deduped', () => {
  const list = buildFindings(geoAuditSample.audits[0], geoAuditSample.site)
  assert.deepEqual(list.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  const areaOrder = AREAS.map((a) => a.id)
  for (let i = 1; i < list.length; i++) assert.ok(areaOrder.indexOf(list[i - 1].area) <= areaOrder.indexOf(list[i].area))
  const meta = list.find((f) => f.id === 'meta-description-missing')
  assert.equal(meta.pages.length, 4) // the About page came in at two addresses
  assert.equal(meta.pages.find((p) => p.path === '/about-us').count, 2)
  const robots = list.find((f) => f.id === 'ai-crawlers-blocked')
  assert.match(robots.why, /Finance of America/) // {brand} filled from the site
  assert.equal(robots.siteWide, false)
  assert.equal(list.find((f) => f.id === 'llms-txt-missing').siteWide, true) // only /llms.txt, not a sampled page
})

test('groupByArea lists every area, in order, even an empty one', () => {
  const groups = groupByArea([{ id: 'x', area: 'trust' }])
  assert.deepEqual(groups.map((g) => g.id), AREAS.map((a) => a.id))
  assert.deepEqual(groups.map((g) => g.findings.length), [0, 0, 0, 1, 0])
})

test('status counts follow the team’s changes; priority and area counts count open findings only', () => {
  const { findings } = buildGeoAudit(geoAuditSample)
  const statuses = { 'ai-crawlers-blocked': 'fixed', 'slow-response': 'ignored' }
  assert.deepEqual(statusCounts(findings), { open: 10, fixed: 0, ignored: 0 })
  assert.deepEqual(statusCounts(findings, statuses), { open: 8, fixed: 1, ignored: 1 })
  assert.deepEqual(priorityCounts(findings, statuses), { high: 1, medium: 7, low: 0 })
  const access = areaCounts(findings, statuses).find((a) => a.id === 'access')
  assert.deepEqual([access.open, access.total], [1, 2])
})

test('fixFirst: the High findings, in page order', () => {
  const { findings } = buildGeoAudit(geoAuditSample)
  assert.deepEqual(fixFirst(findings).map((f) => f.id), ['ai-crawlers-blocked', 'js-only-content'])
})

test('sinceLastAudit: new, fixed and still open, matched by finding id; none on a first audit', () => {
  const [now, before] = geoAuditSample.audits
  const s = sinceLastAudit(now, before)
  assert.equal(s.date, 'Nov 18')
  assert.deepEqual(s.added.sort(), ['direct-answer-missing', 'js-only-content', 'license-in-image'])
  assert.deepEqual(s.fixed.map((f) => f.id).sort(), ['broken-links', 'canonical-missing'])
  assert.equal(s.stillOpen.length, 7)
  assert.equal(sinceLastAudit(now, null), null)
  assert.equal(buildGeoAudit(geoAuditSample, { first: true }).since, null)
})
