// GEO Audit reference: the vocabulary every audit uses (areas, priorities, finding statuses) and the check catalog.
// An audit (data/audit.js) names a check by its id; the catalog says which area it belongs to, its title, what the
// affected-pages table counts, and why it matters. Per-audit text (what we found, the fix steps and their snippets)
// comes with the audit, because the API writes it from what it saw on the site.
//
// The five areas split the old Site Audit's three check groups (technical · content · speed):
//   technical → access (robots.txt, llms.txt, AI crawlers) + indexing (titles, descriptions, canonicals, links, HTTPS)
//   content   → content (headings, direct answers, text, images) + trust (author, date, licensing, about / contact)
//   speed     → rendering (what a crawler sees without JavaScript, response time, page weight)

// in this order everywhere: the summary, the table of contents, the sections, the PDF
export const AREAS = [
  { id: 'access', label: 'AI crawler access', about: 'Whether AI crawlers are let in and told what to read.' },
  { id: 'indexing', label: 'Indexing and metadata', about: 'Titles, descriptions and canonicals engines use to file each page.' },
  { id: 'content', label: 'Content structure', about: 'Headings and answers AI can lift as a quote.' },
  { id: 'trust', label: 'Trust signals', about: 'Who wrote it, when, and who stands behind it.' },
  { id: 'rendering', label: 'Rendering and speed', about: 'What a crawler sees without running scripts, and how fast.' },
]
export const AREA = Object.fromEntries(AREAS.map((a) => [a.id, a]))

// Fact Check's status tokens (pages/insights/FactCheckPage.jsx STATUS: Wrong text-negative · Missing t3 · Correct t2),
// one per priority: High = the red of a failure, Medium = t2 grey, Low = t3 grey. Text and a 6px dot, never a fill.
export const PRIORITIES = [
  { id: 'high', label: 'High', rank: 0, text: 'text-negative', dot: 'var(--negative)' },
  { id: 'medium', label: 'Medium', rank: 1, text: 'text-stone-600', dot: 'var(--color-stone-600)' },
  { id: 'low', label: 'Low', rank: 2, text: 'text-stone-500', dot: 'var(--color-stone-400)' },
]
export const PRIORITY = Object.fromEntries(PRIORITIES.map((p) => [p.id, p]))

// what the team has done about a finding (changeable on the page; the API would keep it per finding)
export const FINDING_STATUSES = [
  { id: 'open', label: 'Open' },
  { id: 'fixed', label: 'Fixed' },
  { id: 'ignored', label: 'Ignored' },
]

// The check catalog. count: what the affected-pages table counts on each page ({ label, unit, agg }); agg 'sum' adds
// the counts of a page's URL variants together, 'max' keeps the largest (a response time, words before the answer).
// null: no count column. why: one line; {brand} is the site's display name. Passed checks have no why.
export const CHECKS = {
  'ai-crawlers-blocked': { area: 'access', title: 'AI crawlers are blocked in robots.txt', count: { label: 'Crawlers blocked', unit: 'crawler', agg: 'max' },
    why: 'An engine that can’t crawl a page can only quote what other sites say about {brand}.' },
  'llms-txt-missing': { area: 'access', title: 'No llms.txt file', count: null,
    why: 'llms.txt gives AI crawlers a short map of the site and the pages you most want quoted.' },
  'robots-reachable': { area: 'access', title: 'robots.txt is reachable', count: null },
  'sitemap-complete': { area: 'access', title: 'The XML sitemap lists every sampled page', count: null },

  'meta-description-missing': { area: 'indexing', title: 'Pages without a meta description', count: { label: 'URLs', unit: 'URL', agg: 'sum' },
    why: 'Engines often quote the meta description as the page summary; without one they pick a random paragraph.' },
  'duplicate-titles': { area: 'indexing', title: 'Pages share the same title', count: { label: 'URLs', unit: 'URL', agg: 'sum' },
    why: 'When titles repeat, engines can’t tell the pages apart and tend to cite only one of them.' },
  'canonical-missing': { area: 'indexing', title: 'Pages without a canonical tag', count: null,
    why: 'Without a canonical URL, mentions and links are split between copies of the same page.' },
  'broken-links': { area: 'indexing', title: 'Linked pages return 404', count: { label: 'Links', unit: 'link', agg: 'sum' },
    why: 'A crawler that hits a dead link stops there.' },
  'canonical-present': { area: 'indexing', title: 'Every page names its canonical URL', count: null },
  'https-everywhere': { area: 'indexing', title: 'Every page is served over HTTPS', count: null },

  'direct-answer-missing': { area: 'content', title: 'Articles don’t open with a direct answer', count: { label: 'Words before the answer', unit: 'word', agg: 'max' },
    why: 'AI quotes short, self-contained passages; a 40–60 word answer under the title is the easiest thing to cite.' },
  'heading-order': { area: 'content', title: 'Broken heading order', count: { label: 'H1 tags', unit: 'H1 tag', agg: 'max' },
    why: 'Engines split a page into answerable sections by its headings; broken nesting merges unrelated sections.' },
  'enough-text': { area: 'content', title: 'Pages have enough text to quote', count: null },
  'image-alt': { area: 'content', title: 'Images have alt text', count: null },

  'author-date-missing': { area: 'trust', title: 'Articles show no author or review date', count: null,
    why: 'For money advice, engines weigh who wrote it and when; unattributed, undated pages are cited less.' },
  'license-in-image': { area: 'trust', title: 'The NMLS licence number is only in an image', count: null,
    why: 'Engines look for licensing in text to decide whether a lender is safe to recommend.' },
  'about-contact-linked': { area: 'trust', title: 'About and Contact are linked from every page', count: null },

  'js-only-content': { area: 'rendering', title: 'Key content appears only after JavaScript runs', count: { label: 'Blocks hidden', unit: 'block', agg: 'max' },
    why: 'Most AI crawlers don’t run JavaScript, so they read these pages as nearly empty.' },
  'slow-response': { area: 'rendering', title: 'Slow server response', count: { label: 'Response', unit: 'ms', agg: 'max' },
    why: 'Slow pages get dropped from a crawl before they’re read in full.' },
  'page-weight': { area: 'rendering', title: 'Pages are under 2 MB', count: null },
}
