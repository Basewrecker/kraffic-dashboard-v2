# Billing, Walbox round: the client screens (mock)

Date: 2026-11-28. Branch `design/walbox-client` (from `5c2016d3`). Reference: the Walbox "Subscriptions" screen the owner
attached ("Apply its structure in our design system"). Two screens rebuilt: the Plans page's Billing tab and the
sidebar plan card.

## What changed

| Screen | Files |
|---|---|
| Billing tab: own header, sub-tabs, Overview / Usage / Invoices / Payment method | `src/pages/plans/BillingTab.jsx`, `src/pages/plans/BillingParts.jsx` (new), `src/pages/plans/PlansPage.jsx` |
| Usage maths (topic split, % that add to 100, this month's change, plan since) | `src/billing/usage.js` + `usage.test.js` (new) |
| 6 months of sample usage (Jun–Aug added, with the plan each month) | `src/billing/state.js` |
| Sidebar plan card (replaces the 40px plan meter row; also in the phone drawer) | `src/components/dashboard/Sidebar.jsx` (`PlanCard`), `MobileNav.jsx` |
| Tokens `--bill-area`, `--bill-area-line`, `--bill-seg-1..5`, `--bill-head`, `--bill-limit` (light + both dark copies); `.bill-fill`, `.bill-limit-draw` | `src/index.css` |

Also fixed: `src/index.css` at `5c2016d3` had an unclosed `@media (prefers-reduced-motion: reduce) {` (after `.tl-grow`),
which stopped Tailwind compiling (the dev server showed only the error overlay) and would have put the checkout's
tokens inside the reduced-motion query. One `}` added.

## Structure (Walbox → ours)

- **Breadcrumb pill "Plans / Billing"** (Walbox's "Billing / Subscriptions"). "Plans" goes back to the Plans tab. This is
  how the Plans/Billing switch stays reachable: the Billing tab has its own header, so the old Plans · Billing tab row
  is not drawn there (two rows of tabs would compete with the sub-tabs). The Plans tab keeps its title and its Plans ·
  Billing tabs. "Compare plans" in the header also goes to the Plans tab.
- **Title "Billing" + one line**: "Growth · $3,500/mo · renews Dec 27"; by state: "Visibility from Dec 27"
  (scheduled), "ends Dec 27" (cancelling), red dot "payment overdue", "ended Jan 10, 2027". The state's buttons sit on
  the right (one black: Change plan / Resume plan / Pay $3,500 now; with a scheduled change the banner's Withdraw is the
  black one and Change plan is outlined).
- **Sub-tabs** `?view=`: Overview · Usage · Invoices · Payment method (ended: Overview · Invoices).
- **Overview**: KPI strip (one card in three, a faint flat area + hairline behind each number) → "Your plan in use" →
  recent invoices (4, "All 6 invoices") → quiet Cancel plan row.
  - Plan: `$3,500 /mo`, Active pill, "Growth since Aug 27" (the upgrade in the activity). Area: the monthly price
    (steps up at the upgrade).
  - Prompts used: `152 / 200`, chip `76%` (amber dot from 80%, red from 95%), "+13 this month". Area: 6 months.
  - Next payment: `Dec 27`, chip `$3,500`, "in 30 days · Visa ·· 4242". Area: total paid to date.
  - Your plan in use: "Prompts tracked" (sentence case of Walbox's "PAYING SUBSCRIBERS"), 152 in display size, chip
    `↗ 13`, "of 200 in your Growth plan · 48 left"; the topic split bar and five columns (big %, dot + topic, count).
    Right: the last 6 months as bars, this month ink (amber/red by threshold), the plan limit as a dashed step line
    (100 → 200 at the Aug 27 upgrade). The upgrade nudge sits in the card's foot from 80%.
  - Invoice table, Walbox style: header band with column hairlines; Month · Period · Invoice · Amount · Status (dot +
    word) · download. Overdue rows have Pay. Phones: two-line rows.
- **Usage**: the three meters (6-month sparklines now), the nudge, every topic with a share bar, month by month.
- **Invoices**: the spend chart and the full table (16 with `?invoices=many`: 8 then "Show all").
- **Payment method**: the card and all its states, next payment with the period bar, activity.
- **Ended**: the ended card + "Your data", then all invoices + activity.

## Decisions and deviations

- **Topics, not engines.** The mock stores a topic per prompt (`trackedPrompts[].category`), not an engine per tracked
  prompt. Split = the 4 biggest topics + "Other · 4" (Acne, Cleansers, Eye & lip, Body care; named in the dark tip).
  With 152 prompts: Moisturizers 24%, Serums 18%, Pigmentation 13%, Sunscreen 13%, Other 32%. "Other" is the largest
  column; grouping only topics under 10% would give 7 columns, too many for the half-width card. A preview total
  (`?usage=warn|near`) scales the counts so they still add up.
- **Colours**: the split is graphite steps (ink, `--data-c1..c3`, then the lightest for Other). `--line-1` (indigo) and
  `--line-4` (fuchsia) read purple and `--line-2` is red, so none of the series colours were usable under the rules.
  Engine colours appear only in the sidebar's logo stack.
- **Numbers from the data, not the brief**: "+13 this month" (Nov 152 − Oct 139; the brief said +12), "in 30 days"
  (Nov 27 → Dec 27; the brief said 29), "since Aug 27" (the Visibility → Growth upgrade).
- **Sidebar card**: the brief's line "152 of 200 prompts · $3,500/mo" does not fit 232px on one line, so the price
  moved to the name's line ("Growth ··· $3,500/mo") and the second line is "152 of 200 prompts". Logo stack = the
  engines the plan tracks (4 + "+1"). Next line by state: Renews / Ends / Visibility from / red dot Payment overdue /
  Demo ends / Payment processing; none when billing isn't live (and no price). Demo: "Demo" tag; no plan or ended:
  "No plan yet" / "Growth ended", "See plans", no bar. It opens `/plans?tab=billing` (Plans without a subscription).
  The hold-during-the-moment-then-roll behaviour of the old row is kept (and now also holds the plan's name).
- "/mo" is used in the header line, the Plan KPI and the sidebar (the owner's wording).
- The round-2 countdown ring and the plan hero are gone (the KPI strip carries the plan, the price and the days).

## Rounds

Screenshots: `~/Documents/kraffic-worktrees/billing-screenshots/walbox/client/r1..r4/`, finals in `final/`.

| Round | Found | Changed |
|---|---|---|
| 0 | Base commit didn't compile (CSS brace); the copied `node_modules` was a symlink (the main worktree's is one), fonts outside Vite's allow list | Brace added; a real copy of `node_modules` |
| 1 | KPI areas crossed the sub-lines; sidebar's "$3,5…" cut off; phone split columns 3 and 5 indented; "Compet." abbreviation; ended Overview left a hole under a 4-row table | Areas confined to the bottom third (cells taller); price on the name line; phone columns flush; "Competitors"; ended shows all invoices beside activity |
| 2 | Jul's "93" collided with the dashed limit line; engine tiles too small to read | Limit line drawn behind the values, each value on the card colour; tiles 24px, icons 14px |
| 3 | Invoices tab: the spend chart's month labels clipped; phone month table cramped (4 columns, wrapping months) | Chart taller; phones show Month and Prompts only, no wrap |
| 4 | Nothing new: one black button per view in every state; green only on Active; red only on overdue / errors; amber only on the 80% thresholds; no uppercase; tabular numbers; footer fits at 1366×768 (the nav scrolls) | — |

States checked on screen: active, scheduled, cancelling, past due, ended, member, warn (85%), loading; sidebar active,
demo, no plan, warn, near (light and dark); the phone drawer.

## Not checked

- View as (`?userId=`), `?seller=paused`, `?card=…`, `?invoices=none|error|many`, `?show=error`, `?dl=fail` were coded
  through the same components but not screenshotted this round.
- Reduced motion: coded (`.bill-fill`, `.bill-limit-draw`, the existing `.enter`, `.bar-rise`, `.spark-draw` fallbacks),
  not looked at in a browser. Entry motion seen only as a still at 350ms.
- 1024 and 1600 wide; keyboard walk-through of the sub-tabs (they're the shared underline `Tabs`, ←/→).
