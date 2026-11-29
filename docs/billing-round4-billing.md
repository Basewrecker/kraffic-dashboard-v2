# Billing round 4: the Billing tab trimmed (mock)

Date: 2026-11-29. Branch `design/app-sync-nov27` (from `631b33c6`). Owner's brief: "BILLING TAB: trim to the KPI strip,
"Your plan in use" (big number, segmented bar, breakdown), the 6-month chart and the invoice list. Drop the activity
timeline and the competitor logo slots. Same calm spacing as checkout." Direction: "simple, like Semrush, Grok/X. Clean
beats full." Motion subtle only (the one big animation in the product is checkout's Done).

## The Overview now

KPI strip → a row: **Your plan in use** | **Last 6 months** → **Recent invoices** → the quiet Cancel plan row.
A scheduled change keeps its banner above the strip. 390: one column, the strip stacks.

| Where | What changed | Files |
|---|---|---|
| KPI strip | Values regular weight (32px), labels medium. Plan steps kept, now static (no line draw, no dot pop). Prompts used: the mini 6-month bars became one thin meter (ink; amber from 80%, red when full) with "48 left · Limit 200". The 6-month view is the chart right below, so the strip doesn't repeat it. Next payment: the ring kept (thinner, 500ms arc), days left static in its middle. Price and prompts roll once in 500ms (was 900ms). Cells 184px min, 24px padding. | `src/pages/plans/BillingParts.jsx` |
| Your plan in use | Its own card: the big 152 (64px, regular), "of 200 prompts", "48 left in your Growth plan this month", one muted line "Counted across all your brands", then By topic: the segmented bar (revealed once, left to right) and a two-column breakdown (dot · topic · count · share). "Other · 4 topics" names them in the dark tip. | `BillingParts.jsx` |
| Limit note | Replaces the upgrade nudge and its competitor slots on the Overview: one line at the card's foot, only when a meter is at 80% or more ("● You're at 4 of 5 competitors. Compare plans" → Plans tab). Amber dot, red when full. Nothing otherwise. | `src/pages/plans/BillingTab.jsx` |
| Last 6 months | Its own card. Bars and the dashed limit step line kept. The bars grow together once (420ms, no stagger). The line, values, riser (a hairline now, not ink) and the "↑ 200 from Aug 27" tag are static. When this month's bar is near the limit, "Limit 200" steps one column left so they don't overlap. | `BillingParts.jsx` |
| Invoices | Amounts regular weight, padding 24px, rows aligned with the heading on phones. | `BillingParts.jsx` |
| Spacing and surfaces | Sections 24px apart (32px from md), across every sub-tab. Cards 24/32px inside. No card shadows (the ended card and the scheduled banner's "From" plan lost theirs). Section headings medium. Header line and banner values regular. | `BillingTab.jsx`, `BillingParts.jsx` |
| Loading | The skeleton follows the new layout (strip, two cards, table). | `BillingParts.jsx` |

## Removed

- Overview: Recent activity timeline (`RecentActivity`, `iconOf`), the brands row (`BrandRow`), the engines row
  (`EngineRow`), the competitor slots (`Slots`, the `plain` branch of `Nudge`, `useSeen`), the mini prompt bars
  (`PromptBars`), `UsageHero` (split into `PlanInUse` and `SixMonths`).
- Sample `BRAND_PROMPTS` (billing/state.js): unused now. `TRACKED_COMPETITORS` stays for now: the committed checkout `PlanStep.jsx` imports it. The checkout session has its deletion staged; remove the sample with or after that commit.
- CSS: the whole `/* Billing round 3 (Overview) */` block (`.b3-*`, all unused now) and `.bill-limit-draw`. New block at
  the end, `/* Billing trim (round 4) */`: `.bt-grow`, `.bt-reveal`, `.bt-ring`; reduced motion = final state.

Kept: the full Activity on Payment method and on the ended Overview. The Usage tab's nudge (with the prorated wording "Upgrading
today costs $2,480 for the rest of this month", no slots). The prorated wording in the Change plan dialog (upgrade "Due
today $2,480, prorated for the rest of this month · Renews Dec 27 at $6,000"; downgrade "Starts Dec 27 · no charge
today") and in the scheduled banner. Every state: scheduled, cancelling, past due, ended, member, View as, loading,
errors.

## Rounds

Screenshots: `~/Documents/kraffic-worktrees/billing-screenshots/round4/billing/final/` (round PNGs deleted).
Recordings: `…/round4/recordings/billing-load-{light,dark,reduced}.mp4` (`_sync-tools/record-b4.mjs`).

| Round | Found | Changed |
|---|---|---|
| 1 | Overview 1440 light/dark, 390: layout reads calm; on phones the invoice rows (20px) sat off the heading (24px) | Rows 24px |
| 2 | Past due, scheduled, cancelling, member, View as, loading, `?show=error`, ended, `?usage=near`, invoice/card/activity errors, upgrade and downgrade dialogs, Usage and Payment method tabs: all render. `?usage=near`: "192" collided with "Limit 200". Scheduled banner still had bold values | Limit label steps left near the limit; banner values regular |

Unit tests: 449, 448 pass, 0 fail (same as round 3).

## Not checked / notes

- Pre-existing, not from this round: as a team member (`?who=member`) the disabled "Change plan" button's dark tip is
  centred under the button. Even hidden (opacity 0) it reaches past the right edge, so the 1440 page scrolls sideways
  by ~38px. The fix belongs in `billing/ui.jsx` `Btn` (anchor the tip to the right edge when the button is at the end of a row).
- The ended Overview keeps its round-3 layout (bold display type, activity). It wasn't in the trim brief.
- `src/index.css` not committed: it also holds the checkout session's uncommitted hunks. Mine: the `/* Billing trim (round 4) */` block at the end, the deleted `/* Billing round 3 (Overview) */` block and `.bill-limit-draw`.
- Not screenshotted: 1024 and 1600 wide, `?seller=paused`, `?invoices=none|many`, dark for the states.
