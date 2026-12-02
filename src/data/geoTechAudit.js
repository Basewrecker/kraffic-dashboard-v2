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
// priority. Round 2 (owner, 2026-12-02): High red, Medium amber (--caution), Low grey, as the row's thin left bar and
// the pill's dot; the pill's text stays red / ink / t3. Never a fill.
export const PRIORITIES = [
  { id: 'high', label: 'High', rank: 0, text: 'text-negative', dot: 'var(--negative)' },
  { id: 'medium', label: 'Medium', rank: 1, text: 'text-stone-700', dot: 'var(--caution)' },
  { id: 'low', label: 'Low', rank: 2, text: 'text-stone-500', dot: 'var(--color-stone-400)' },
]
export const PRIORITY = Object.fromEntries(PRIORITIES.map((p) => [p.id, p]))
// the builder's priority strings → { id, verify }: "High (verify)" is High, flagged to confirm by hand
export function parsePriority(s) {
  const t = String(s ?? 'Medium').trim().toLowerCase()
  const id = t.startsWith('high') ? 'high' : t.startsWith('low') ? 'low' : 'medium'
  return { id, verify: /verify/.test(t) }
}
// Round 3 (owner, 2026-12-02): a finding moves across a board. To fix · In progress · For review · Fixed, plus Ignored
// (kept out of the counts). A manual "Fixed" lands in For review ("Re-run to confirm"); only a re-audit that no longer
// finds it moves it to Fixed.
export const BOARD = [
  { id: 'todo', label: 'To fix' }, { id: 'progress', label: 'In progress' }, { id: 'review', label: 'For review' }, { id: 'fixed', label: 'Fixed' },
]
export const STATUS_LABEL = { todo: 'To fix', progress: 'In progress', review: 'For review', fixed: 'Fixed', ignored: 'Ignored' }
// the status menu's choices (Fixed is offered and lands in For review)
export const FINDING_STATUSES = [...BOARD, { id: 'ignored', label: 'Ignored' }]
export const isOpen = (s) => s === 'todo' || s === 'progress'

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
// the two schema snippets the recommendations give (also what the search previews are drawn from)
const BREADCRUMB_JSON = '{\n  "@context": "https://schema.org",\n  "@type": "BreadcrumbList",\n  "itemListElement": [\n    { "@type": "ListItem", "position": 1, "name": "Reverse mortgage", "item": "https://www.financeofamerica.com/reverse-mortgage" },\n    { "@type": "ListItem", "position": 2, "name": "HECM" }\n  ]\n}'
const FAQ_JSON = '{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  "mainEntity": [\n    { "@type": "Question", "name": "Who qualifies for a HECM?",\n      "acceptedAnswer": { "@type": "Answer", "text": "Homeowners 62 or older who live in the home as their main residence." } },\n    { "@type": "Question", "name": "Do I still own my home?",\n      "acceptedAnswer": { "@type": "Answer", "text": "Yes. You keep the title and stay responsible for taxes, insurance and upkeep." } }\n  ]\n}'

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
        // EXT: each link's chain as the crawl followed it, one hop at a time (the builder records hops for its redirect
        // finding; here per non-canonical link): status 200 + canonical = no redirect, the page names another URL
        visual: { kind: 'chain', chains: [
          { on: `${W}/`, from: 'http://www.financeofamerica.com/reverse-mortgage', hops: [{ status: 301, to: `${W}/reverse-mortgage` }, { status: 200 }] },
          { on: `${W}/learning-center`, from: 'http://financeofamerica.com/learning-center', hops: [{ status: 301, to: 'https://financeofamerica.com/learning-center' }, { status: 301, to: `${W}/learning-center` }, { status: 200 }] },
          { on: `${W}/reverse-mortgage`, from: `${W}/learning-center/?utm_source=nav`, hops: [{ status: 200, canonical: `${W}/learning-center` }] },
        ] },
        owner: null,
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
          { text: 'Mark them up with `BreadcrumbList` JSON-LD:', code: { lang: 'JSON-LD', text: BREADCRUMB_JSON } },
        ],
        // EXT: the page the preview shows (the JSON-LD is the step's own snippet, parsed)
        visual: { kind: 'schema', schema: 'BreadcrumbList', url: `${W}/reverse-mortgage/hecm`, title: 'HECM Reverse Mortgage', description: 'Learn how a Home Equity Conversion Mortgage works, who qualifies, and what it costs.', jsonld: BREADCRUMB_JSON },
        owner: null,
      },
      {
        title: 'Navigation duplicated in page markup', priority: 'Low',
        whatWeFound: 'Sampled pages contain 3 `<nav>` landmarks in the DOM (typically separate desktop and mobile menus).',
        affected: PAGES.map((p) => ({ url: p.url, count: 3 })),
        count: { label: 'Nav blocks', unit: 'nav block', agg: 'max' },
        whyItMatters: 'Repeated navigation blocks inflate DOM size and repeat dozens of identical links on every page.',
        recommendation: 'Consolidate desktop and mobile navigation into a single responsive menu where the theme allows.',
        owner: null,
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
        // EXT: each page's <title> and description as crawled; description null = none, and `fallback` is the page
        // text a search engine shows instead (its first paragraph)
        visual: { kind: 'serp', field: 'description', results: [
          { url: `${W}/reverse-mortgage-calculator`, title: 'Reverse Mortgage Calculator | Finance of America', description: null, fallback: 'Cookie settings. We use cookies to improve your experience. By continuing to use this site, you agree to our use of cookies and our privacy policy. Calculate…' },
          { url: `${W}/about-us`, title: 'Finance of America', description: null, fallback: 'Finance of America Reverse LLC NMLS ID 2285. Licensed in all 50 states. Equal Housing Opportunity. Our story began with a simple idea: help homeowners…' },
          { url: `${W}/learning-center`, title: 'Finance of America', description: null, fallback: 'Learning Center. Browse articles. Filter by topic: Reverse mortgage, Home equity, Retirement planning, Calculators and tools…' },
          { url: `${W}/contact-us`, title: 'Finance of America', description: null, fallback: 'Contact us. Call 1-800 Monday to Friday. Send us a message and a loan officer will get back to you within one business day.' },
        ] },
        owner: null,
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
        // EXT: the pages' titles and descriptions as crawled (the duplicate is the point), and the suggested title
        visual: { kind: 'serp', field: 'title', suggested: 'Reverse Mortgage Learning Center | Finance of America', results: [
          { url: `${W}/learning-center`, title: 'Finance of America', description: null, fallback: 'Learning Center. Browse articles. Filter by topic: Reverse mortgage, Home equity, Retirement planning, Calculators and tools…' },
          { url: `${W}/about-us`, title: 'Finance of America', description: null, fallback: 'Finance of America Reverse LLC NMLS ID 2285. Licensed in all 50 states. Equal Housing Opportunity. Our story began with a simple idea: help homeowners…' },
          { url: `${W}/contact-us`, title: 'Finance of America', description: null, fallback: 'Contact us. Call 1-800 Monday to Friday. Send us a message and a loan officer will get back to you within one business day.' },
        ] },
        owner: 'u2',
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
        // EXT: each page's H1–H3 outline in document order (the builder reads every heading tag; it keeps only counts)
        visual: { kind: 'outline', pages: [
          { url: `${W}/reverse-mortgage`, headings: [[1, 'Reverse mortgage loans'], [1, 'Unlock your home’s equity'], [3, 'Who qualifies'], [2, 'How a reverse mortgage works'], [1, 'Talk to a loan officer'], [2, 'Costs and fees']] },
          { url: `${W}/`, headings: [[1, 'Finance of America'], [1, 'Retire on your terms'], [2, 'Reverse mortgages'], [2, 'Home equity'], [3, 'Calculators']] },
          { url: `${W}/reverse-mortgage/homesafe`, headings: [[1, 'HomeSafe reverse mortgage'], [2, 'Who it’s for'], [1, 'Get started']] },
          { url: `${W}/home-equity`, headings: [[1, 'Home equity solutions'], [3, 'HomeSafe Second'], [1, 'Compare options']] },
        ].map((p) => ({ url: p.url, headings: p.headings.map(([level, text]) => ({ level, text })) })) },
        owner: null,
      },
      {
        title: 'Missing alt text, alt attributes and size attributes', priority: 'Medium',
        whatWeFound: 'Multiple images across sampled pages are missing descriptive `alt` text or explicit `width`/`height` attributes.',
        table: {
          headers: ['Page', 'Image with no alt text'],
          rows: [
            [`${W}/`, `${W}/images/hero-couple-porch.jpg`],
            [`${W}/`, `${W}/images/icon-calculator.svg`],
            [`${W}/learning-center`, `${W}/images/learning/retirement-planning.jpg`],
            [`${W}/learning-center`, `${W}/images/learning/hecm-basics.jpg`],
            [`${W}/about-us`, `${W}/images/about/leadership-team.jpg`],
          ],
        },
        affected: [`${W}/`, `${W}/learning-center`, `${W}/about-us`].map((url) => ({ url })),
        whyItMatters: 'Missing alt text hurts accessibility and image understanding; missing dimensions can cause Cumulative Layout Shift (CLS).',
        recommendation: 'Add unique, descriptive `alt` text and explicit `width` and `height` attributes on every content image.',
        // EXT: the images' sizes as fetched (thumbnails are the images themselves, from their URLs)
        visual: { kind: 'images', images: [
          { page: `${W}/`, src: `${W}/images/hero-couple-porch.jpg`, width: null, height: null },
          { page: `${W}/`, src: `${W}/images/icon-calculator.svg`, width: 48, height: 48 },
          { page: `${W}/learning-center`, src: `${W}/images/learning/retirement-planning.jpg`, width: 640, height: 360 },
          { page: `${W}/learning-center`, src: `${W}/images/learning/hecm-basics.jpg`, width: null, height: null },
          { page: `${W}/about-us`, src: `${W}/images/about/leadership-team.jpg`, width: 1200, height: 600 },
        ] },
        owner: null,
      },
      {
        title: 'No FAQs or FAQ schema on key pages', priority: 'Medium',
        whatWeFound: 'None of the sampled pages include `FAQPage` JSON-LD structured data.',
        affected: [`${W}/reverse-mortgage`, `${W}/reverse-mortgage/hecm`, `${W}/reverse-mortgage/homesafe`, `${W}/home-equity`].map((url) => ({ url })),
        whyItMatters: 'Concise buyer FAQs paired with `FAQPage` schema make it significantly easier for AI answer engines to cite your pages directly.',
        recommendation: [
          'Add 5–8 specific buyer FAQs to core product/service pages.',
          { text: 'Mark them up with `FAQPage` JSON-LD:', code: { lang: 'JSON-LD', text: FAQ_JSON } },
        ],
        visual: { kind: 'schema', schema: 'FAQPage', url: `${W}/reverse-mortgage/hecm`, title: 'HECM Reverse Mortgage', description: 'Learn how a Home Equity Conversion Mortgage works, who qualifies, and what it costs.', jsonld: FAQ_JSON },
        owner: null,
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
        // EXT: each page's og:title / og:description / og:image as crawled (null: no tag; a placeholder file name)
        visual: { kind: 'og', suggested: `${W}/og/default-1200x630.png`, cards: [
          { url: `${W}/reverse-mortgage-calculator`, title: 'Reverse Mortgage Calculator | Finance of America', description: 'See how much you could get from a reverse mortgage.', image: null },
          { url: `${W}/learning-center`, title: 'Finance of America', description: null, image: `${W}/images/no-image.png` },
          { url: `${W}/learning-center/how-does-a-reverse-mortgage-work`, title: 'How Does a Reverse Mortgage Work?', description: 'A plain-English guide to how reverse mortgages work.', image: null },
        ] },
        owner: 'u1',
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
        // EXT: images per page by loading (the builder counts the eager ones; lazy counted alongside)
        visual: { kind: 'media', pages: [{ url: `${W}/learning-center`, eager: 22, lazy: 0 }, { url: `${W}/`, eager: 14, lazy: 3 }] },
        owner: null,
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
    { areaShort: 'Crawlability', title: 'XML sitemap lists only useful URLs', detail: 'No test, utility or non-content URLs in the sitemap.' },
    { areaShort: 'Site structure', title: 'Social profiles linked in the footer', detail: 'LinkedIn, Facebook and YouTube are all linked.' },
    { areaShort: 'Social sharing', title: 'Social card tags in order', detail: 'HTTPS images and large-image Twitter cards throughout.' },
    { areaShort: 'Performance', title: 'Core Web Vitals on target', detail: 'PageSpeed Insights: mobile 74, desktop 91 on the homepage.' },
  ],
}

// ---- Round 3, EXT: each finding's saved status, assignee and activity (statuses, assignees and comments persist across
// audits; the audits add "found" and "re-audit" events). People are the Team page's members (pages/team/team.js):
// u1 Alex Morgan (you), u2 Harsh Mehta, u3 Jordan Lee. Event: { type: 'found' | 'reaudit' | 'assigned' | 'status' |
// 'comment' | 'confirmed', at, by?, to?, from?, text?, pages? }
const at = (d, t = '14:08') => `2026-${d}T${t}:00Z`
const found = (d, pages) => ({ type: 'found', at: at(d), pages })
const reaudit = (d, pages) => ({ type: 'reaudit', at: at(d), pages })
const TRACK = {
  'non-canonical-forms-of-internal-links': { events: [found('11-04', 4), reaudit('11-18', 3), reaudit('12-02', 3)] },
  'pages-lack-breadcrumblist-structured-data': { events: [found('10-21', 10), reaudit('11-04', 10), reaudit('11-18', 10), reaudit('12-02', 10)] },
  'navigation-duplicated-in-page-markup': { status: 'review', owner: 'u2', events: [
    found('10-21', 11), reaudit('11-04', 11), reaudit('11-18', 11),
    { type: 'assigned', at: at('11-19', '09:12'), by: 'u1', to: 'u2' },
    { type: 'status', at: at('11-24', '10:40'), by: 'u2', from: 'todo', to: 'progress' },
    { type: 'comment', at: at('11-24', '10:41'), by: 'u2', text: 'The theme renders the mobile menu twice. Merging it into the main nav in the header template.' },
    reaudit('12-02', 11),
    { type: 'status', at: at('12-02', '15:10'), by: 'u2', from: 'progress', to: 'review' },
    { type: 'comment', at: at('12-02', '15:11'), by: 'u2', text: 'Shipped the single nav at 15:00. @Alex Morgan re-run when you can.' },
  ] },
  'missing-meta-descriptions': { events: [found('11-04', 4), reaudit('11-18', 4), reaudit('12-02', 4)] },
  'meta-title-issues': { status: 'progress', owner: 'u2', events: [
    found('11-04', 3), reaudit('11-18', 3),
    { type: 'assigned', at: at('11-19', '09:10'), by: 'u1', to: 'u2' },
    { type: 'status', at: at('11-20', '11:02'), by: 'u2', from: 'todo', to: 'progress' },
    { type: 'comment', at: at('11-20', '11:05'), by: 'u2', text: 'Learning Center, About and Contact share one page template. Fixing the template gives each its own title.' },
    { type: 'comment', at: at('11-21', '16:30'), by: 'u1', text: '@Harsh Mehta can it go out before the Dec 2 run?' },
    reaudit('12-02', 3),
  ] },
  'heading-tag-issues': { events: [found('11-04', 4), reaudit('11-18', 4), reaudit('12-02', 4)] },
  'missing-alt-text-alt-attributes-and-size-attributes': { events: [found('12-02', 3)] },
  'no-faqs-or-faq-schema-on-key-pages': { owner: 'u3', events: [found('12-02', 4), { type: 'assigned', at: at('12-02', '14:30'), by: 'u1', to: 'u3' }] },
  'missing-or-placeholder-open-graph-share-image': { status: 'progress', owner: 'u1', events: [
    found('11-04', 7), reaudit('11-18', 7),
    { type: 'assigned', at: at('11-25', '08:50'), by: 'u1', to: 'u1' },
    { type: 'status', at: at('11-25', '08:51'), by: 'u1', from: 'todo', to: 'progress' },
    { type: 'comment', at: at('11-26', '13:15'), by: 'u1', text: 'Design is making a 1200 × 630 default with the logo. @Jordan Lee can you check the Learning Center articles?' },
    reaudit('12-02', 7),
  ] },
  'heavy-eager-loaded-media-on-key-pages': { events: [found('12-02', 2)] },
}
for (const sec of REPORT.sections) for (const f of sec.findings) {
  const t = TRACK[f.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')]
  if (t) { f.status = t.status ?? 'todo'; if (t.owner !== undefined) f.owner = t.owner; f.events = t.events }
}
// EXT: findings of earlier audits the latest one no longer found: confirmed fixed (the board's Fixed column)
REPORT.resolved = [
  { title: 'Internal links to redirecting URLs', priority: 'Low', areaShort: 'Crawlability', owner: 'u2', events: [
    found('10-21', 6), reaudit('11-04', 4), reaudit('11-18', 2),
    { type: 'assigned', at: at('11-19', '09:14'), by: 'u1', to: 'u2' },
    { type: 'status', at: at('11-27', '17:20'), by: 'u2', from: 'todo', to: 'review' },
    { type: 'confirmed', at: at('12-02') },
  ] },
  { title: 'Low Core Web Vitals scores', priority: 'High', areaShort: 'Performance', owner: 'u1', events: [
    found('10-21', 1), reaudit('11-04', 1), reaudit('11-18', 1),
    { type: 'status', at: at('11-20', '10:00'), by: 'u1', from: 'todo', to: 'progress' },
    { type: 'comment', at: at('11-22', '12:00'), by: 'u1', text: 'Hero images are now WebP and lazy below the fold.' },
    { type: 'status', at: at('11-28', '09:30'), by: 'u1', from: 'progress', to: 'review' },
    { type: 'confirmed', at: at('12-02') },
  ] },
]
// EXT: what the next run finds (the mock's Re-run lands on it): the For review finding is gone, the rest still there
export const geoTechAuditRerun = { noLongerFound: ['navigation-duplicated-in-page-markup'], at: '2026-12-02T16:20:00Z' }

// EXT: the audit before (titles and priorities: all the diff needs) and older audits' counts
const PREVIOUS = {
  finishedAt: '2026-11-18T14:07:40Z',
  findings: [
    ['Non-canonical forms of internal links', 'Medium'], ['Pages lack BreadcrumbList structured data', 'Medium'], ['Navigation duplicated in page markup', 'Low'],
    ['Meta title issues', 'High'], ['Missing meta descriptions', 'Medium'], ['Heading tag issues', 'Medium'], ['Missing or placeholder Open Graph share image', 'High'],
    ['Internal links to redirecting URLs', 'Low'], ['Low Core Web Vitals scores', 'High'],
  ].map(([title, priority]) => ({ title, priority })),
}
// EXT: each audit's counts, newest first: findings by priority and by area, and the checks it ran (the health score
// and the area sparklines are drawn from these). The newest equals the report above (a test holds them together).
const HISTORY = [
  { finishedAt: '2026-12-02T14:08:12Z', totalFindings: 10, checksRun: 18, byPriority: { high: 2, medium: 7, low: 1 }, byArea: { crawlability: 1, structure: 2, onpage: 5, social: 1, performance: 1 } },
  { finishedAt: '2026-11-18T14:07:40Z', totalFindings: 9, checksRun: 18, byPriority: { high: 3, medium: 4, low: 2 }, byArea: { crawlability: 2, structure: 2, onpage: 3, social: 1, performance: 1 } },
  { finishedAt: '2026-11-04T14:06:00Z', totalFindings: 11, checksRun: 18, byPriority: { high: 3, medium: 6, low: 2 }, byArea: { crawlability: 3, structure: 2, onpage: 4, social: 1, performance: 1 } },
  { finishedAt: '2026-10-21T14:05:00Z', totalFindings: 12, checksRun: 18, byPriority: { high: 4, medium: 6, low: 2 }, byArea: { crawlability: 3, structure: 3, onpage: 4, social: 1, performance: 1 } },
]

export const geoTechAuditSample = { report: REPORT, previous: PREVIOUS, history: HISTORY }
// EXT: how long each area's checks take (the empty state's starter cards); the builder fetches in parallel, so the
// whole audit takes about as long as the longest (PageSpeed Insights)
export const AREA_TIME = { crawlability: '20 sec', structure: '10 sec', onpage: '30 sec', social: '10 sec', performance: '1 min' }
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
      visual: f.visual ?? null, owner: f.owner ?? null, status: f.status ?? 'todo', events: f.events ?? [],
    }
  }))
}

// every area in AREAS order with its findings (an area with none has an empty list)
export const groupByArea = (findings) => AREAS.map((a) => ({ ...a, findings: findings.filter((f) => f.area === a.id) }))
// a finding's status: the team's change on the page, else the one saved with it (EXT status), else To fix
export const statusOf = (f, statuses = {}) => statuses[f.id] ?? f.status ?? 'todo'
// the audit's own counts by priority (the header): every finding the audit found, whatever its status
export function byPriority(findings) {
  const out = { high: 0, medium: 0, low: 0 }
  for (const f of findings) out[f.priority] += 1
  return out
}
// open findings (To fix, In progress) by priority
export function priorityCounts(findings, statuses = {}) {
  const out = { high: 0, medium: 0, low: 0 }
  for (const f of findings) if (isOpen(statusOf(f, statuses))) out[f.priority] += 1
  return out
}
export function statusCounts(findings, statuses = {}) {
  const out = { todo: 0, progress: 0, review: 0, fixed: 0, ignored: 0 }
  for (const f of findings) out[statusOf(f, statuses)] += 1
  return out
}
export const areaCounts = (findings, statuses = {}) => AREAS.map((a) => ({
  id: a.id, label: a.heading, short: a.short,
  open: findings.filter((f) => f.area === a.id && isOpen(statusOf(f, statuses))).length,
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

// ---- round 2: health score, area sparklines, the summary, review, the fixed group, undo, the visuals' helpers

// Health score (approved by the owner, 2026-12-02): every check can cost up to a High's weight (3); a finding costs its priority's
// weight (High 3 · Medium 2 · Low 1). Score = 100 × (1 − weight lost ÷ (3 × checks run)), rounded. 18 checks with
// High 2 · Medium 7 · Low 1 lose 21 of 54 → 61. null without the checks run (no number we can't explain).
export const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 }
export function healthScore({ byPriority, checksRun }) {
  if (!checksRun) return null
  const lost = Object.entries(byPriority ?? {}).reduce((n, [p, c]) => n + (PRIORITY_WEIGHT[p] ?? 0) * c, 0)
  return Math.max(0, Math.round(100 * (1 - lost / (3 * checksRun))))
}
// the quiet line under the score while findings wait in For review (marked fixed; the score moves only at the next audit):
// "1 marked fixed, re-run to confirm"; null when none is. Counts findings, not pages.
export function markedFixedNote(findings, statuses = {}) {
  const n = findings.filter((f) => statusOf(f, statuses) === 'review').length
  return n ? `${n} marked fixed, re-run to confirm` : null
}
// the score now and its change since the audit before (null on a first audit)
export function scoreTrend(history) {
  const [now, prev] = history
  if (!now) return { score: null, change: null }
  const score = healthScore(now)
  const before = prev ? healthScore(prev) : null
  return { score, change: before == null ? null : score - before, since: prev ? fmtDay(prev.finishedAt) : null }
}

// one row per area: its findings in each audit, oldest first (the sparkline), the change since the audit before
// (fewer = good), and the open count now (the team's statuses taken off)
export function areaRows(findings, history, statuses = {}) {
  const old = [...history].reverse()
  return AREAS.map((a) => {
    const series = old.map((h) => h.byArea?.[a.id] ?? 0)
    const now = findings.filter((f) => f.area === a.id)
    if (series.length) series[series.length - 1] = now.length
    else series.push(now.length)
    const change = series.length > 1 ? series.at(-1) - series.at(-2) : null
    return { ...a, series, change, total: now.length, open: now.filter((f) => isOpen(statusOf(f, statuses))).length }
  })
}
// sort by 'change' (most improved first, then the rest) or 'open' (most open first); dir 'desc' | 'asc'; ties keep
// the builder's area order
export function sortAreas(rows, key = 'order', dir = 'desc') {
  if (key === 'order') return rows
  const k = (r) => (key === 'change' ? (r.change ?? 0) : r.open)
  const order = new Map(AREAS.map((a, i) => [a.id, i]))
  return [...rows].sort((x, y) => (dir === 'asc' ? k(x) - k(y) : k(y) - k(x)) || order.get(x.id) - order.get(y.id))
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const word = (n) => WORDS[n] ?? String(n)
const listJoin = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
// a finding's title inside a sentence: first letter lowered unless it starts a capitalised term ("Open Graph")
const inSentence = (t) => (/^[A-Z][a-z]/.test(t) && !/^(Open Graph|Core Web|XML|FAQ)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const cap = (s) => s[0].toUpperCase() + s.slice(1)

// The AI summary, written from the audit only (in the app the model writes it, grounded in the same fields):
// a headline about the High findings, one supporting line, then key points (new, fixed, the busiest area, the page
// in the most findings, how many fixes come with a snippet).
export function summarize(a) {
  const high = a.findings.filter((f) => f.priority === 'high')
  const pc = byPriority(a.findings)
  const headline = high.length === 0 ? 'No High issues in this audit'
    : high.length === 1 ? 'One fix clears the High issue'
      : high.length === 2 ? 'Two fixes clear both High issues'
        : `${word(high.length)} fixes clear every High issue`
  const firsts = high.map((f) => `${inSentence(f.title)} on ${plural(f.pages.length, 'page')}`)
  const rest = [pc.medium && `${pc.medium} Medium`, pc.low && `${pc.low} Low`].filter(Boolean)
  const line = high.length
    ? `${cap(listJoin(firsts))} ${high.length === 1 ? 'comes' : 'come'} first${rest.length ? `; ${listJoin(rest)} after that` : ''}.`
    : `${listJoin(rest) || 'Nothing'} to work through, none urgent.`
  const points = []
  const byId = new Map(a.findings.map((f) => [f.id, f]))
  if (a.since?.added.length) points.push({ id: 'new', text: `New since ${a.since.date}: ${listJoin(a.since.added.map((id) => inSentence(byId.get(id).title)))}.` })
  if (a.since?.fixed.length) points.push({ id: 'fixed', text: `Fixed since ${a.since.date}: ${listJoin(a.since.fixed.map((f) => inSentence(f.title)))}.` })
  const busiest = groupByArea(a.findings).sort((x, y) => y.findings.length - x.findings.length)[0]
  if (busiest?.findings.length > 1) {
    const share = busiest.findings.length * 2 === a.findings.length ? 'half the findings' : `${busiest.findings.length} of the ${a.findings.length} findings`
    points.push({ id: 'area', text: `${busiest.heading} holds ${share}.` })
  }
  const pageHits = new Map()
  for (const f of a.findings) for (const p of f.pages) if (p.sampled) pageHits.set(p.key, { p, n: (pageHits.get(p.key)?.n ?? 0) + 1 })
  const top = [...pageHits.values()].sort((x, y) => y.n - x.n)[0]
  if (top?.n > 1) points.push({ id: 'page', text: `${top.p.path === '/' ? 'The homepage' : top.p.title} shows up in ${top.n} findings, more than any other page.` })
  const snippets = a.findings.filter((f) => f.steps.some((s) => s.code)).length
  if (snippets) points.push({ id: 'snippets', text: `${snippets} of the fixes come with a snippet to copy.` })
  return { headline, line, points }
}

// review: findings in the order to review them (High first, then the page's numbers); progress = the ones decided
export const reviewOrder = (findings) => [...findings].sort((x, y) => PRIORITY[x.priority].rank - PRIORITY[y.priority].rank || x.n - y.n)
export function reviewProgress(findings, statuses = {}) {
  const order = reviewOrder(findings)
  const segments = order.map((f) => statusOf(f, statuses))
  const reviewed = segments.filter((s) => !isOpen(s)).length
  return { reviewed, total: order.length, segments, next: order.find((f) => isOpen(statusOf(f, statuses))) ?? null }
}

// a section's rows (list view): the open and ignored ones in place; marked fixed (For review) and Fixed in a
// collapsed group at its end
const done = (s) => s === 'review' || s === 'fixed'
export function splitFixed(findings, statuses = {}) {
  return { active: findings.filter((f) => !done(statusOf(f, statuses))), fixed: findings.filter((f) => done(statusOf(f, statuses))) }
}

// statuses with undo: every change keeps what it replaced, so "Undo" restores it. key: a finding id, or
// "<finding id>|<page key>" for a page of a finding. { statuses, past: [{ key, was }] }
export const initialReview = () => ({ statuses: {}, past: [] })
export function reviewReducer(state, action) {
  if (action.type === 'set') {
    const was = state.statuses[action.key]
    if (was === action.status) return state
    return { statuses: { ...state.statuses, [action.key]: action.status }, past: [...state.past, { key: action.key, was }] }
  }
  if (action.type === 'undo') {
    const last = state.past.at(-1)
    if (!last) return state
    const statuses = { ...state.statuses }
    if (last.was === undefined) delete statuses[last.key]
    else statuses[last.key] = last.was
    return { statuses, past: state.past.slice(0, -1) }
  }
  return state
}

// search snippets: where a title (60) or description (158) gets cut, by characters (the common display limits)
export const LIMITS = { title: 60, description: 158 }
export function cutText(text, limit) {
  const s = String(text ?? '')
  if (s.length <= limit) return { shown: s, cut: '', length: s.length, over: false }
  const at = s.lastIndexOf(' ', limit - 1)
  const end = at > limit * 0.6 ? at : limit - 1
  return { shown: `${s.slice(0, end)}…`, cut: s.slice(end), length: s.length, over: true }
}
// headings in order, each marked: 'extra-h1' (an H1 after the first), 'skip' (more than one level below the one before)
export function headingIssues(headings) {
  let h1 = 0
  return headings.map((h, i) => {
    if (h.level === 1) h1 += 1
    const prev = headings[i - 1]?.level ?? 0
    const issue = h.level === 1 && h1 > 1 ? 'extra-h1' : h.level > prev + 1 ? 'skip' : null
    return { ...h, issue }
  })
}
// the schema previews, from the JSON-LD itself
export function parseJsonLd(text) { try { return JSON.parse(text) } catch { return null } }
export const breadcrumbTrail = (ld) => (ld?.itemListElement ?? []).slice().sort((x, y) => x.position - y.position).map((x) => x.name)
export const faqItems = (ld) => (ld?.mainEntity ?? []).map((q) => ({ q: q.name, a: q.acceptedAnswer?.text ?? '' }))

// ---- Round 3: the board, its moves, filters, ordering, the timeline and the headline

// a move as the team makes it: a manual "Fixed" lands in For review (only a re-audit confirms a fix)
export const manualStatus = (to) => (to === 'fixed' ? 'review' : to)
// a re-audit: what's in For review and no longer found → Fixed; what's in For review and still found → To fix.
// Returns the status changes and an event per finding.
export function reauditMoves(findings, statuses, noLongerFound, atIso) {
  const gone = new Set(noLongerFound)
  const patch = {}, events = {}
  for (const f of findings) {
    if (statusOf(f, statuses) !== 'review') continue
    if (gone.has(f.id)) { patch[f.id] = 'fixed'; events[f.id] = { type: 'confirmed', at: atIso } }
    else { patch[f.id] = 'todo'; events[f.id] = { type: 'reaudit', at: atIso, pages: f.pages.length } }
  }
  return { patch, events }
}

// the board: one column per status, cards in the given order; Ignored cards stay in To fix (dimmed there)
export function boardColumns(cards, statuses = {}) {
  const cols = BOARD.map((c) => ({ ...c, cards: [] }))
  const at = Object.fromEntries(cols.map((c) => [c.id, c]))
  for (const f of cards) {
    const s = statusOf(f, statuses)
    at[s === 'ignored' ? 'todo' : s].cards.push(f)
  }
  return cols
}

// filters: areas, priorities, assignees ('none' = unassigned) as Sets (empty = all), onlyNew
export function filterFindings(list, { areas = new Set(), priorities = new Set(), assignees = new Set(), onlyNew = false } = {}, { assigneeOf = (f) => f.owner, isNew = () => false } = {}) {
  return list.filter((f) => (!areas.size || areas.has(f.area)) && (!priorities.size || priorities.has(f.priority))
    && (!assignees.size || assignees.has(assigneeOf(f) ?? 'none')) && (!onlyNew || isNew(f.id)))
}
export const activeFilterCount = (fl) => fl.areas.size + fl.priorities.size + fl.assignees.size + (fl.onlyNew ? 1 : 0)
// ordering: 'priority' (High first, then the page's number) · 'pages' (most pages first) · 'newest' (latest found first)
const foundAt = (f) => (f.events ?? []).find((e) => e.type === 'found')?.at ?? ''
export const ORDERINGS = [{ id: 'priority', label: 'Priority' }, { id: 'pages', label: 'Pages affected' }, { id: 'newest', label: 'Newest' }]
export function orderFindings(list, key = 'priority') {
  const prio = (x, y) => PRIORITY[x.priority].rank - PRIORITY[y.priority].rank || (x.n ?? 99) - (y.n ?? 99)
  const cmp = key === 'pages' ? (x, y) => y.pages.length - x.pages.length || prio(x, y)
    : key === 'newest' ? (x, y) => foundAt(y).localeCompare(foundAt(x)) || prio(x, y) : prio
  return [...list].sort(cmp)
}

// the area chips: open count now and the change since the audit before (fewer = ↘ good)
export const areaChips = (findings, history, statuses = {}) => areaRows(findings, history, statuses).map((r) => ({ id: r.id, short: r.short, open: r.open, total: r.total, change: r.change }))

// the timeline: oldest first, the latest `keep` shown, the older ones behind "Show n more events"
export function collapseEvents(events, keep = 4, expanded = false) {
  const list = [...events].sort((x, y) => x.at.localeCompare(y.at))
  if (expanded || list.length <= keep + 1) return { hidden: 0, shown: list }
  return { hidden: list.length - keep, shown: list.slice(-keep) }
}
export const commentCount = (events) => (events ?? []).filter((e) => e.type === 'comment').length

// The header's headline: the AI summary in one sentence, numbers bold. Segments [{ t, b? }].
// "10 issues hold back how AI reads financeofamerica.com. 2 are High."
export function headlineOf(a) {
  const n = a.findings.length
  const high = a.findings.filter((f) => f.priority === 'high').length
  if (!n) return [{ t: 'Nothing holds back how AI reads ' }, { t: a.site.domain, b: true }, { t: '.' }]
  return [
    { t: String(n), b: true }, { t: n === 1 ? ' issue holds back how AI reads ' : ' issues hold back how AI reads ' }, { t: a.site.domain }, { t: '. ' },
    ...(high ? [{ t: String(high), b: true }, { t: high === 1 ? ' is High.' : ' are High.' }] : [{ t: 'None is High.' }]),
  ]
}

// the page's view model. first: show it as the first audit (no audit before it)
export function buildGeoTechAudit(sample = geoTechAuditSample, { first = false } = {}) {
  const r = sample.report
  // a first audit: nobody has worked on anything yet (every finding To fix, unassigned, found today)
  const built = buildFindings(r)
  const finishedAtIso = r.finishedAt ?? new Date(`${r.date} 12:00 UTC`).toISOString()
  const findings = first ? built.map((f) => ({ ...f, status: 'todo', owner: null, events: [{ type: 'found', at: finishedAtIso, pages: f.pages.length }] })) : built
  const since = first ? null : sinceLastAudit(findings, sample.previous)
  // confirmed fixed by this audit (earlier findings it no longer found): the board's Fixed column
  const resolved = first ? [] : (r.resolved ?? []).map((x) => ({ id: slug(x.title), n: null, title: x.title, area: areaOfShort(x.areaShort), priority: parsePriority(x.priority).id,
    verify: false, pages: [], found: [], steps: [], why: '', visual: null, owner: x.owner ?? null, status: 'fixed', events: x.events ?? [], resolved: true, siteWide: false }))
  const finishedAt = r.finishedAt ?? new Date(`${r.date} 12:00 UTC`).toISOString()
  const hist = first ? (sample.history ?? []).slice(0, 1) : (sample.history ?? [])
  const passed = buildPassed(r)
  return {
    site: { name: r.brand, domain: r.domain },
    author: r.author,
    date: fmtDay(finishedAt),
    finishedAt,
    pagesSampled: r.pagesSampled,
    findings,
    resolved,
    areas: groupByArea(findings),
    passed,
    checksRun: hist[0]?.checksRun ?? findings.length + passed.length,
    since,
    isNew: (id) => !!since?.added.includes(id),
    history: hist.map((h) => ({ ...h, count: h.totalFindings })),
    trend: scoreTrend(hist),
  }
}

const cache = {}
export const getGeoTechAudit = (first = false) => (cache[first ? 'first' : 'report'] ??= buildGeoTechAudit(geoTechAuditSample, { first }))
