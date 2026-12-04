# GEO Audit — redesign (design/geo-audit)

> **Name (owner, 2026-12-04):** the page is "GEO Audit" everywhere: sidebar (Optimize, directly below Site Audit, the
> Radar icon), page title, tab title, empty state ("Run GEO Audit"), report heading and the PDF's title and footers. It
> was "GEO Tech Audit" (2026-12-02) and "Technical GEO Audit" before that. The address stays `/reports/technical-geo-audit`.

The owner's redesign of the app's GEO Audit page (`/reports/technical-geo-audit`; named "Technical GEO Audit"
until the owner's ruling of 2026-12-02, app commit 1df7ed71). The mock didn't have this page; it now does, redesigned.
**Site Audit (`/audit`) is unchanged.** Nothing here goes to the app until the owner approves the screenshots.

## What changed and why

The app's page (`components/mock/pages/reports/TechnicalGeoAuditPage.jsx`) renders the report as a pasted document:
Georgia serif headings, hex colours, a bordered table, one long sheet. The redesign keeps the app's data and its order,
and draws it like the rest of the dashboard:

- **Header like every page**: "GEO Audit" + Beta, one-line subtitle, meta line "Audited Dec 2 · 11 pages sampled ·
  financeofamerica.com"; Re-run (asks first) and Download PDF on the right, then the bell after a hairline.
- **Empty**: one action, the header's "Run GEO Audit". The body names what it reads, the five areas as a compact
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
Agency), "Prepared for Finance of America", "GEO Audit", the subtitle and meta line, the summary band with Since
last audit (Fixed listed). Then Findings, area by area, each finding in a card with every part open and every page
listed, then Passed checks. Each sheet's footer: "PTA Agency · GEO Audit · Finance of America" and "Page n of N".
Blocks are measured after fonts load and packed onto sheets; an area heading stays with its first finding. Printing
drops the toolbar and puts one sheet per page (`@page A4, margin 0`); the tab title, "GEO Audit — Finance of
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

---

# Round 2 (owner, 2026-12-02): hierarchy, visuals and life

The owner's round-2 brief overrides round 1 where they differ: Medium is amber (`--caution`), status is quiet text
with the dropdown on hover / focus, the "By area" bars and contents list are replaced by the areas' sparkline table
and an areas-only side nav. Patterns taken from uistacks.dev by name only (Review stack, Starter cards, AI summary,
Swipe row, Sparkline table, Avatar, Floating toolbar), rebuilt with our components and tokens. Type is Sentiment's:
section titles 18/600, big numbers 26–32/600 tabular, labels regular and muted.

## The page, top to bottom

1. **AI summary** — a headline that writes itself in on first load ("Two fixes clear both High issues"), one
   supporting line, 3 key points and "+ 2 more", byline "Summarized by Auden AI" (the host's product name,
   `store/workspace` `productName()`). Written by `summarize(a)` in `data/geoTechAudit.js` from the audit only
   (tested). In the app the model writes it, grounded in the same fields; the mock's function is the spec of what it
   may say.
2. **Hero** — the health score in a ring (counts up, ring fills) with its change since the audit before
   (`−4 since Nov 18`, red because the score fell); "10 open findings" and 2 High · 7 Medium · 1 Low as big numbers
   with the segmented bar (fills on load); on the right, Since last audit: New 3 · Fixed 2 (green) · Still open 7, and
   the two fixed checks by name.
3. **Fix first** — the High findings as cards, each with its mini preview (search snippets for Meta title issues,
   share cards for the Open Graph image). A card opens its finding and scrolls to it.
4. **Areas** — the sparkline table: icon in the area's muted accent, name and one line, a sparkline of its findings
   over the last 4 audits, a change pill (fewer = green ↘, more = red ↗, Same = grey), the open count big. Sortable by
   Change and Open; a row jumps to its section.
5. **Findings** — areas-only sticky side nav (icon, colour dot, open count, a sliding highlight); below lg a "Jump to"
   menu. Rows: a 3px severity bar on the left edge, number, title (+ the tinted New chip), priority pill, the pages as
   a favicon stack ("+7"), the owner (initials from the Team page, a dashed slot when unassigned; a menu to assign),
   status as quiet text (a dropdown on hover / focus; on phones a bottom sheet). Open (smooth height): the visual,
   what we found, affected pages (favicon, title, path, count; hover: Mark fixed · Ignore · Open page; touch: swipe
   left for Fixed / Ignore, right for Open page), why it matters, how to fix with copyable snippets. Marking a finding
   Fixed shows a check and fades the row for 0.6s, then it joins a collapsed "Fixed n" group at the end of its section.
   Every status change (finding or page) shows a toast with Undo ("Marked fixed · Undo"); undo goes back one change.
6. **Review mode** (`?view=stack`, "Review findings") — the findings as a stacked deck, High first: one card per
   finding with its mini preview, the pages and the fix; Mark fixed (F), Ignore (I), Skip (S). Progress segments on
   top ("2 of 10 reviewed"; green fixed, grey ignored, the current one outlined). The card leaves to the side and the
   next rises into place (spring). Under the card, when the finding has pages: "Ignore this check on these pages in
   future audits". The floating toolbar at the bottom switches Stacked / List (List = the sections).
7. **Passed checks** — "8 of 18 checks passed" with a green ring; open: a grid of green-check chips.
8. **Next steps** — starter cards for actions the page has: Review findings, Download PDF, Re-run the audit. ("Compare
   with last audit" is left out: there is no compare view; Since last audit is the comparison.)
9. **Empty state** — "Run GEO Audit" in the header only; a 2 × 3 grid of starter cards (one per area: what we
   check, about how long; and "What you'll get"); arrow keys move between them.

Colour: green (`--rep-up-*`) only for Passed / Fixed / an improving change; red for High, a worsening change and the
broken parts of a visual; amber (`--caution`) for Medium (owner's ruling for this page); area accents
(`--area-<id>`, index.css) only on the area icons and nav dots.

Motion, first load only (`.gta-first` on the report for 2.6s): the summary writes in, the score and counts count up,
the ring and the severity bar fill, the sparklines draw, the cards rise in sequence. Expand / collapse animates its
height (`.gta-collapse`, grid rows 0fr → 1fr); the review deck uses a spring. All of it is off under reduced motion.

## Round 2 URLs

| State | URL |
|---|---|
| Review mode | `/reports/technical-geo-audit?view=stack` |
| A finding of each visual type open | `?open=meta-title-issues` (search snippet, title) · `missing-meta-descriptions` (snippet, description) · `missing-or-placeholder-open-graph-share-image` (share card) · `non-canonical-forms-of-internal-links` (chain) · `heading-tag-issues` (outline) · `missing-alt-text-alt-attributes-and-size-attributes` (images) · `pages-lack-breadcrumblist-structured-data` (schema, breadcrumb) · `no-faqs-or-faq-schema-on-key-pages` (schema, FAQ) · `heavy-eager-loaded-media-on-key-pages` (eager vs lazy) |

The round-1 URLs (empty, running, report, first, passed, PDF) are unchanged.

## Health score (approved by the owner, 2026-12-02)

Every check can cost at most a High's weight (3); a finding costs its priority's weight (High 3 · Medium 2 · Low 1).
**Score = 100 × (1 − weight lost ÷ (3 × checks run))**, rounded. Dec 2: 18 checks, High 2 · Medium 7 · Low 1 = 21 of 54
lost → **61**. Nov 18: High 3 · Medium 4 · Low 2 = 19 → 65, so −4. Without the number of checks run, no score is shown.
It's the audit's score: marking findings Fixed on the page doesn't change it (only the next audit does). While any
finding is marked Fixed, a quiet line under the score says so: "1 marked fixed, re-run to confirm" ("2 marked fixed,
…"); it follows marks and undo live (`markedFixedNote`, tested; pages marked fixed don't count).

## The sample, round 2

The builder's "Missing alt text, alt attributes and size attributes" (Medium, On-page) replaces "XML sitemap lists URLs
that should not be there", so every visual has a finding behind it; "XML sitemap lists only useful URLs" joins the
passed checks. Still High 2 · Medium 7 · Low 1, 10 findings, 18 checks, all 5 areas (Crawlability 1, Site structure 2,
On-page 5, Social sharing 1, Performance 1). Since Nov 18: New 3 (alt text, FAQ schema, eager media), Fixed 2,
Still open 7.

## What the app must add

Everything the round-2 visuals read that `lib/technical-geo-audit.js` doesn't return today (all optional in the
mock; marked EXT in `data/geoTechAudit.js`):

| Field | Used by | What the builder would capture |
|---|---|---|
| `history: [{ finishedAt, totalFindings, checksRun, byPriority, byArea }]` | health score and its change, area sparklines and change pills, Since last audit | each audit's counts, kept per audit (the app keeps only the latest report, in the browser) |
| `previous.findings: [{ title, priority }]` | Since last audit, New chips, the AI summary's new / fixed points | the audit before's findings |
| `checksRun` | health score, "8 of 18 checks passed" | the number of checks run |
| `passed: [{ areaShort, title, detail }]` | Passed checks | the checks that found nothing |
| `finding.visual` kind `serp`: `results: [{ url, title, description, fallback }]`, `suggested` | search snippet preview | each affected page's `<title>`, meta description, and its first paragraph (what search shows instead) |
| kind `og`: `cards: [{ url, title, description, image }]`, `suggested` | share card preview | each page's og:title / og:description / og:image |
| kind `chain`: `chains: [{ on, from, hops: [{ status, to?, canonical? }] }]` | redirect chain | each non-canonical link's hops (the builder already follows redirects hop by hop for its redirect finding) |
| kind `outline`: `pages: [{ url, headings: [{ level, text }] }]` | heading tree | the H1–H3 outline per page (the builder reads the tags; it keeps counts only) |
| kind `images`: `images: [{ page, src, width, height }]` | image grid | the images without alt (src already in the table), their sizes; the app shows the image itself |
| kind `schema`: `{ schema, url, title, description, jsonld }` | schema preview | the page the preview uses; the JSON-LD is the recommendation's snippet |
| kind `media`: `pages: [{ url, eager, lazy }]` | eager vs lazy bars | the lazy count beside the eager count it has |
| recommendation items `{ text, code: { lang, text } }` | copyable snippets | snippets per step |
| `finding.affected: [{ url, count }]`, `finding.count` | pages list with counts, favicon stack | every affected page, with a per-page count |
| `finding.owner` (Team member id) | owner avatar / assign | an assignee per finding, saved |
| status per finding and per page (`open · fixed · ignored`) | quiet status, fixed group, review deck, undo | saved per finding and per (finding, page) |
| "ignore this check on these pages in future audits" | review deck toggle | a per-check, per-page ignore list the builder skips |
| `report.pages: [{ url, title }]` | page titles in lists | the sampled pages' titles |
| `AREA_TIME` | empty state starter cards | typical time per area |

## Comment anchors added in round 2

`summary:ai`, `summary:ai:line`, `summary:point:<id>` (new · fixed · area · page · snippets), `summary:score`,
`area-row:<area>`, `finding:<id>:preview` (the visual), `review` (the deck), `starter:<area>` and
`starter:what-you-get`, `next:<review|pdf|rerun>`, `schema:<type>` (the schema preview's code). Round 1's anchors stay.

## Decisions to confirm (round 2)

- Medium amber via `--caution` on the left bar and the pill's dot only; the pill text stays ink (default — confirm).
- The AI summary's points: new, fixed, the busiest area, the page in the most findings, how many fixes come with a
  snippet (default — confirm).
- Area accents (`--area-*`): indigo, blue, violet, teal, slate (default — confirm).
- Review order: High first, then the page's numbers; Skip sends a card to the back (default — confirm).
- The favicon stack repeats the site's favicon (every page is on one domain) (default — confirm).

Settled by the owner (2026-12-02): the health score formula (approved, above); the alt-text grid shows file-name tiles
in the mock, and the app shows the real thumbnails from each image's URL.

## Review mode, after the lead's review

- Next steps are hidden in Stacked mode (you're already reviewing), and the report keeps 96px under its last content
  so the floating toolbar never covers anything, at any width.
- In Stacked mode the side nav follows the card in front (its area is highlighted). Clicking an area brings that
  area's first unreviewed card to the front; when the area has none left, a toast says "Nothing left to review in
  <area>". The phone "Jump to" menu does the same.
- Dark mode area tiles: brighter accents and a 24% tile (13% in light); each icon is 5.4–6.2:1 against its tile and
  8.5–10.4:1 against the card.

## Later (not this round)

- **The PDF with the round-2 previews** (search snippets, share cards, chains, outlines, images, schema, eager vs lazy)
  — the PDF keeps round 1's layout until then.
- **Compare with last audit** — a view that sets two audits side by side, finding by finding. Needs the stored audit
  history in "What the app must add"; until it exists, Next steps has no Compare card and Since last audit is the
  comparison.

---

# Round 3 (owner, 2026-12-02): a board and an activity timeline

The owner's verdict on round 2: a long report, areas repeated three times, identical favicons on every row, no big
bold header. Round 3 follows two references (a Linear-style board; an activity panel), rebuilt with our components,
tokens and type. Kept from round 2: the previews, the approved health score, the review deck, the AI summary's content.
Removed: the AI summary card, the hero (score / severity / since cards), Fix first, the areas sparkline table, the
areas side nav, the favicon stacks, the floating toolbar.

## The page

1. **Header** — Fact Check's hero, copied from `pages/facts/WebsiteFactsPage.jsx` (its classes): the `rounded-xl`
   card, `p-[22px] lg:p-7`, the 22px bold title with Beta and the domain link (13.5px supporting text), its primary /
   secondary buttons (Re-run, Download PDF) and the bell. The AI summary is the headline, one sentence with bold
   numbers ("**10** issues hold back how AI reads financeofamerica.com. **2** are High.", `headlineOf`, tested), then
   the supporting line (15.5px, as Fact Check's) and "Summarized by Auden AI". Under a hairline, the stats row in
   Fact Check's figure style (38px / 600 numbers, 13px labels): Health 61 with its change (↘ −4, red), High 2 (red),
   Medium 7, Low 1, Fixed since Nov 18 2 (green). While findings wait in For review, the Health label carries the
   approved note ("1 marked fixed, re-run to confirm"). Numbers count up on first load.
2. **Toolbar** — Board · List · Review (the sliding segmented control), Filter (area, priority, assignee, New since the
   last audit; a count badge, Clear), Ordering (Priority · Pages affected · Newest). Under it the area chips: the
   area's icon in its accent, its name, open count and a small ↘ / ↗ change since the audit before; a chip filters.
   This replaces the Areas table and the left nav.
3. **Board** (default) — To fix · In progress · For review · Fixed, each with a status ring (empty · half · three
   quarters · green check) and its count. A card: title; area icon + name and No.; chips: priority flag (red High,
   amber Medium, grey Low), "3 pages", comment count, New; the assignee's initials on the right (a dashed slot when
   nobody). High cards carry a 2px red top edge. Drag: the card lifts (2.5° tilt, 1.02, a soft shadow), the source
   keeps a dashed slot, the target column tints and shows a soft slot, the other cards slide (FLIP, a slight spring).
   Keyboard: arrows move focus between cards and columns, Shift + ←/→ moves the card a column, Enter opens it; every
   move is announced (aria-live) and has an Undo toast. Columns fade in one after another on first load.
   **Move rules** (`manualStatus`, `reauditMoves`, tested): a card dragged or set to Fixed lands in **For review**
   ("re-run to confirm"); only a re-audit moves it: no longer found → **Fixed** (a green "Confirmed" chip pops), still
   found → back to **To fix** with a "Re-audit · still on n pages" event. Ignored cards stay in To fix, dimmed, with an
   Ignored chip. The Fixed column also holds the earlier findings this audit confirmed fixed.
   **Empty columns**: each says what lands there (To fix "Nothing to fix", In progress "Drag a card here when someone
   starts on it", For review "A finding you mark fixed waits here until the next audit confirms it", Fixed "A re-audit
   that no longer finds an issue moves it here").
4. **Finding panel** (`?finding=<id>`) — slides in from the right over the board (the shared drawer, 560px): title,
   priority, area, status menu, assignee picker; the preview; what we found; pages affected (title + path, no
   favicons); why it matters; how to fix (copyable). Then **Activity**: a vertical line with a marker per event
   (found and re-audit neutral, assignment neutral, comment ink, confirmed green), status changes as pills ("To fix →
   In progress"; only Fixed is green), comments as quoted bubbles with @mentions in semibold, a timestamp under each;
   older events behind "Show n more events" (the latest 4 show; `collapseEvents`, tested). At the foot, a comment box:
   "@" opens the team (Team page members, initials), Enter / Tab picks, ⌘/Ctrl + Enter sends. It's a stand-in: the
   shared comments layer on `design/comments` replaces it when the branches are combined.
5. **List** — round 2's sections, cleaned: no favicon stacks, no area subtitles; status is the board's (Fixed lands in
   For review); marked-fixed and fixed findings collapse into "Marked fixed n". **Review** — the deck (F / I / S).
6. **Below** — Passed checks (ring + chips) and Next steps (Review findings, Download PDF, Re-run), not in Review.

People: only the Team page's members (`pages/team/team.js`): Alex Morgan (you), Harsh Mehta, Jordan Lee, as initials.
Colour: priority flags red / amber / grey; green only for Passed, Fixed, Confirmed and improving changes; timeline
pills neutral except Fixed; comment markers ink; found, re-audit and assignment markers neutral.

## Round 3 URLs

| State | URL |
|---|---|
| Board (default) | `/reports/technical-geo-audit` |
| List · Review | `?view=list` · `?view=review` |
| A finding's panel | `?finding=meta-title-issues` (In progress, comments) · `navigation-duplicated-in-page-markup` (For review) · `low-core-web-vitals-scores` (confirmed fixed) |
| Every column empty | `?columns=empty` |
| First audit (only To fix has cards; no history) | `?first=1` |
| A re-run that confirms a fix | `?audit=running&rerun=1` (the nav finding moves from For review to Fixed when it lands) |
| Empty · running | `?audit=empty` · `?audit=running&at=6` |

## Round 3 data (EXT, in the app's shape)

Each finding: `status` (todo · progress · review · fixed · ignored), `owner` (a Team member id), `events: [{ type:
'found' | 'reaudit' | 'assigned' | 'status' | 'comment' | 'confirmed', at, by?, to?, from?, text?, pages? }]`.
`report.resolved`: earlier findings this audit no longer found, with their events (the Fixed column).
`geoTechAuditRerun`: what the mock's re-run finds (`noLongerFound`).

## What the app must add (round 3)

- **Per-finding status, assignee, activity events and comments, persisting across audits** (owner, 2026-12-02): a
  finding keeps them from one audit to the next (matched by its id, the slugged title); each audit adds its own
  "found" / "re-audit" / "confirmed" events.
- The re-audit rule on the server: a finding in For review that the audit no longer finds becomes Fixed; one it still
  finds goes back to To fix.
- Comments go through the shared comments layer (design/comments), with @mentions of the workspace's team.
- The earlier findings an audit no longer finds (`resolved`), for the Fixed column.

## Decisions to confirm (round 3)

- The headline sentence at 28px (24px below lg), regular grey with 600-weight numbers: Fact Check's headline pattern
  (its 20px pre-read line) at a larger size for this page's one strong element (default — confirm).
- Ignored findings stay in To fix, dimmed with an "Ignored" chip, rather than a fifth column (default — confirm).
- The Fixed column includes the findings fixed since the last audit (confirmed by it) (default — confirm).
- Ordering applies within each column; dropping a card changes its status, not its position (default — confirm).
