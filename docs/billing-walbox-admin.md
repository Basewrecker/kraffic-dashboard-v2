# Screen 8 on Walbox's structure (superadmin billing view)

Date: 2026-11-28. Branch `design/walbox-admin` (from `design/app-sync-nov27` at 5c2016d3). Mock only.
Reference: Walbox's "Subscriptions" screen (owner's attachment). Brief item 3: "follow Walbox closely".

## What it is now

`/console/billing` (`src/pages/console/BillingAdminPage.jsx`, with `billing/charts.jsx` and `billing/parts.jsx` beside it).
Read-only, as before: filter, sort, search, range, tabs, open drawers, Refresh and Retry. No write action anywhere, and no
disabled versions of one.

| Walbox | Ours |
|---|---|
| Breadcrumb pill + "Search customers" | "Console / Billing / {tab}" pill + "Search accounts" (filters the subscriptions table, jumps to Lifecycle) |
| "Subscriptions" + "8,138 paying · $184,920 MRR · 2.1% monthly churn" | "Billing" (text-headline, 40px) + mode pill + "21 paying · $80,000 MRR · 5.3% monthly churn" (bold values) |
| Lifecycle · Revenue · Plans · Cohorts · Dunning | Lifecycle · Revenue · Plans · Dunning, then (right, quieter) Sellers · Health · Would block |
| KPI strip: MRR, Paying, Churn, delta + faint sparkline | Same three, each with its change and a faint flat-fill sparkline (no gradient); follows the range |
| "Subscribers by region" hero: big number, segmented bar, breakdown, globe | "Accounts by plan": 64px number, segmented bar by plan, % breakdown, plus who joined / is ending / ended this month. Right side: one dot per paying account, a column per month, stacked by plan; dashed rings are accounts that ended that month (3M / 6M / 12M) |
| "All subscriptions · By plan" table, search, Filter, Sort by | Same: search, Status filter (with counts), Workspace filter, Sort by (MRR, renews soonest, A to Z, newest); "By plan" groups the rows under plan headers with count and MRR. Columns: Account (logo), Workspace, Plan (dot), Status, MRR, Renews, Notes |
| Sidebar: logo, Core / Workflows groups with counts, plan card at the foot | Wordmark, "Console" (White label, Billing) and "Billing reports" (Dunning 3, Sellers 6, Health 2, Would block 4), and a platform card (billing mode, 2 of 6 workspaces connected, last webhook) above the theme switch |

### Where the old tabs went

- **Subscriptions → Lifecycle** (the default). `?tab=subscriptions` still opens it; every old filter address works (`state`, `by`).
- **Revenue** (new): a strip (annual run rate, average per account, net new MRR), MRR by month (bars, this month in ink), this month's movement (start, new, expansion, churned, net new, end) and MRR by workspace (opens the seller drawer).
- **Plans** (new): a card per plan (accounts, MRR, share, trend, the prices paid and the floor), share of revenue, and prices by workspace with the floor row. The pricing floor shows only on this screen, as before.
- **Dunning** (new): MRR at risk, failed payments in 30 days, retries scheduled; the overdue accounts (failed on, why, retries 3 of 4, next retry, grace left); failed payments with their outcome; and Health's **Events that failed**, moved here.
- **Sellers, Health, Would block**: secondary views, on the right of the tab row and in the sidebar. Health keeps Jobs (with Refresh), Reconcile, Drift and the Manual queue, and links to Dunning for failed events. Sellers and Would block each gained a strip. Would block's Reason and Workspace filters now filter.
- Drawers (`?sub=`, `?seller=`), loading, empty, error, small, `?mode=off|test` and `?jobs=never` all stay. The sub drawer shows its real start date and, when overdue, the payment problem; the seller drawer shows its live counts and its prices per plan against the floor.

## Data (all samples, marked in `consoleData.js`)

- `SUBS`: 26 (was 10) with `domain` and `started`. `SELLERS` no longer stores counts: `consoleMetrics.js` counts them from `SUBS`, so tables can't disagree. Go-live dates moved earlier to allow a year of history (Auden AI Dec 2025, Meridian Apr, Brightside Jun; Acme still Nov 27).
- `HISTORY`: Dec 2025 to Oct 2026 per plan, with MRR and accounts ended. November is counted from `SUBS`. The samples reconcile (October − ended + new = November; tested).
- `FAILED_PAYMENTS`, `PLAN_PRICES`, `PLAN_FLOORS`.
- `src/billing/consoleMetrics.js` (+ `consoleMetrics.test.js`, 6 tests): this month, the series, KPIs, the MRR movement, shares that add up to 100, per plan, per seller.

## Decisions and deviations

- **Plan colours are the graphite ramp** (`--plan-1..4` = ink, `--data-c1..c3`, light and dark). The series colours that remain usable after the rules are only indigo (`--line-1`): red is for errors, mint reads as Active's green, fuchsia is purple. One coloured plan among greys read as a highlight, so all four are graphite. Swap in index.css if wanted.
- **Red only for churn going up** (and overdue / failures). MRR, paying and average-per-account deltas are ink in both directions.
- **"Live" is a neutral pill**, not green (green only for Active / Connected).
- **Account logos**: the sample domains are made up; fetched favicons of made-up domains were real businesses' or parked pages' icons. Only the three logos the mock already uses are fetched; the rest show the initial tile. Workspaces get an outlined initial square so they don't look like accounts.
- **No checkboxes** in the table (Walbox has them): they only serve bulk actions, which a read-only view doesn't have. No "Cohorts" tab (not asked for).
- **Platform off** shows zeros and empty states with the off banner, not the sample numbers.
- **Fixed in passing**: `src/index.css` at HEAD had an unclosed `@media (prefers-reduced-motion)` block (the billing round 2 one), which broke the whole stylesheet in this Tailwind build (500 on every page). One `}` added.
- `checklist.js`: screen 8's states renamed and extended (Lifecycle, Revenue, Plans, Dunning, filtered Would block). The "167 states" count in `billing-design.md` is now higher.

## Rounds (screenshots in `~/Documents/kraffic-worktrees/billing-screenshots/walbox/admin/`)

Round 0 (`r0/`): HEAD 500'd on the CSS brace; fixed, then shot the old screen 8 for comparison.

| Round | Found | Changed |
|---|---|---|
| 1 (`r1/`) | Favicons of made-up domains: a Facebook "f", a parked-domain swirl on five rows | Logos only for known domains; outlined workspace squares |
| 1 | KPI sparklines ran under the notes | Sparklines sit in the right 46% of each cell |
| 1 | Hero's left column ~25% empty under the breakdown | "Joined / Ending / Ended" this month as account chips that open the drawer |
| 1 | "Live" pill green | Neutral |
| 2 (`r2/`) | Dunning's failed-payment rows at body size (no font size on the list) | 14px like the tables |
| 2 | Revenue repeated $80,000 in the strip and the hero | Revenue strip: run rate, average per account, net new MRR |
| 2 | Plan cards: sparkline crossed the price line | Sparkline on its own row, price line under a hairline |
| 2 | "Next retry Nov 27" on today | "Today" |
| 3 (`r3/`) | Average per account −1.7% in red | Red only for churn |
| 3 | Sellers and Would block ~45% empty | A strip each (workspaces / connected / need a look; would have blocked / accounts / most often) |
| 3 | Would block's filters did nothing | They filter (`?why=`, `?ws=`), with an empty state and Clear filters |
| 3 | Loading showed real numbers in the subline; a skeleton inside a `<p>` (React warning) | Skeleton in a `<div>`; "Loading…" in the hero |
| 3 | The ink "+2" avatar in the sidebar card read as a button | Tint |
| 4 (`r4/`) | Error state: the strip still showed numbers | The strip shows its own inline error with Retry |
| 4 | Hero error doubly indented | Inline error in place |
| 4 | Nothing else: one big thing per tab, nothing cut off at 1440, structure matches Walbox | — |

Final (`final/`): each sub-tab light and dark (`{lifecycle,revenue,plans,dunning}-{light,dark}.png`), `lifecycle-light-full.png`,
`drawer-light.png` (opened by clicking a row), `loading-light.png`, `mode-off-light.png`, `error-light.png`,
`sellers-light.png`, `health-light.png`, `block-light.png`.

## Not checked

- 390 and 1024 wide; reduced motion in a browser (fallbacks are coded: `.wb-dot`, `.spark-draw`, `.bar-rise`, `.bar-grow`); keyboard walk-through (tab row arrows, focusable chart columns with tooltips, row Enter) was coded, not walked.
- Screen 7 (Payments) only shares the restyled sidebar frame; it wasn't re-shot.
