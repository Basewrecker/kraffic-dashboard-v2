// GEO Audit (/audit): the sample audits, shaped like an API could return them, and the pure functions that turn them
// into what the page shows (grouping by area, priority and status counts, deduped affected pages, the diff with the
// previous audit). Vocabulary and the check catalog: data/auditReference.js. Nothing here reads the DOM, so the unit
// tests load it in plain Node (data/audit.test.js).
//
// API shape (proposed; the app's adapter returns this):
//   GET /projects/:id/geo-audits            → { site, audits: [AuditSummary…] } newest first
//   GET /projects/:id/geo-audits/:auditId   → Audit
//   POST /projects/:id/geo-audits           → { id, status: 'running' }   (Run audit / Re-run)
//   GET /projects/:id/geo-audits/:auditId/progress → { pagesPlanned, checked: [url…], current: url | null }
//   PATCH /projects/:id/geo-audits/findings/:findingId { status: 'open' | 'fixed' | 'ignored' }
// Audit: { id, status: 'finished', startedAt, finishedAt, durationSeconds, pages: [{ url, title }],
//          findings: [{ id, check, priority, found, scope: 'pages' | 'site', occurrences: [{ url, count? }],
//                       fix: [{ text, code?: { lang, label, text } }], status? }],
//          passed: [{ check, detail }] }
// A finding's id is stable across audits for the same check on the same site (the "since last audit" match).
import { AREAS, AREA, CHECKS, PRIORITY } from './auditReference.js'
import { urlKey } from '../utils/spectrum.js'

// ---- the old Site Audit vocabulary, still used by the shared row parts (components/audit/parts.jsx: StatusLabel,
// ImpactMeter), which /structured-data draws with
export const STATUS = {
  fail: { label: 'Failing', rank: 0, weight: 0 },
  warn: { label: 'Needs work', rank: 1, weight: 0.5 },
  pass: { label: 'Passing', rank: 2, weight: 1 },
}
export const IMPACT = { high: { label: 'High', level: 3 }, medium: { label: 'Medium', level: 2 }, low: { label: 'Low', level: 1 } }

// ---------------------------------------------------------------------------------------------------------------
// Sample: financeofamerica.com, display name Finance of America. 11 pages sampled on Dec 2; the audit before (Nov 18)
// is kept with its findings' checks and priorities only (all the diff needs); older audits with their counts only.
const W = 'https://www.financeofamerica.com'
export const geoAuditSite = { domain: 'financeofamerica.com', name: 'Finance of America' }

const PAGES = [
  { url: `${W}/`, title: 'Finance of America: Reverse Mortgages and Home Equity' },
  { url: `${W}/reverse-mortgage`, title: 'Reverse Mortgage Loans' },
  { url: `${W}/reverse-mortgage/hecm`, title: 'HECM Reverse Mortgage' },
  { url: `${W}/reverse-mortgage/homesafe`, title: 'HomeSafe Reverse Mortgage' },
  { url: `${W}/home-equity`, title: 'Home Equity Solutions' },
  { url: `${W}/reverse-mortgage-calculator`, title: 'Reverse Mortgage Calculator' },
  { url: `${W}/learning-center`, title: 'Learning Center' },
  { url: `${W}/learning-center/how-does-a-reverse-mortgage-work`, title: 'How Does a Reverse Mortgage Work?' },
  { url: `${W}/learning-center/reverse-mortgage-pros-and-cons`, title: 'Reverse Mortgage Pros and Cons' },
  { url: `${W}/about-us`, title: 'About Finance of America' },
  { url: `${W}/contact-us`, title: 'Contact Us' },
]
const all = (count) => PAGES.map((p) => ({ url: p.url, count }))

const CURRENT = {
  id: 'aud_1202', status: 'finished', startedAt: '2026-12-02T14:02:00Z', finishedAt: '2026-12-02T14:08:12Z', durationSeconds: 372,
  pages: PAGES,
  findings: [
    {
      id: 'ai-crawlers-blocked', check: 'ai-crawlers-blocked', priority: 'high', scope: 'site',
      found: 'robots.txt disallows GPTBot, ClaudeBot and PerplexityBot on every path, so none of the 11 sampled pages can be read by them.',
      occurrences: all(3),
      fix: [
        { text: 'Open robots.txt at the site root.' },
        { text: 'Allow the AI crawlers you want to be quoted by:', code: { lang: 'robots.txt', text: 'User-agent: GPTBot\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /' } },
        { text: 'Keep your Disallow lines for private paths, such as /my-account/, under each crawler.' },
      ],
    },
    {
      id: 'llms-txt-missing', check: 'llms-txt-missing', priority: 'medium', scope: 'site',
      found: 'financeofamerica.com/llms.txt returns 404 Not Found.',
      occurrences: [{ url: `${W}/llms.txt` }],
      fix: [
        { text: 'Create /llms.txt at the site root with a one-paragraph summary.' },
        { text: 'List the pages you most want quoted, one line each:', code: { lang: 'Markdown', text: '# Finance of America\n> Reverse mortgages and home equity loans for homeowners 55 and older.\n\n## Products\n- [Reverse mortgages](https://www.financeofamerica.com/reverse-mortgage): how they work, who qualifies\n- [HECM](https://www.financeofamerica.com/reverse-mortgage/hecm): the FHA-insured reverse mortgage' } },
      ],
    },
    {
      id: 'meta-description-missing', check: 'meta-description-missing', priority: 'medium', scope: 'pages',
      found: '4 of the 11 sampled pages have no meta description, so engines write their own summary of them.',
      // the About page was reached at two addresses (a tracking link from the footer): one page, counted twice
      occurrences: [
        { url: `${W}/reverse-mortgage-calculator`, count: 1 }, { url: `${W}/learning-center/`, count: 1 },
        { url: `${W}/about-us`, count: 1 }, { url: 'https://financeofamerica.com/about-us?utm_source=footer', count: 1 }, { url: `${W}/contact-us`, count: 1 },
      ],
      fix: [
        { text: 'Write a 120–155 character description for each page that says what it answers.' },
        { text: 'Add it to the page’s head:', code: { lang: 'HTML', text: '<meta name="description"\n  content="Estimate how much you could borrow with a reverse mortgage, based on your age, home value and today’s rates.">' } },
      ],
    },
    {
      id: 'duplicate-titles', check: 'duplicate-titles', priority: 'medium', scope: 'pages',
      found: '3 pages use the same title, “Finance of America”, so engines can’t tell them apart.',
      occurrences: [{ url: `${W}/learning-center`, count: 1 }, { url: `${W}/about-us`, count: 1 }, { url: `${W}/contact-us`, count: 1 }, { url: `${W}/contact-us/#form`, count: 1 }],
      fix: [
        { text: 'Give each page a title that names its subject first, then the brand.' },
        { text: 'For example, on the Learning Center:', code: { lang: 'HTML', text: '<title>Reverse Mortgage Learning Center | Finance of America</title>' } },
      ],
    },
    {
      id: 'direct-answer-missing', check: 'direct-answer-missing', priority: 'medium', scope: 'pages',
      found: 'Both Learning Center articles open with a story; the answer to the title question starts after 340 words or more.',
      occurrences: [{ url: `${W}/learning-center/how-does-a-reverse-mortgage-work`, count: 340 }, { url: `${W}/learning-center/reverse-mortgage-pros-and-cons`, count: 410 }],
      fix: [
        { text: 'Open each article with a 2–3 sentence answer to its title.' },
        { text: 'Keep the story, below the answer:', code: { lang: 'HTML', text: '<h1>How does a reverse mortgage work?</h1>\n<p>A reverse mortgage lets homeowners 62 and older borrow against\n  their home’s equity without monthly mortgage payments. The loan\n  is repaid when the home is sold or no longer the main residence.</p>' } },
      ],
    },
    {
      id: 'heading-order', check: 'heading-order', priority: 'medium', scope: 'pages',
      found: '4 pages have more than one H1, and the product pages jump from H1 to H4.',
      occurrences: [{ url: `${W}/`, count: 2 }, { url: `${W}/reverse-mortgage`, count: 3 }, { url: `${W}/reverse-mortgage/homesafe`, count: 2 }, { url: `${W}/home-equity`, count: 2 }],
      fix: [
        { text: 'Keep one H1 per page: the page’s subject.' },
        { text: 'Make the hero slogan and the promo banner plain text, not headings.' },
        { text: 'Nest the sections in order:', code: { lang: 'Outline', text: 'H1  Reverse mortgage loans\n├ H2  How a reverse mortgage works\n│ └ H3  Who qualifies\n├ H2  Costs and fees\n└ H2  Questions to ask' } },
      ],
    },
    {
      id: 'author-date-missing', check: 'author-date-missing', priority: 'medium', scope: 'pages',
      found: 'Neither Learning Center article names an author, a reviewer, or when it was last updated.',
      occurrences: [{ url: `${W}/learning-center/how-does-a-reverse-mortgage-work` }, { url: `${W}/learning-center/reverse-mortgage-pros-and-cons` }],
      fix: [
        { text: 'Show a byline, a “Reviewed by” line with the reviewer’s credentials, and “Updated <date>” under each title.' },
        { text: 'Add the same to the article’s markup:', code: { lang: 'JSON-LD', text: '{\n  "@type": "Article",\n  "author": { "@type": "Person", "name": "Author name" },\n  "reviewedBy": { "@type": "Person", "name": "Reviewer name" },\n  "dateModified": "2026-11-20"\n}' } },
      ],
    },
    {
      id: 'license-in-image', check: 'license-in-image', priority: 'medium', scope: 'site',
      found: 'The NMLS ID and the state licensing link sit in a footer image on every page, so they can’t be read as text.',
      occurrences: all(),
      fix: [
        { text: 'Replace the footer image with text and a link:', code: { lang: 'HTML', text: '<p>Finance of America Reverse LLC · NMLS ID 2285 ·\n  <a href="https://www.nmlsconsumeraccess.org/">NMLS Consumer Access</a></p>' } },
        { text: 'Add the same ID to the Organization markup on the About page.' },
      ],
    },
    {
      id: 'js-only-content', check: 'js-only-content', priority: 'high', scope: 'pages',
      found: 'The rates table, eligibility steps and calculator results are added by JavaScript; the HTML a crawler receives has none of them.',
      occurrences: [{ url: `${W}/reverse-mortgage-calculator`, count: 4 }, { url: `${W}/reverse-mortgage/hecm`, count: 2 }, { url: `${W}/reverse-mortgage/homesafe`, count: 2 }, { url: `${W}/reverse-mortgage/homesafe/`, count: 1 }],
      fix: [
        { text: 'Render the rates table and eligibility steps on the server, in the first HTML response.' },
        { text: 'Keep the calculator, and add a worked example above it that’s in the HTML:', code: { lang: 'HTML', text: '<section id="example">\n  <h2>Example: a 70-year-old with a $500,000 home</h2>\n  <p>Estimated loan amount: about $212,000 at today’s rates.</p>\n</section>' } },
        { text: 'Check with View source (not Inspect) that the text is there.' },
      ],
    },
    {
      id: 'slow-response', check: 'slow-response', priority: 'low', scope: 'pages',
      found: '2 pages took more than 800 ms to respond; the other 9 answered in under 400 ms.',
      occurrences: [{ url: `${W}/reverse-mortgage-calculator`, count: 1240 }, { url: `${W}/learning-center`, count: 910 }],
      fix: [
        { text: 'Cache the calculator’s rate lookup for a few minutes instead of calling it on every visit.' },
        { text: 'Serve the Learning Center index from the CDN.' },
      ],
    },
  ],
  passed: [
    { check: 'robots-reachable', detail: 'Served at /robots.txt with 200 OK.' },
    { check: 'sitemap-complete', detail: 'All 11 sampled pages are in sitemap.xml.' },
    { check: 'canonical-present', detail: 'Each page points to its own address.' },
    { check: 'https-everywhere', detail: 'No page loads over plain HTTP or mixes insecure content.' },
    { check: 'enough-text', detail: 'Every sampled page has at least 300 words.' },
    { check: 'image-alt', detail: '96% of images have a text description.' },
    { check: 'about-contact-linked', detail: 'Both are in the main menu and the footer.' },
    { check: 'page-weight', detail: 'The heaviest sampled page is 1.6 MB.' },
  ],
}

// the audit before: its findings' checks and priorities (two were fixed since: the broken links and the canonicals)
const PREVIOUS = {
  id: 'aud_1118', status: 'finished', startedAt: '2026-11-18T14:01:00Z', finishedAt: '2026-11-18T14:07:40Z', durationSeconds: 400,
  pagesSampled: 11,
  findings: [
    ['ai-crawlers-blocked', 'high'], ['llms-txt-missing', 'medium'], ['meta-description-missing', 'medium'], ['duplicate-titles', 'medium'],
    ['heading-order', 'medium'], ['author-date-missing', 'medium'], ['slow-response', 'low'], ['broken-links', 'medium'], ['canonical-missing', 'low'],
  ].map(([check, priority]) => ({ id: check, check, priority })),
}
// older audits: counts only (What changed draws the trend)
const OLDER = [
  { id: 'aud_1104', status: 'finished', finishedAt: '2026-11-04T14:06:00Z', pagesSampled: 11, findingCount: 11 },
  { id: 'aud_1021', status: 'finished', finishedAt: '2026-10-21T14:05:00Z', pagesSampled: 11, findingCount: 12 },
]

// what Run audit shows while it works: the order the 11 pages are checked in (GET …/progress → checked)
export const geoAuditRun = { pagesPlanned: PAGES.length, order: PAGES.map((p) => p.url), minutes: 6 }

// the states the page can show (?audit=empty|running|report, ?first=1 for a first audit)
export const geoAuditSample = { site: geoAuditSite, audits: [CURRENT, PREVIOUS, ...OLDER] }

// ---------------------------------------------------------------------------------------------------------------
// Pure functions

export const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const plural = (n, w, ws = `${w}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? w : ws}`
const pathOf = (url) => { try { const u = new URL(url); return u.pathname.replace(/\/+$/, '') || '/' } catch { return url } }

// a finding's affected pages, one row per page: URL variants (www or not, a trailing slash, tracking parameters, a
// #fragment) are one page (utils/spectrum urlKey, the shared page key). Counts combine by agg ('sum' | 'max'); the
// title is the sampled page's (null for an address that isn't a sampled page, e.g. /llms.txt). Most first, then by path.
export function dedupePages(occurrences, pages = [], agg = 'sum') {
  const titles = new Map(pages.map((p) => [urlKey(p.url), p]))
  const rows = new Map()
  for (const o of occurrences) {
    const key = urlKey(o.url)
    const row = rows.get(key)
    const n = o.count ?? null
    if (!row) {
      const page = titles.get(key)
      rows.set(key, { key, url: page?.url ?? o.url, path: pathOf(page?.url ?? o.url), title: page?.title ?? null, sampled: !!page, count: n })
    } else if (n != null) {
      row.count = row.count == null ? n : agg === 'max' ? Math.max(row.count, n) : row.count + n
    }
  }
  return [...rows.values()].sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.path.localeCompare(b.path))
}

const areaRank = (id) => AREAS.findIndex((a) => a.id === id)
// page order: by area (AREAS order), then priority, then the most pages affected
export const byPageOrder = (a, b) => areaRank(a.area) - areaRank(b.area) || PRIORITY[a.priority].rank - PRIORITY[b.priority].rank || b.pages.length - a.pages.length

// the findings as the page shows them: catalog fields joined in, pages deduped, numbered in page order
export function buildFindings(audit, site) {
  const list = audit.findings.map((f) => {
    const c = CHECKS[f.check] ?? { area: 'indexing', title: f.check, count: null, why: '' }
    const pages = dedupePages(f.occurrences ?? [], audit.pages, c.count?.agg)
    return {
      id: f.id, check: f.check, area: c.area, title: c.title, priority: f.priority, scope: f.scope ?? 'pages',
      found: f.found ?? '', why: (c.why ?? '').replace('{brand}', site.name), fix: f.fix ?? [], countSpec: c.count,
      pages, status: f.status ?? 'open',
      // "Site-wide" when none of the rows is a sampled page (a file such as /llms.txt), else the pages affected
      siteWide: pages.length > 0 && pages.every((p) => !p.sampled),
    }
  }).sort(byPageOrder)
  return list.map((f, i) => ({ ...f, n: i + 1 }))
}

// every area in AREAS order with its findings (an area with none has an empty list)
export const groupByArea = (findings) => AREAS.map((a) => ({ ...a, findings: findings.filter((f) => f.area === a.id) }))

// the status a finding has now: the team's change on the page (statuses: { [id]: status }), else the audit's
export const statusOf = (f, statuses = {}) => statuses[f.id] ?? f.status ?? 'open'
// open findings per priority (what the summary shows); fixed and ignored ones drop out
export function priorityCounts(findings, statuses = {}) {
  const out = { high: 0, medium: 0, low: 0 }
  for (const f of findings) if (statusOf(f, statuses) === 'open') out[f.priority] += 1
  return out
}
export function statusCounts(findings, statuses = {}) {
  const out = { open: 0, fixed: 0, ignored: 0 }
  for (const f of findings) out[statusOf(f, statuses)] += 1
  return out
}
// open findings per area, every area listed
export const areaCounts = (findings, statuses = {}) => AREAS.map((a) => ({ id: a.id, label: a.label, open: findings.filter((f) => f.area === a.id && statusOf(f, statuses) === 'open').length, total: findings.filter((f) => f.area === a.id).length }))

// "Fix first": the High findings, in page order
export const fixFirst = (findings) => findings.filter((f) => f.priority === 'high')

// the diff with the audit before, matched by finding id: new (only now), fixed (only then), still open (both).
// null when there's no audit before (the first audit).
export function sinceLastAudit(current, previous) {
  if (!previous) return null
  const before = new Set(previous.findings.map((f) => f.id))
  const now = new Set(current.findings.map((f) => f.id))
  return {
    date: fmtDay(previous.finishedAt),
    added: current.findings.filter((f) => !before.has(f.id)).map((f) => f.id),
    fixed: previous.findings.filter((f) => !now.has(f.id)).map((f) => ({ id: f.id, title: CHECKS[f.check]?.title ?? f.check, priority: f.priority })),
    stillOpen: current.findings.filter((f) => before.has(f.id)).map((f) => f.id),
  }
}

// the passed checks, with their catalog title and area, in area order
export const buildPassed = (audit) => (audit.passed ?? []).map((p) => ({ ...p, title: CHECKS[p.check]?.title ?? p.check, area: CHECKS[p.check]?.area ?? 'indexing' }))
  .sort((a, b) => areaRank(a.area) - areaRank(b.area))

// the report's view model. first: show it as the first audit (no audit before it)
export function buildGeoAudit(sample = geoAuditSample, { first = false } = {}) {
  const [current, previous] = sample.audits
  const findings = buildFindings(current, sample.site)
  const since = first ? null : sinceLastAudit(current, previous)
  return {
    site: sample.site,
    id: current.id,
    date: fmtDay(current.finishedAt),
    finishedAt: current.finishedAt,
    pagesSampled: current.pages.length,
    findings,
    areas: groupByArea(findings),
    passed: buildPassed(current),
    since,
    isNew: (id) => !!since?.added.includes(id),
    history: first ? [] : sample.audits.map((a) => ({ id: a.id, finishedAt: a.finishedAt, count: a.findingCount ?? a.findings.length })),
  }
}

const cache = {}
export const getGeoAudit = (first = false) => (cache[first ? 'first' : 'report'] ??= buildGeoAudit(geoAuditSample, { first }))
export { AREAS, AREA }
