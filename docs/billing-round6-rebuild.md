# Billing round 6: the Billing page rebuilt (mock)

Date: 2026-11-29. Branch `design/app-sync-nov27` (from `52b12007`). Mock only; nothing in the app repo.

Owner's brief: "Billing page redesign (mock, :5173). It reads like a placeholder: same numbers repeated, greys only, no
interaction, inconsistent data. Rebuild all 4 tabs." Eight points: type from Sentiment / Trends / Fact Check; one
coherent data story; colour with meaning only; Overview with each number once; Usage as one limits table; Invoices
without the chart, with a receipt drawer; "Payment & details"; motion once, on the first load.

Address: `/plans?billing=live&sub=active&tab=billing` (`&view=usage|invoices|card`).

## The data story (every tab, the checkout and the Done screens)

| When | What | Invoice |
|---|---|---|
| Jun 27 | Subscribed to Visibility, $2,000, 100 prompts | INV-0001 (Jun 27), INV-0002 (Jul 27): $2,000 each |
| Aug 27 | Upgraded to Growth, $3,500, 200 prompts | INV-0003 … INV-0006 (Aug 27 – Nov 27): $3,500 each |
| Nov 29 (today) | Upgraded to Authority, $6,000, 300 prompts | INV-0007: "Authority · Nov 29 – Dec 27" $5,600, "Unused time on Growth" −$3,266.67 = **$2,333.33** |
| Dec 27 | Next charge, $6,000 | Upcoming |

Paid since Jun: $20,333.33. Period Nov 27 → Dec 27, day 3 of 30, 28 days left (the proration is 28 of 30 days).
Prompts 64 / 93 / 108 / 118 / 139 / 152 against limits 100 / 100 / 200 / 200 / 200 / 300. Receipts go to
`billing@northfield.example` (the Done card's sample brand).

Where it lives: `billing/format.js` (`TODAY` = Nov 29, new `PERIOD_START` = Nov 27), `billing/state.js` (invoices with
their lines, `PRORATION`, `upcoming`, `BILLING_DETAILS`, `BRAND_LIMIT`), `plan/plan.js` (the live subscribed account
is on Authority). Pinned by `billing/state.test.js`.

**The checkout's sample changed** from −$3,120 / $2,480 to −$3,266.67 / $2,333.33 (`PREVIEW`, `dueToday()`), so
checkout, Done and Billing agree. `RollNumber` now lands on the exact value (it rounded amounts with cents).

## What each tab shows

| Tab | Now | File |
|---|---|---|
| Header | "Plans / Billing", the title in the Fact Check / Trends page size (28/36) with 8px to a plain line that carries no figures; the state's buttons. Tabs: Overview · Usage · Invoices · Payment & details, one ink underline that slides (transform, 250ms). | `BillingTab.jsx`, `billing/ui.jsx` `Tabs slide` |
| Overview | **Hero:** the Done screen's plan card (340–380px) · "Next charge $6,000 on Dec 27", Visa ·· 4242, the period bar (Day 3 of 30 · Started Nov 27 · 28 days left), "Upgraded to Authority on Nov 29" with the tier mark. **Limits:** five meters (prompts 152 · 148 left, competitors 4 · 6 left, logins 2 · 3 left, brands 2 · 1 left, AI engines 7 as logos); the dark tip has used / limit / left; each opens where it is managed. **Last 6 months:** bars + the plan step line, Prompts / Spend; the Trends hover card per month (plan, prompts / limit, each invoice's number and amount). **Latest invoice:** one row (INV-0007 · $2,333.33 · Paid), opens the receipt; "All invoices". Then the quiet Cancel plan row. | `BillingOverview.jsx` |
| Usage | **Limits** table (limit · meter · used / limit · since Jun · tip), rows open the managing page; the upgrade note when a limit is amber or red. **Prompts by topic:** rows are buttons; the picked topic is drawn in ink inside each month's total. **Month by month:** month · plan (tier mark, "from Nov 29") · prompts with a meter · competitors · logins · invoiced; Fact Check's header, no cell borders. | `BillingUsage.jsx` |
| Invoices | No chart. "Paid since Jun · $20,333.33". Filter All / Paid / Upcoming (Failed while there is one). Pinned "Upcoming · Dec 27 · $6,000", then INV-0007 Nov 29 $2,333.33 "Proration", then the history. Pills: Paid green, Failed red, Upcoming neutral. Hover or focus a row: "Download PDF" (a stub). A row opens the drawer: the invoice as the checkout's receipt, billed to / from, Download PDF. | `BillingInvoices.jsx`, `checkout/Receipt.jsx` |
| Payment & details | **Payment method:** the card picture, Update card, "Add backup method". **Billing details:** company, address, tax ID, receipt email; click a value → input, Save / Cancel, Enter / Esc (kept in the component). **Activity:** icons by type (payment green check, failed red, plan change ink disc with the tier mark, card update grey), chips All / Payments / Plan changes / Card updates, invoice numbers open the receipt; the Nov 29 upgrade and its payment are first. | `BillingPayment.jsx` |

Shared: `BillingParts.jsx` (type `T`, tones `TONE`, `Meter`, `MeterTip`, `TierMark`, `EngineLogos`, `InvPill`, the
first-load context, `limitsOf`, `monthsOf`, the loading state). Removed: the KPI strip, "Your plan in use", the three
sparkline cards, the spend bar chart, the Next payment card, the Overview's invoice table.

## Type (reused, nothing new)

| Token | Value | From |
|---|---|---|
| `T.page` | 22/28 → 28/36 semibold, −0.02em | `pages/insights/parts.jsx` `PageHead` (Fact Check), Trends' h1 |
| `T.sub` | 13/18 → 14/20, stone-600 | `PageHead` subtitle |
| `T.title` · `T.titleSub` | 15/20 semibold · 13/18 stone-600 | `components/tool/ToolPage.jsx` `cardTitle`, `subtitleCls` (Fact Check's cards), imported |
| `T.kpi` | 24/32 → 40/44 semibold, −0.03em (`text-kpi`) | `components/tool/KpiStrip.jsx` (Fact Check's KPI strip) |
| `T.num` | 20/24 semibold | `SentimentPage.jsx` (the engine score) |
| `T.unit` | 14/20 stone-500 | `KpiStrip` unit |
| `T.label` | 13/18 stone-600 | `KpiStrip` meta, Fact Check row meta |
| `T.cell` · `T.name` | 14/20 · 14/20 medium | Fact Check's tables |
| table header, rows | `head`, `rowCls` | `pages/insights/parts.jsx`, imported |
| chart hover card | `ChartHoverCard` | `components/ui/ChartHoverCard.jsx` (Trends), used as is |
| tips | `.tip-dark` | the app's dark tip |
| filter chips · toggle · drawer | `FilterPills` · `Segmented` · `DrawerShell` | the app's own |

Numbers are semibold (those pages' number weight), labels regular and muted, `tabular-nums` on every number.

## Colour

One function, `billing/usage.js` `limitTone(used, limit)`, tested: under 75% green, 75% to under 90% amber, 90% and over
red. Tokens are the app's: `--connected` (+ `-bg`, `-ink`) green, `--ring-warn` amber, `--ring-full` / `--negative`
red, `--rep-down-bg` behind the Failed pill. No new colour tokens. `DESIGN.md` §3 has the rule (it is an exception to
"no coloured pills", for this page). History bars are grey with the current month in ink; a past month's tone shows
in its hover card only (Jul, 93 of 100, has a red mark there). No gradients (the plan card keeps its own).

## Motion

Once, on the first load, on the tab open then: blocks rise 60ms apart, numbers count up (700ms), meters and bars
fill (700ms). A tab opened afterwards shows its final state; only the underline moves. Reduced motion: final state on
the first frame, the underline jumps. Hover states: limit cells, chart columns, table rows, topic rows, invoice rows,
activity rows, the detail values, the latest-invoice row.

## Decisions

- **Engines:** the brief says "the 4 engine logos". Authority has 7 in the catalogue, so the meter shows the plan's 7
  (4 on Visibility, 5 on Growth). It is what the plan includes, not something that runs out, so it has logos and no
  tone (7 of 7 would otherwise read red).
- **Each number once (Overview):** a limit shows what is in use and what is left; the limit itself is in the tip.
  The header line has no figures. The latest-invoice row has no date. The Cancel row names no date. The one repeat left:
  the plan card prints "300 prompts" (it is the Done card, kept as it is) and the chart's Authority step label says 300.
  `billing6.mjs` lists the numbers printed on the Overview and reports none twice (the card's own print aside).
- **Plan tier colour:** the Done card is ink with a grey tier mark and no hue. Plan changes are marked with ink and the
  tier mark (short bars filled to the plan's level). No hue invented.
- **Upcoming pill:** neutral with a hollow dot. Amber is kept for 75–90% of a limit, as the brief's rule 3 says.
- **Thresholds:** the sidebar's usage ring keeps its own 80% / 95% (`plan.js` `ringTone`); only the Billing page moved
  to 75% / 90%.
- **Past due** is on Growth: the Nov 27 renewal (INV-0006) failed, so the upgrade never happened. Pill "Failed", red.
- **`?usage=` previews** are shares of the plan's limit now (85%, 96%, 100%, 110.5%), the same numbers as before on
  Growth (170, 192, 200, 221).
- **Spacing:** cards 20px inside and 12/16px apart, as Fact Check (round 4 had 24/32px).
- **Disabled buttons at the right edge** (member, View as, seller paused) open their reason from the button's right
  edge (`Btn tipAt="end"`): the page no longer scrolls sideways there (round 4's open note).

## Invented (samples, clearly marked in the code)

- Brand limits per plan (`BRAND_LIMIT`: Visibility 1, Growth 2, Authority 3) and brands in use (2; 1, 1, 1, 2, 2, 2
  by month). The catalogue has no brands limit.
- Billing details: "Northfield Ltd.", "48 Harbour Street, Suite 300, Portland, OR 97204, United States",
  "US EIN 12-3456789", `billing@northfield.example`.
- Each topic's count per month: the month's total shared out by today's topic shares (`topicMonths`).
- Copy: "Your plan, usage, invoices and payment details." · "Upgraded to Authority on Nov 29" · "Prompts count across
  all your brands" · "Prompts tracked at the end of each month, under your plan's limit" · "What you paid each month,
  under your plan's monthly price" · "Proration for the Authority upgrade" · "You keep access until the end of this
  billing period." · "Pick a topic to see it month by month." · "The plan you were on at the end of each month, what
  you used and what was invoiced." · "A backup method is charged only if your card is declined." · "Shown on every
  invoice. Click a value to change it." · "Enter to save · Esc to cancel" · "PDF, with your billing details" · "No PDF
  yet: it's issued on Dec 27." · "The amount can change if your plan does." · tip words "Under the limit / Close to
  the limit / At the limit".

## Addresses that changed

- `?billing=live&sub=active` is on Authority now. The checkout's Growth → Authority demo starts from
  **`/plans?billing=live&sub=active&now=growth&tab=plans`**.
- `_sync-tools/record-d5.mjs` (line 22) and `record-e6.mjs` (`start.upgrade`) open
  `/plans?billing=live&sub=active&tab=plans`: on that address Authority is already "Your plan", so the Upgrade click
  times out. They need `&now=growth` added. Not edited (read-only for this round).
  `record-e6.mjs` downgrade (`&now=authority`) and cancel run as they are. Checked by `_sync-tools/billing6-flows.mjs`.
- Direct checkout links with `&from=growth&plan=authority` work as before and now show $2,333.33.
- `billing/checklist.js`: the card and invoice previews point at their tabs; "Change plan · step 2" uses `&now=growth`.

## Rounds

| Round | Found | Changed |
|---|---|---|
| 1 | Built all four tabs. Chart bars too thin. Invoices: the amount floated left of an empty action column. The hover card jumped to the left edge while fading out. | Bars wider; action column before the amount; the card fades in place. |
| 2 | States (scheduled, cancelling, past due, ended, member, View as, paused, near, `now=growth`), 1024, 390, dark. Member / View as / paused scrolled sideways by 8–33px (a disabled button's tip, the round-4 note). Ended at 1024 cut the invoice descriptions. Activity chips ran off at 1024. On Growth no upgrade note (the fullest limit was Brands, which the catalogue can't raise). The ended sentence broke before its full stop. | `Btn tipAt`; ended stacks below 1280; chips wrap; the note speaks for prompts / competitors / logins; the date and its full stop stay together. |
| 3 | Browser checks. The underline did not slide (a resize observer's first call cancelled the transition). A bad receipt email was stopped by the browser's own bubble, not the inline message. | Separate effects for picking and resizing; `noValidate`. |

Checks, all in `~/Documents/kraffic-worktrees/_sync-tools/`:
- `billing6.mjs`: 73 addresses × 1440 / 1024 / 390: no sideways overflow, no page errors, no step label over a bar or
  another label, no cut text; the Overview's numbers, none printed twice.
- `billing6-interact.mjs`: count-up, bars and meters fill, underline slides, no replay on a later tab, reduced
  motion, tips on keyboard focus, the drawer (focus in, trapped, Esc, overlay, focus back), filters, inline edit
  (Enter, Esc, bad email), the topic rows.
- `billing6-flows.mjs`: the record scripts' upgrade, downgrade and cancel flows, without recording.

Unit tests: 459, 458 pass, 0 fail, 1 skipped (was 450 / 449). New: `limitTone`, `meterOf`, `topicMonths`,
`invoicesByMonth`, `paidTotal`, money with cents, `state.test.js` (the story). `vite build` passes.

Screenshots: `/Volumes/Files/kraffic-design/billing/final/` (17): `overview|usage|invoices|payment` ×
`1440-light|1440-dark|1024-light`, `overview-chart-hover-1440-light`, `overview-spend-1440-light`,
`invoices-drawer-1440-light`, `payment-edit-1440-light`, `overview-390-light`. Round folders deleted.

## Not checked / notes

- The sidebar's plan card (not part of this page) still prints the plan, the price, "152 of 300 prompts" and "Renews
  Dec 27" beside the Overview. The dashboard's brand there is still Dermasuri; only billing's receipt address and
  details use Northfield.
- `TODAY` moved two days for everything that reads `billing/format.js`, the admin console (`/console/billing`)
  included: a retry dated Nov 27 there now reads as a past date instead of "Today". Not looked at.
- The ended Overview keeps its older hero ("Your plan", display type); only its invoice table and activity are the
  new ones.
- Engine logos: Perplexity is its site favicon (loaded from the network), a dark tile next to the drawn marks.
- Not screenshotted for the finals: the states (checked by script and by eye in round 2 only), 1600 wide, the
  drawer and the inline edit in dark and at 390.
- `PlanCard.jsx` is now part of the Plans page's code (the Overview draws it), so it no longer sits only in the lazy
  Done chunk. Small (one component).
- The app must supply: invoices with their lines, the upcoming invoice, billing details, per-month usage and plan,
  brands in use and a brand limit, per-topic monthly counts, the activity events.
