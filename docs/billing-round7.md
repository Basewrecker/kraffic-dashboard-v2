# Billing round 7 ("round 2" of the redesign): all four tabs rebuilt to a finished standard (mock)

Date: 2026-11-30. Branch `design/app-sync-nov27` (from `7bfc74cb`). Mock only; nothing in the app repo.

Owner's brief: "Data story is now correct, keep it exactly. The problem now is that it still looks like a template:
identical white cards, green on everything, weak type, no visible interaction, repeated content. Rebuild all 4 tabs to
a finished, premium standard."

## Step 0: what Sentiment, Trends and Fact Check use (copied, nothing new)

Screenshots, 1440 light: `/Volumes/Files/kraffic-design/billing/round-2/reference/` (`sentiment`, `trends`,
`factcheck`, and the Billing page before this round: `billing-before-overview|usage|invoices|card`).

| What | Value | Where it comes from | Billing before this round |
|---|---|---|---|
| Page title | 22/28 → 28/36 semibold, −0.02em | `pages/insights/parts.jsx` `PageHead`; Trends' `h1` | the same |
| Line under the title | 13/18 → 14/20 stone-600 | `PageHead` | removed this round (as on Plans) |
| Section title | **18/26 semibold** stone-900 | `SentimentPage.jsx` `h2` ("Over time", "Sources", "All pages"); Trends' is 16/24 semibold | 15/20 semibold (too weak) |
| Column / sub-section title | 15/22 semibold | Sentiment `COL_TITLE` ("Tone by sync", "Pages on") | none |
| Line under a section title | 13/18 stone-600 (stone-500 on Sentiment's "Across all syncs") | `ToolPage.jsx` `subtitleCls` | the same |
| The page's one big number | 64/64 → 80/80 semibold, −0.03em | Sentiment's score ("75") | 40/44 |
| A big number in a strip | 24/32 → 40/44 semibold, −0.03em (`text-kpi`) | `KpiStrip.jsx` (Fact Check) | the same |
| A number in a row or a card | 20/24 semibold | Sentiment's engine score | the same |
| A unit or a second number beside it | 14/20 stone-500, regular | `KpiStrip` unit | the same size as the number in places |
| A label | 13/18 stone-600 (medium above a number) | Sentiment "Sentiment score"; `KpiStrip` meta | regular |
| Row title · row value | 15/22 semibold · 14/20 semibold tabular | Sentiment `ROW_TITLE`; Trends `marketParts.jsx` score | 14/20 medium |
| Row | 52–56px, one hairline (`border-line`) between rows, tint on hover, no card around the list | Sentiment "All pages", Trends "Top prompts" | rows inside a white card, a tinted header band with borders |
| Table header | 13/18 medium stone-500 | `insights/parts.jsx` `head` | the same text, on a tinted band with top and bottom borders |
| Thin meter in a row | 3px, ink on the track colour | Trends "Top prompts", Sentiment "Sources" | 6px, green |
| Section spacing | 48–64px between sections, 16–24px inside | Sentiment, Trends | 12–16px between identical cards |
| Surface | sections sit on the page; a card (rounded-2xl, hairline, surface) only where one thing must stand out | Sentiment and Trends have no section cards; Fact Check's cards are `rounded-2xl border border-line bg-surface p-5` | every section the same white card |
| Small tiles | rounded-xl, hairline | Sentiment "This sync" | none |
| Chart axis | 13/18 stone-500 tabular; hairline gridlines; 3–4 values | Sentiment "Tone by sync", Trends "Interest over time" | no axis, no gridlines |
| Chart hover | `ChartHoverCard` (dark, rounded-xl, 12/16 medium title, 13/18 rows, muted names, semibold values) + a hairline at the hovered point (`HoverMarks`) | Trends | the card only |
| Toggle | `Segmented` (h-8, tint, raised active segment) | Sentiment "Mix / Score" | the same |
| Filter | `Segmented` for a small fixed set; `FilterPills` for counted categories | Sentiment "Sort by"; Site Audit | `FilterPills` |
| Drawer | `audit/DrawerShell` (scrim, 250ms slide, focus trap, Esc) | Site Audit, Structured Data | the same |
| Toast | `dashboard/overlays.jsx` `useToast` (bottom centre, ink) | Sentiment, Fact Check | none (an inline "saved" word) |

## The data story (unchanged)

Visibility $2,000 (Jun 27) → Growth $3,500 (Aug 27) → Authority $6,000 (Nov 29, proration INV-0007 $2,333.33). Today
Nov 29, day 3 of 30, next charge Dec 27 $6,000. Paid since Jun $20,333.33. Northfield sample brand. Pinned by
`billing/state.test.js` (one test added for the new states and addresses).

## AI engines on Authority: checked against the packages sheet's copy in the app repo (read only)

- `app_kraffic.ai/scripts/fixtures/packages-sheet-local.csv`, row "AI engines tracked": Visibility "Google AI Overviews
  + AI Mode, ChatGPT, Gemini" · Growth "+ Claude" · Authority "+ Grok, Perplexity" · Enterprise "All relevant".
- `app_kraffic.ai/lib/plans-display.js` (`ENGINE_STRINGS`, `ENGINE_ORDER`) turns that into ChatGPT, AI Overviews, AI
  Mode, Gemini, Claude, Grok, Perplexity: **7** on Authority, 5 on Growth, 4 on Visibility. The mock's
  `plan/catalog.js` has the same lists in the same order, so nothing changed there.
- Two notes. The sheet writes Google's two as one item ("Google AI Overviews + AI Mode"); the app counts them as two,
  and so does the mock. The app's database seed (`migrations/pg/016_packages.sql`) has one `google_ai_overviews` key
  (6 keys on Authority). And this is the sheet's local copy in the app repo, not the live sheet (the Sheets connector
  was down). The self-serve plans differ: the sheet has Starter 2, Plus 4, Pro 4; the mock's sample has 4 / 4 / 5.
  Not changed (outside this brief).

## Tier colours

`index.css`, one block, light and dark: `--tier-visibility` sky `#38BDF8` / `#5FCAF9` · `--tier-growth` soft indigo
`#818CF8` / `#A8AFFA` · `--tier-authority` indigo `#4F46E5` / `#716AEA` · `--tier-enterprise` lavender `#A78BFA` /
`#C5B2FC`. They are steps 3, 4, 1 and 5 of the Share of voice palette (`utils/brandColors.js` `BRAND_PALETTE` and its
dark steps), so no new hue; none is the green of Paid or the amber / red of a limit. Lavender is the palette's own
(already used for data in Share of voice). `checkout/PlanCard.jsx` `tierColor(planId)` maps a plan to its level's
token (self-serve plans by level). The plan card's tier mark takes it, lifted toward white (`.done-metal[data-tier]`),
on every screen that draws the card (Done, the calm screens, Billing).

## What each tab is now

| Brief | Done | File |
|---|---|---|
| 1 Type | Section titles 18/26 semibold (Sentiment's). Next charge 40/44 → 64/64; usage's main number 40/44; row numbers 20/24 and 14/20 semibold; units 13–14px stone-500 regular; labels 13/18 muted; `tabular-nums` throughout | `BillingParts.jsx` `T` |
| 1 Header | No line under the title. Compare plans + Change plan kept | `BillingTab.jsx` |
| 1 Colour | Limits ink / amber / red (`limitTone`); green only on Paid and a payment's check; tier colours on bars, step line, chips, "For", activity icons, the card's tier mark; engines bare, 18px, one set (Perplexity now drawn in `icons.jsx`) | `BillingParts.jsx`, `index.css` |
| 1 Cards | One strong surface per tab at most (the hero; the card on file). Everything else sits on the page with hairline rows; table headers have no band or borders | all |
| 2 Hero | The Done card, `rich` (waveform visible, 7 bars, tier mark tinted, engine marks to full colour on hover), "Active" beside the plan's name on the card; Next charge, $6,000 big, Dec 27 on its baseline, Visa logo + last 4, period bar in the tier colour, "Upgraded to Authority on Nov 29" with the tier mark | `BillingOverview.jsx` `Hero`, `PlanCard.jsx` |
| 2 Usage | Prompts 152 / 300, meter, 148 left; competitors, logins, brands compact with thin meters; engines as logos. Hover: used / limit / left. Click: `?tab=usage&row=<id>` | `UsageSummary` |
| 2 Chart | 208px plot. Each month: the limit as a soft track, the count as the bar, in that month's tier colour (past muted, Nov full), the value on the bar, step line in tier colours with plan labels, gridlines at 100 / 200 / 300, crosshair + the Trends hover card, "Nov so far". Spend: the bars move; Nov is $3,500 + a hatched (SVG pattern) $2,333.33, labelled "Proration" | `HistoryChart` |
| 2 Rest | Latest invoice row with Download PDF on hover; "Cancel plan" a muted link → confirm → the calm cancel screen | `LatestInvoice`, `CancelLink` |
| 3 Limits | Limit · meter (240px at most) · used / limit · left · since Jun · chevron; a row opens (`?row=`): mini chart in tier colours, what counts, where it is managed, "Need more? Change plan" from 75%. Engines: logos, 7 / 7, opens to the engines added at each upgrade | `BillingUsage.jsx` |
| 3 Topics | Picked topic ink, the rest light grey; axis, a value per month, hover card (topic / all prompts / share); the ink part moves; ↑ / ↓ | `Topics` |
| 3 Months | Month · plan chip · prompts + a 96px meter · competitors · logins · invoiced; hover lists the month's invoices, a click opens the drawer | `MonthTable` |
| 4 Invoices | "Paid since Jun" over $20,333.33; segmented All / Paid / Upcoming; Download all (ZIP, stub + toast); Invoice · Date · For (chip + period) · Status · Amount; "Next invoice" first, no pin; View + Download PDF on hover; drawer with the receipt, ← / →, Esc | `BillingInvoices.jsx` |
| 5 Payment | Small card in the plan card's finish with the Visa wordmark, no chip; brand + last 4 bold, expiry, Default; no "Next charged". Update card / Add backup method open the card dialog (`?pay=card|backup`, "Secured by Stripe"). Details: pencil on hover, inline edit, validation, toast "Saved", multi-line address. Activity: plan changes and card updates as the main rows, one compact line per payment linking to its invoice, no amounts. The two columns end on one line | `BillingPayment.jsx` |
| 6 States | Processing, failed, downgrade scheduled, near limit, card expiring, cancelled; a mock-only "Demo state" menu beside the bell; the same addresses on `/billing-states` | `BillingTab.jsx`, `billing/state.js`, `billing/checklist.js` |
| 7 Motion | First load only: count-up, meters and bars grow, the hero card settles. Tabs: underline slides, content fades in place, `?tab=`. Hover on rows, bars, meters, buttons. Reduced motion: final state at once | `index.css`, `BillingParts.jsx` |

## Addresses

- Tabs: `/plans?billing=live&sub=active&tab=billing` (Overview; `tab=overview` too) · `&tab=usage` · `&tab=invoices` ·
  `&tab=payment`. `&tab=plans` is still the Plans tab. Older links still work: `&tab=billing&view=usage|invoices|card`.
- `&row=prompts|competitors|logins|brands|engines` (Usage) · `&inv=INV-0007|upcoming` · `&pay=card|backup`.
- States: processing `&sub=processing` · failed `&sub=pastdue` · downgrade scheduled `&sub=scheduled&to=growth` ·
  near limit `&sub=active&usage=282` · card expiring `&sub=active&card=expiring` (the note is on `&tab=payment`) ·
  cancelled `&sub=cancelling`.

## Not exactly as written, and why

- **Numbers printed twice on the Overview: 152 and 300.** The brief asks for "152 … / 300" in Usage and a value on
  every bar plus limit gridlines in the chart. Step labels lost their numbers (the gridlines sit on 100 / 200 / 300)
  to keep it to these two. The plan card still prints its own limits (the Done card).
- **Tables repeat values by nature** (Usage: this month in Limits and in Month by month; Invoices: an invoice's date
  starts its period). Left as the brief lays them out.
- **Chart height:** on one true scale a 152 bar cannot fill a chart that also shows the 300 limit. The plot is shorter
  and the space under the step line is the limit's own soft track, so nothing is empty.
- **Jul 93 / 100** is red, not "warning" amber: 93% is over 90% by the rule.
- **"Active" sits on the card, beside the plan's name**, rather than on the right side.
- **A "Left" column** was added to Limits so the columns are evenly spaced without a gap.
- **Payments in Activity have no amounts** ("no duplicate amounts list").
- **Notices are on the Overview only**; a failed payment also marks the card on Payment & details.
- **Cancelled:** the header's black button is the notice's "Keep my plan" on the Overview; on the other tabs the
  header keeps it.

## Invented (samples)

- Bank debit `•••• 6789`, "expected to clear Dec 2"; the retry date Dec 1 (4 days after the decline).
- Copy: the five "what counts" lines; the notices' sentences; "Your card details go straight to our payment provider.
  We never see or store the full number."; "Download started: 7 invoices in one ZIP"; "Proration: the part of the
  month charged at the upgrade"; "All 7 on your plan"; "Your first plan"; the dialog's two subtitles.
- The address is stored on three lines now (same address).
- Everything round 6 listed as invented still is (brand limits, billing details, topic history).

## Checks (`~/Documents/kraffic-worktrees/_sync-tools/`)

- `billing7.mjs`: 98 addresses × 1440 / 1024 / 390: sideways overflow, page errors, chart labels against each other
  and the bars, cut text, anything outside the tab; each tab's stated numbers; totals (7 paid rows = $20,333.33 =
  Month by month; topics = 152; the month meters by the rule).
- `billing7-interact.mjs`: 45 checks (first-load motion, tabs and addresses, hover cards, the card's hover, the chart's
  two modes, rows, topics, drawer, filters, ZIP, inline edit, card dialog, activity, column bottoms, the six states
  through the demo menu, cancel → calm screen, reduced motion).
- `billing7-flows.mjs`: upgrade, downgrade, cancel (the old upgrade address fails as in round 6: it needs `&now=growth`).
- `billing7-shots.mjs`: the finals. Unit tests 460 (459 pass, 1 skipped). `vite build` passes.

Screenshots: `/Volumes/Files/kraffic-design/billing/round-2/` (26 + `reference/`).

## Not checked / notes

- The live sheet itself (only its copy in the app repo).
- Dark and 390 were looked at for the four tabs and a few states, not for every state; 1600 wide not looked at.
- The sidebar's plan card still repeats the plan and "152 of 300" beside the page and keeps its own amber (out of scope).
- The ended state keeps its older hero and "Your data" cards; its invoices and activity are the new ones.
- `PayPlaceholder` (`/plans/pay?kind=card`) is no longer reached from Update card; "Pay now" still goes there.
- The Visa wordmark is a drawn path, an approximation of the official mark.
- The app must also supply: a processing payment's method and clear date, the retry date, the card's expiry.
