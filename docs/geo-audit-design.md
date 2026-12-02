# GEO Tech Audit — redesign (design/geo-audit)

The owner's redesign of the app's GEO Tech Audit page (`/reports/technical-geo-audit`; named "Technical GEO Audit"
until the owner's ruling of 2026-12-02, app commit 1df7ed71). The mock didn't have this page; it now does, redesigned.
**Site Audit (`/audit`) is unchanged.** Nothing here goes to the app until the owner approves the screenshots.

## What changed and why

The app's page (`components/mock/pages/reports/TechnicalGeoAuditPage.jsx`) renders the report as a pasted document:
Georgia serif headings, hex colours, a bordered table, one long sheet. The redesign keeps the app's data and its order,
and draws it like the rest of the dashboard:

- **Header like every page**: "GEO Tech Audit" + Beta, one-line subtitle, meta line "Audited Dec 2 · 11 pages sampled ·
  financeofamerica.com"; Re-run (asks first) and Download PDF on the right, then the bell after a hairline.
- **Empty**: one action, the header's "Run GEO Tech Audit". The body names what it reads, the five areas as a compact
  list, how long it takes, and that results stay here and download as a PDF.
- **Running**: a progress bar and the pages checked so far (the one being checked last).
- **Summary band** (the one strong element): open findings with a priority split (High 2 · Medium 7 · Low 1), open
  findings by area (each row jumps to its section), and "Fix first": the High findings as two cards that open and jump
  to them. Under it, "Since last audit": New 3 · Fixed 2 · Still open 7 (Fixed lists the two that went); hidden on a
  first audit.
- **Findings by area**, with a sticky table of contents on the left from lg (areas with open counts, their findings,
  Passed checks); below lg a "Jump to" menu. Each finding is a collapsible row: number (the app's numbering), title,
  area · New, priority pill, pages affected, status (Open · Fixed · Ignored; a menu on desktop, a bottom sheet on
  phones). Open: What we found, the builder's own table if it has one, Affected pages (deduped: page title + path, its
  count, open link; 5 shown, "Show all"), Why it matters, How to fix (numbered steps, copyable snippets).
  Status changes update every count (summary, areas, contents list) and drop a fixed finding from "open".
- **Passed checks**, collapsed at the end.
- **PDF** (`…/pdf`): the same structure on A4 sheets, every finding open, branded with the workspace's own logo and name.

Tokens and type are the Sentiment / Fact Check ones: Manrope, the page header classes, `cardTitle` 15/600, section
titles `text-title`, cards `rounded-2xl border-line bg-surface`, row dividers `--div`. Priorities use Fact Check's
status tokens (Wrong `text-negative`, Missing t3, Correct t2 → High, Low, Medium): text and a 6px dot on a hairline
pill, never a fill. No hex, no serif.

## Every state's URL

| State | URL |
|---|---|
| Empty | `/reports/technical-geo-audit?audit=empty` |
| Running (held at 6 of 11) | `/reports/technical-geo-audit?audit=running&at=6` (without `at` it advances and lands on the report) |
| Report, all collapsed | `/reports/technical-geo-audit` |
| One finding open | `/reports/technical-geo-audit?open=meta-title-issues` (any finding id) |
| First audit (no Since last audit) | `/reports/technical-geo-audit?first=1` |
| Passed checks open | `/reports/technical-geo-audit?passed=1` |
| PDF view | `/reports/technical-geo-audit/pdf` (`?first=1` too) |

Re-run goes to `?audit=running&rerun=1` (the running card says the Dec 2 report stays until the new one is ready).
Dark mode: the theme switch in the sidebar; the PDF view is always light (paper).

## Files

- `src/data/geoTechAudit.js` — the sample report (app shape + the extensions below), areas, priorities, statuses, and
  the pure functions: `dedupePages`, `parsePriority`, `stepsOf`, `buildFindings`, `groupByArea`, `priorityCounts`,
  `statusCounts`, `areaCounts`, `fixFirst`, `sinceLastAudit`, `buildPassed`, `buildGeoTechAudit`.
- `src/data/geoTechAudit.test.js` — 10 tests (dedupe, priority strings, steps, the sample's counts, numbering, grouping,
  status counts, Fix first, since last audit).
- `src/pages/reports/geoTechAudit/` — `GeoTechAuditPage.jsx` (page, header, bell), `Summary.jsx`, `Findings.jsx`
  (rows, sections, contents list, Jump to, passed checks), `States.jsx` (empty, running), `Pdf.jsx` (print view),
  `parts.jsx` (priority pill, status menu, code block, pages table, the builder's table, fix steps, inline code, anchors).
- Wiring: `src/pages/reports/ReportsPages.jsx` (`rest === 'technical-geo-audit'`, as the app), `src/App.jsx` (the
  sidebar lights the item; `/reports/technical-geo-audit/pdf` renders without the sidebar),
  `src/components/dashboard/Sidebar.jsx` (Optimize, after Site Audit, Beta; not in Reports).
- Reused: `ActionMenu`, `Sheet`, `ConfirmPopover`, `MenuSelect`, `Card`, `BetaTag`, `SiteLogo`, `useToast`,
  `useNotificationsEntry` / `UnreadPill`, `urlKey` (utils/spectrum: the shared page key).

## Data shape (for the port)

The app's `runTechnicalGeoAudit` returns `{ brand, domain, date, author, pagesSampled, totalFindings, intro,
summaryLead, sections: [{ areaShort, heading, findings: [{ title, priority, whatWeFound, examples?, table?,
whyItMatters, recommendation }] }] }`. The mock's sample is exactly that, plus optional extensions (all marked EXT in
the data file; the page falls back without each):

| Extension | What it adds | Without it |
|---|---|---|
| `report.finishedAt` | the audit's time | parsed from `date` |
| `report.pages: [{ url, title }]` | page titles in the tables | the path stands in |
| `finding.affected: [{ url, count }]`, `finding.count: { label, unit, agg }` | every affected page with a per-page count | `examples` (≤6 URLs), no count column |
| recommendation items `{ text, code: { lang, text } }` | copyable snippets | plain steps (backtick code still renders inline) |
| `report.passed: [{ areaShort, title, detail }]` | the Passed checks section | section hidden (no passed list) |
| `previous: { finishedAt, findings: [{ title, priority }] }` | Since last audit, the New tag | hidden (as a first audit) |
| `history: [{ finishedAt, totalFindings }]` | (kept for a What changed panel later) | — |
| finding status per id | Open · Fixed · Ignored that persists | page state only |

A finding's id is its title slugged (`meta-title-issues`): the builder's titles are fixed strings, so the same check
matches across audits. "High (verify)" reads as High with a "· verify" note on the pill.

## The five areas

The app's own sections, in its order: Crawlability and indexation · Site structure and internal linking · On-page
content and metadata · Social sharing metadata · Performance (`areaShort` names in the rows and contents list). The
sample has findings in all five; the app drops empty sections, the page keeps every area in the summary.

## Comment anchors (for the comments layer on design/comments)

Every commentable element carries `data-comment-anchor="<stable id>"`:
`summary:priority` · `summary:area:<area>` · `summary:fix-first:<finding>` · `since:new|fixed|open` · `area:<area>` ·
`finding:<id>` (the row) · `finding:<id>:found` · `finding:<id>:why` · `finding:<id>:fix:<n>` ·
`finding:<id>:fix:<n>:code` · `finding:<id>:page:<pageKey>` and `…:count` (pages table cells) ·
`finding:<id>:table:<row>:<col>` (the builder's table) · `passed:<id>`. The PDF repeats the finding / area / passed
anchors. The header has an empty `<span data-comments-slot="header" class="contents">` before Re-run for the count
button. Ids are the finding ids above plus `urlKey` page keys, so they survive a re-run.

## The PDF

`/reports/technical-geo-audit/pdf`: a toolbar (back to the page, "n pages · A4", Print or save as PDF), then A4 sheets
(794 × 1123 px, 48px margins). Sheet 1: the workspace's logo and name (the agency's, `store/workspace` `agency`: PTA
Agency), "Prepared for Finance of America", "GEO Tech Audit", the subtitle and meta line, the summary band with Since
last audit (Fixed listed). Then Findings, area by area, each finding in a card with every part open and every page
listed, then Passed checks. Each sheet's footer: "PTA Agency · GEO Tech Audit · Finance of America" and "Page n of N".
Blocks are measured after fonts load and packed onto sheets; an area heading stays with its first finding. Printing
drops the toolbar and puts one sheet per page (`@page A4, margin 0`); the tab title, "GEO Tech Audit — Finance of
America", names the file.

## Where the mock now differs from the app's page

- Type and colour: Manrope and tokens, no Georgia headings, no hex; the summary is a band, not a table.
- Rows collapse; status per finding; Fix first; Since last audit; Passed checks; contents list / Jump to; a re-run
  confirm; a running state with pages (the app shows a spinner).
- The intro and the summaryLead sentences aren't shown (Fix first says the same); the author pill isn't shown on the
  page (the PDF carries the workspace brand instead).
- Affected pages are a deduped table with titles and counts (app: a list of up to 6 example URLs).
- Download PDF opens a print view of the same structure, branded per workspace (app: prints the sheet in an iframe).
- The report is the sample's (Finance of America), whichever brand is selected in the mock; the app uses the current
  brand's display name.
- The bell opens the mock's notification card (by the sidebar); the app's bell opens it under the bell.
- No "error" state designed yet (the app shows a red box with the message).

## Decisions to confirm

- Priority tokens: Fact Check's status tokens, red / t2 / t3 text with a dot on a hairline pill (default — confirm).
- Re-run and Download PDF both outline buttons; Re-run asks first (default — confirm).
- Summary, area and contents counts are open findings only; Fixed and Ignored drop out (default — confirm).
- Numbering follows the app (builder order, section by section), not priority (default — confirm).
- The PDF is branded with the agency (workspace) name and logo, always light (default — confirm).
- Ignored findings stay in place, greyed, rather than moving to the end (default — confirm).

## What an app port would need from the API

`finishedAt`, the sampled pages with titles, per-finding affected pages with counts, step snippets, the passed checks,
the previous audit's finding titles and priorities (the app keeps only the latest report, in localStorage), a progress
endpoint for the running state, and a store for each finding's status. Everything else is in today's response.
