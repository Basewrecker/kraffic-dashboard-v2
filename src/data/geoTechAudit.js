// GEO Tech Audit (/reports/technical-geo-audit): a sample report in the shape the app's report builder returns
// (app_kraffic.ai lib/technical-geo-audit.js runTechnicalGeoAudit → POST /api/reports/technical-geo-audit { report }),
// and the pure functions that turn it into what the page shows. Unit tests: data/geoTechAudit.test.js.
//
// The app's report, field for field:
//   { brand, domain, date: 'Dec 2, 2026', author, pagesSampled, totalFindings, intro, summaryLead,
//     sections: [{ areaShort, heading, findings: [{ title, priority: 'High' | 'High (verify)' | 'Medium' | 'Low',
//       whatWeFound: string | string[], examples?: url[], table?: { headers, rows }, whyItMatters,
//       recommendation: string | string[] }] }] }   (sections with no findings are left out)
// What the redesign needs on top (marked EXT; proposed additions to the same response, all optional: without them
// the page falls back as noted):
//   report.finishedAt            ISO time of the audit (fallback: date)
//   report.pages: [{ url, title }]  the sampled pages with their <title> (fallback: the path stands in)
//   finding.affected: [{ url, count }] + finding.count: { label, unit, agg }  the affected pages with a per-page count
//                                (fallback: examples, no count column)
//   recommendation item { text, code: { lang, text } }  a step with a copyable snippet (fallback: plain strings)
//   report.passed: [{ areaShort, title, detail }]  the builder's checks that found nothing
//   previous: { finishedAt, findings: [{ title, priority }] }  the audit before, for "Since last audit" (the app keeps
//                                only the latest report today, in the browser)
//   history: [{ finishedAt, totalFindings }]  older audits' counts (What changed)
//   finding status (Open · Fixed · Ignored): kept per finding id; the app has no store for it yet
// A finding's id is its title, slugged: the builder's titles are fixed strings, so the same check has the same id in
// every audit (the "since last audit" match).
import { urlKey } from '../utils/spectrum.js'

// the builder's five sections, in its order (lib/technical-geo-audit.js `sections`)
export const AREAS = [
  { id: 'crawlability', short: 'Crawlability', heading: 'Crawlability and indexation', about: 'Whether crawlers can reach every page by a clean, canonical address.' },
  { id: 'structure', short: 'Site structure', heading: 'Site structure and internal linking', about: 'How pages link to each other and say where they sit.' },
  { id: 'onpage', short: 'On-page', heading: 'On-page content and metadata', about: 'Titles, descriptions, headings and FAQs AI reads first.' },
  { id: 'social', short: 'Social sharing', heading: 'Social sharing metadata', about: 'The image and card a page shows when it’s shared.' },
  { id: 'performance', short: 'Performance', heading: 'Performance', about: 'How fast key pages load for people and crawlers.' },
]
export const AREA = Object.fromEntries(AREAS.map((a) => [a.id, a]))
const areaOfShort = (short) => AREAS.find((a) => a.short === short || a.heading === short)?.id ?? 'onpage'

// Fact Check's status tokens (pages/insights/FactCheckPage.jsx: Wrong text-negative · Missing t3 · Correct t2), one per
// priority: High = the red of a failure, Medium = t2, Low = t3. Text and a 6px dot, never a fill.
export const PRIORITIES = [
  { id: 'high', label: 'High', rank: 0, text: 'text-negative', dot: 'var(--negative)' },
  { id: 'medium', label: 'Medium', rank: 1, text: 'text-stone-600', dot: 'var(--color-stone-600)' },
  { id: 'low', label: 'Low', rank: 2, text: 'text-stone-500', dot: 'var(--color-stone-400)' },
]
export const PRIORITY = Object.fromEntries(PRIORITIES.map((p) => [p.id, p]))
// the builder's priority strings → { id, verify }: "High (verify)" is High, flagged to confirm by hand
export function parsePriority(s) {
  const t = String(s ?? 'Medium').trim().toLowerCase()
  const id = t.startsWith('high') ? 'high' : t.startsWith('low') ? 'low' : 'medium'
  return { id, verify: /verify/.test(t) }
}
export const FINDING_STATUSES = [{ id: 'open', label: 'Open' }, { id: 'fixed', label: 'Fixed' }, { id: 'ignored', label: 'Ignored' }]

// ---------------------------------------------------------------------------------------------------------------
// Sample: financeofamerica.com, display name Finance of America, 11 pages sampled (the builder's homepage + 10).
const W = 'https://www.financeofamerica.com'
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
const inner = PAGES.slice(1)

const REPORT = {
  brand: 'Finance of America',
  domain: 'financeofamerica.com',
  date: 'Dec 2, 2026',
  author: '@Auden AI',
  pagesSampled: 11,
  totalFindings: 10,
  intro: 'This audit of financeofamerica.com covers 10 technical findings across crawlability, site structure, on-page content, social sharing and performance, each with examples and a recommendation.',
  summaryLead: 'The items to act on first are meta title issues and missing or placeholder Open Graph share image.',
  sections: [
    { areaShort: 'Crawlability', heading: 'Crawlability and indexation', findings: [
      {
        title: 'Non-canonical forms of internal links', priority: 'Medium',
        whatWeFound: 'Sampled pages contain internal links using `http://` or collection-scoped product URLs instead of canonical `https://` URLs.',
        examples: ['http://www.financeofamerica.com/reverse-mortgage', 'http://financeofamerica.com/learning-center', `${W}/learning-center/?utm_source=nav`],
        affected: [{ url: `${W}/`, count: 4 }, { url: `${W}/reverse-mortgage`, count: 2 }, { url: `${W}/learning-center`, count: 3 }, { url: 'https://financeofamerica.com/learning-center/', count: 1 }],
        count: { label: 'Links', unit: 'link', agg: 'sum' },
        whyItMatters: 'Linking to non-canonical variants forces redirects and splits link signals across multiple URL forms.',
        recommendation: [
          { text: 'Link to the canonical `https://www.` URL everywhere; fix the menu and footer templates first.', code: { lang: 'HTML', text: '<a href="https://www.financeofamerica.com/reverse-mortgage">Reverse mortgages</a>' } },
        ],
      },
      {
        title: 'XML sitemap lists URLs that should not be there', priority: 'Medium',
        whatWeFound: 'The XML sitemap includes non-content or utility URLs.',
        examples: [`${W}/test-landing-page`, `${W}/sample-rates.json`, `${W}/untitled-2`],
        whyItMatters: 'Non-indexable or non-content URLs in the sitemap dilute crawl priority for core commercial and editorial pages.',
        recommendation: 'List only useful, canonical URLs that return HTTP 200 in the XML sitemap.',
      },
    ] },
    { areaShort: 'Site structure', heading: 'Site structure and internal linking', findings: [
      {
        title: 'Pages lack BreadcrumbList structured data', priority: 'Medium',
        whatWeFound: 'None of the sampled pages declare `BreadcrumbList` JSON-LD structured data.',
        affected: inner.map((p) => ({ url: p.url })),
        whyItMatters: 'Clear hierarchical breadcrumbs with `BreadcrumbList` schema help search engines and AI systems understand how products, guides, and categories relate.',
        recommendation: [
          'Add category-aware breadcrumbs on inner pages.',
          { text: 'Mark them up with `BreadcrumbList` JSON-LD:', code: { lang: 'JSON-LD', text: '{\n  "@context": "https://schema.org",\n  "@type": "BreadcrumbList",\n  "itemListElement": [\n    { "@type": "ListItem", "position": 1, "name": "Reverse mortgage", "item": "https://www.financeofamerica.com/reverse-mortgage" },\n    { "@type": "ListItem", "position": 2, "name": "HECM" }\n  ]\n}' } },
        ],
      },
      {
        title: 'Navigation duplicated in page markup', priority: 'Low',
        whatWeFound: 'Sampled pages contain 3 `<nav>` landmarks in the DOM (typically separate desktop and mobile menus).',
        affected: PAGES.map((p) => ({ url: p.url, count: 3 })),
        count: { label: 'Nav blocks', unit: 'nav block', agg: 'max' },
        whyItMatters: 'Repeated navigation blocks inflate DOM size and repeat dozens of identical links on every page.',
        recommendation: 'Consolidate desktop and mobile navigation into a single responsive menu where the theme allows.',
      },
    ] },
    { areaShort: 'On-page', heading: 'On-page content and metadata', findings: [
      {
        title: 'Missing meta descriptions', priority: 'Medium',
        whatWeFound: '4 of 11 sampled pages have no meta description.',
        examples: [`${W}/reverse-mortgage-calculator`, `${W}/learning-center/`, `${W}/about-us`, 'https://financeofamerica.com/about-us?utm_source=footer', `${W}/contact-us`],
        whyItMatters: 'Unique meta descriptions improve search snippet relevance and give AI systems a clean page summary.',
        recommendation: [
          { text: 'Write a unique 140–160 character meta description for every indexable page.', code: { lang: 'HTML', text: '<meta name="description"\n  content="Estimate how much you could borrow with a reverse mortgage, based on your age, home value and today’s rates.">' } },
        ],
      },
      {
        title: 'Meta title issues', priority: 'High',
        whatWeFound: '3 sampled pages have duplicate `<title>` tags.',
        examples: [`${W}/learning-center`, `${W}/about-us`, `${W}/contact-us`, `${W}/contact-us/#form`],
        count: null,
        whyItMatters: 'Title tags are a primary relevance signal for both search engines and AI citation systems.',
        recommendation: [
          'Ensure every page has exactly one unique `<title>` tag defined inside the `<head>` section.',
          { text: 'Name the page’s subject first, then the brand:', code: { lang: 'HTML', text: '<title>Reverse Mortgage Learning Center | Finance of America</title>' } },
        ],
      },
      {
        title: 'Heading tag issues', priority: 'Medium',
        whatWeFound: '4 of 11 sampled pages have heading issues (multiple H1s or skipped heading levels such as H1 → H3).',
        examples: [`${W}/`, `${W}/reverse-mortgage`, `${W}/reverse-mortgage/homesafe`, `${W}/home-equity`],
        affected: [{ url: `${W}/`, count: 2 }, { url: `${W}/reverse-mortgage`, count: 3 }, { url: `${W}/reverse-mortgage/homesafe`, count: 2 }, { url: `${W}/home-equity`, count: 2 }],
        count: { label: 'H1 tags', unit: 'H1 tag', agg: 'max' },
        whyItMatters: 'Clean sequential heading hierarchy helps AI models and search engines parse page sections and extract direct answers.',
        recommendation: [
          'Give every page exactly one unique `<h1>`.',
          { text: 'Use heading levels in sequential order (`H1` → `H2` → `H3`) without skipping levels.', code: { lang: 'Outline', text: 'H1  Reverse mortgage loans\n├ H2  How a reverse mortgage works\n│ └ H3  Who qualifies\n├ H2  Costs and fees\n└ H2  Questions to ask' } },
        ],
      },
      {
        title: 'No FAQs or FAQ schema on key pages', priority: 'Medium',
        whatWeFound: 'None of the sampled pages include `FAQPage` JSON-LD structured data.',
        affected: [`${W}/reverse-mortgage`, `${W}/reverse-mortgage/hecm`, `${W}/reverse-mortgage/homesafe`, `${W}/home-equity`].map((url) => ({ url })),
        whyItMatters: 'Concise buyer FAQs paired with `FAQPage` schema make it significantly easier for AI answer engines to cite your pages directly.',
        recommendation: [
          'Add 5–8 specific buyer FAQs to core product/service pages.',
          { text: 'Mark them up with `FAQPage` JSON-LD:', code: { lang: 'JSON-LD', text: '{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  "mainEntity": [{\n    "@type": "Question",\n    "name": "Who qualifies for a HECM?",\n    "acceptedAnswer": { "@type": "Answer", "text": "Homeowners 62 or older who live in the home…" }\n  }]\n}' } },
        ],
      },
    ] },
    { areaShort: 'Social sharing', heading: 'Social sharing metadata', findings: [
      {
        title: 'Missing or placeholder Open Graph share image', priority: 'High',
        whatWeFound: '7 of 11 sampled pages have a missing or placeholder `og:image` tag.',
        examples: [`${W}/reverse-mortgage-calculator`, `${W}/learning-center`, `${W}/learning-center/how-does-a-reverse-mortgage-work`, `${W}/learning-center/reverse-mortgage-pros-and-cons`, `${W}/about-us`],
        affected: [`${W}/reverse-mortgage-calculator`, `${W}/learning-center`, `${W}/learning-center/how-does-a-reverse-mortgage-work`, `${W}/learning-center/reverse-mortgage-pros-and-cons`, `${W}/about-us`, `${W}/contact-us`, `${W}/home-equity`].map((url) => ({ url })),
        whyItMatters: 'When pages are shared on social networks, Slack, or messaging apps, missing share images produce blank cards and lower click-through rates.',
        recommendation: [
          { text: 'Set a branded `1200 × 630` default `og:image` across the site.', code: { lang: 'HTML', text: '<meta property="og:image" content="https://www.financeofamerica.com/og/default-1200x630.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' } },
          'Populate `og:image:width` and `og:image:height` on key pages.',
        ],
      },
    ] },
    { areaShort: 'Performance', heading: 'Performance', findings: [
      {
        title: 'Heavy eager-loaded media on key pages', priority: 'Medium',
        whatWeFound: '2 sampled pages eagerly load 14+ images without `loading="lazy"`.',
        examples: [`${W}/`, `${W}/learning-center`],
        affected: [{ url: `${W}/`, count: 14 }, { url: `${W}/learning-center`, count: 22 }],
        count: { label: 'Eager images', unit: 'image', agg: 'max' },
        whyItMatters: 'Eager-loading dozens of images delays Largest Contentful Paint (LCP) and inflates mobile transfer weight.',
        recommendation: [
          { text: 'Load only the hero/first image eagerly (`fetchpriority="high"`) and add `loading="lazy"` to below-the-fold images.', code: { lang: 'HTML', text: '<img src="hero.webp" fetchpriority="high" width="1200" height="600" alt="…">\n<img src="article-1.webp" loading="lazy" width="400" height="240" alt="…">' } },
          'Serve responsive image sizes (`srcset`) in WebP/AVIF.',
        ],
      },
    ] },
  ],
  // EXT
  finishedAt: '2026-12-02T14:08:12Z',
  pages: PAGES,
  passed: [
    { areaShort: 'Crawlability', title: 'No malformed internal links', detail: 'No internal link has a double slash in its path.' },
    { areaShort: 'Crawlability', title: 'No 429 responses', detail: 'Every sampled URL answered without rate limiting.' },
    { areaShort: 'Crawlability', title: 'No internal links to redirecting URLs', detail: 'Every sampled internal URL answered 200 at its own address.' },
    { areaShort: 'Crawlability', title: 'XML sitemap found', detail: 'Served at /sitemap.xml and listed in robots.txt.' },
    { areaShort: 'Site structure', title: 'Social profiles linked in the footer', detail: 'LinkedIn, Facebook and YouTube are all linked.' },
    { areaShort: 'On-page', title: 'Images have alt text and sizes', detail: 'No content image is missing alt text, width or height.' },
    { areaShort: 'Social sharing', title: 'Social card tags in order', detail: 'HTTPS images and large-image Twitter cards throughout.' },
    { areaShort: 'Performance', title: 'Core Web Vitals on target', detail: 'PageSpeed Insights: mobile 74, desktop 91 on the homepage.' },
  ],
}

// EXT: the audit before (titles and priorities: all the diff needs) and older audits' counts
const PREVIOUS = {
  finishedAt: '2026-11-18T14:07:40Z',
  findings: [
    ['Non-canonical forms of internal links', 'Medium'], ['Pages lack BreadcrumbList structured data', 'Medium'], ['Navigation duplicated in page markup', 'Low'],
    ['Meta title issues', 'High'], ['Missing meta descriptions', 'Medium'], ['Heading tag issues', 'Medium'], ['Missing or placeholder Open Graph share image', 'High'],
    ['Internal links to redirecting URLs', 'Low'], ['Low Core Web Vitals scores', 'High'],
  ].map(([title, priority]) => ({ title, priority })),
}
const HISTORY = [
  { finishedAt: '2026-12-02T14:08:12Z', totalFindings: 10 },
  { finishedAt: '2026-11-18T14:07:40Z', totalFindings: 9 },
  { finishedAt: '2026-11-04T14:06:00Z', totalFindings: 11 },
  { finishedAt: '2026-10-21T14:05:00Z', totalFindings: 12 },
]

export const geoTechAuditSample = { report: REPORT, previous: PREVIOUS, history: HISTORY }
// Run: the builder fetches the homepage and sitemap, then the sampled pages; the page shows them as they finish
// (EXT: GET …/progress → { pagesPlanned, checked: [url…] }). minutes: what the empty state promises.
export const geoTechAuditRun = { pagesPlanned: PAGES.length, order: PAGES.map((p) => p.url), minutes: 2 }

// ---------------------------------------------------------------------------------------------------------------
// Pure functions

export const plural = (n, w, ws = `${w}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? w : ws}`
export const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const pathOf = (url) => { try { return new URL(url).pathname.replace(/\/+$/, '') || '/' } catch { return url } }

// a finding's affected pages, one row per page: URL variants (www or not, http or https, a trailing slash, tracking
// parameters, a #fragment) are one page (utils/spectrum urlKey, the shared page key). Counts combine by agg ('sum' |
// 'max'); the title is the sampled page's (null for an address that isn't a sampled page). Most first, then by path.
export function dedupePages(occurrences, pages = [], agg = 'sum') {
  const titles = new Map(pages.map((p) => [urlKey(p.url), p]))
  const rows = new Map()
  for (const o of occurrences) {
    const key = urlKey(o.url)
    const row = rows.get(key)
    const n = o.count ?? null
    if (!row) {
      const page = titles.get(key)
      const url = page?.url ?? o.url.replace(/^http:/, 'https:')
      rows.set(key, { key, url, path: pathOf(url), title: page?.title ?? null, sampled: !!page, count: n })
    } else if (n != null) {
      row.count = row.count == null ? n : agg === 'max' ? Math.max(row.count, n) : row.count + n
    }
  }
  return [...rows.values()].sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.path.localeCompare(b.path))
}

const list = (x) => (Array.isArray(x) ? x : x ? [x] : [])
// recommendation (string | string[] | { text, code }[]) → steps [{ text, code? }]
export const stepsOf = (rec) => list(rec).map((r) => (typeof r === 'string' ? { text: r } : { text: r.text, code: r.code ?? null }))

// the findings as the page shows them, numbered 1…n in the builder's order (section by section), as the app numbers
// them. Each: id, area, priority { id, verify }, found (string[]), pages (deduped), steps, count spec.
export function buildFindings(report) {
  let n = 0
  return (report.sections ?? []).flatMap((sec) => (sec.findings ?? []).map((f) => {
    const p = parsePriority(f.priority)
    const occ = f.affected ?? (f.examples ?? []).map((url) => ({ url }))
    const pages = dedupePages(occ, report.pages ?? [], f.count?.agg)
    n += 1
    return {
      id: slug(f.title), n, title: f.title, area: areaOfShort(sec.areaShort ?? sec.heading),
      priority: p.id, verify: p.verify, found: list(f.whatWeFound), table: f.table ?? null,
      why: f.whyItMatters ?? '', steps: stepsOf(f.recommendation), countSpec: f.count ?? null, pages,
      // no page list at all (a site-level check): "Site-wide"
      siteWide: pages.length === 0,
    }
  }))
}

// every area in AREAS order with its findings (an area with none has an empty list)
export const groupByArea = (findings) => AREAS.map((a) => ({ ...a, findings: findings.filter((f) => f.area === a.id) }))
export const statusOf = (f, statuses = {}) => statuses[f.id] ?? 'open'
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
export const areaCounts = (findings, statuses = {}) => AREAS.map((a) => ({
  id: a.id, label: a.heading, short: a.short,
  open: findings.filter((f) => f.area === a.id && statusOf(f, statuses) === 'open').length,
  total: findings.filter((f) => f.area === a.id).length,
}))
// "Fix first": the High findings, in page order
export const fixFirst = (findings) => findings.filter((f) => f.priority === 'high')

// the diff with the audit before, matched by finding id (the slugged title): new (only now), fixed (only then), still
// open (both). null when there's no audit before.
export function sinceLastAudit(findings, previous) {
  if (!previous) return null
  const before = new Map(previous.findings.map((f) => [slug(f.title), f]))
  const now = new Set(findings.map((f) => f.id))
  return {
    date: fmtDay(previous.finishedAt),
    added: findings.filter((f) => !before.has(f.id)).map((f) => f.id),
    fixed: [...before].filter(([id]) => !now.has(id)).map(([id, f]) => ({ id, title: f.title, priority: parsePriority(f.priority).id })),
    stillOpen: findings.filter((f) => before.has(f.id)).map((f) => f.id),
  }
}

export const buildPassed = (report) => (report.passed ?? []).map((p) => ({ ...p, id: slug(p.title), area: areaOfShort(p.areaShort) }))
  .sort((a, b) => AREAS.findIndex((x) => x.id === a.area) - AREAS.findIndex((x) => x.id === b.area))

// the page's view model. first: show it as the first audit (no audit before it)
export function buildGeoTechAudit(sample = geoTechAuditSample, { first = false } = {}) {
  const r = sample.report
  const findings = buildFindings(r)
  const since = first ? null : sinceLastAudit(findings, sample.previous)
  const finishedAt = r.finishedAt ?? new Date(`${r.date} 12:00 UTC`).toISOString()
  return {
    site: { name: r.brand, domain: r.domain },
    author: r.author,
    date: fmtDay(finishedAt),
    finishedAt,
    pagesSampled: r.pagesSampled,
    findings,
    areas: groupByArea(findings),
    passed: buildPassed(r),
    since,
    isNew: (id) => !!since?.added.includes(id),
    history: first ? [] : (sample.history ?? []).map((h) => ({ finishedAt: h.finishedAt, count: h.totalFindings })),
  }
}

const cache = {}
export const getGeoTechAudit = (first = false) => (cache[first ? 'first' : 'report'] ??= buildGeoTechAudit(geoTechAuditSample, { first }))
