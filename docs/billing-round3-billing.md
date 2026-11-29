# Billing round 3: the Billing tab's Overview (mock)

Date: 2026-11-29. Branch `design/app-sync-nov27` (from `a30db60d`). Owner's brief: "fill the remaining empty space with
meaningful visuals (mostly logos we already have) and add bold motion. Nothing decorative: every logo must mean
something." Plus the owner's new pricing wording (2026-11-29): upgrades start today and charge only the prorated
difference; downgrades start at the renewal with no charge today.

## What changed

| Where | What | Files |
|---|---|---|
| KPI strip | Each card's lower half is a picture of its number: **Plan** = the plan history as steps (Visibility Jun–Jul, Growth from Aug; the change date "Aug 27" on the axis; a scheduled change adds a dashed step to "Dec 27"); **Prompts used** = the last 6 months as bars on each month's limit (pale track = the limit, 100 then 200), values over each bar; **Next payment** = a ring of how far through the period we are (day 1 of 30), the days left counting up in its middle. Past due: the ring is the time to pay; cancelling: the last period. The price, the prompts and the days count up on load. | `src/pages/plans/BillingParts.jsx` |
| Your plan in use | "Counted across your 2 brands": each brand's logo, prompts and share bar. "Answers that name you, by engine": the plan's 5 engines (logo, count of the 152 prompts whose answer names you, share bar). | `BillingParts.jsx` |
| Last 6 months | Bars rise 40ms apart, Nov last (a longer rise) in ink; values fade in as each bar lands; then the limit line draws left to right and, as it reaches the upgrade, the riser grows in ink, its dot pops and the tag "↑ 200 from Aug 27" appears. | `BillingParts.jsx`, `src/index.css` |
| Recent activity | Under the chart: newest payment (or failed payment), newest card change, every plan change, a scheduled change / cancellation; at most 5, with icons (receipt, card, arrow up/down, flag, calendar, alert). "All activity" opens Payment method. Member: no card brand or digits. `?activity=error` shows the inline error. | `src/pages/plans/BillingTab.jsx` |
| Upgrade nudge | "Growth · 4 of 5 competitors": the 4 tracked competitors' logos + 1 dashed free slot; → "Authority · 4 of 10": the same 4 + 6 free. The free Growth slot does one slow pulse (1.6s) the first time the nudge is in view (IntersectionObserver, once). At 1440 the text, slots and button sit on one row; on phones the button comes last. | `BillingTab.jsx`, `index.css` |
| Pricing wording | Nudge: "Authority is $6,000/mo. Upgrading today costs $2,480 for the rest of this month." Change plan dialog, upgrade: title "Upgrade to Authority?", "Authority starts today. Due today $2,480, prorated for the rest of this month · Renews Dec 27 at $6,000.", button "Continue to payment" (opens the checkout). Downgrade: "Starts Dec 27 · no charge today. Until then you stay on Growth; from Dec 27 you pay $2,000 per month." Scheduled banner: "Starts Dec 27 · no charge today. Until then you keep everything on Growth, 30 more days." Next payment KPI (scheduled): "for Visibility · no charge today". | `BillingTab.jsx`, `BillingParts.jsx` |
| Data | SAMPLES, clearly marked: `BRAND_PROMPTS` (Dermasuri 128 + Dermasuri Men 24 = 152), `TRACKED_COMPETITORS` (CeraVe, The Ordinary, Paula’s Choice from the dashboard + La Roche-Posay from the mock's answer brands = the 4 in `usage.competitors`), `dueToday(from, to)` (owner's $2,480 for Growth → Authority, else the difference for the days left). | `src/billing/state.js` |
| CSS | One block at the end, `/* Billing round 3 (Overview) */`: `.b3-rise`, `.b3-last`, `.b3-fade`, `.b3-riser`, `.b3-pop`, `.b3-tag`, `.b3-ring`, `.b3-slot-pulse`; reduced motion = none (final state). Also restored a missing `/* ----` opener before the Screen 8 comment (the stray text was swallowing the `--plan-*` / `--wb-*` `:root` rule). | `src/index.css` |

Loading skeleton: KPI cells now the new height with a picture block.

## Decisions

- **Engine counts** are the dashboard's "visible" counts per engine (`data/mock.js platforms`): ChatGPT 54, AI Overviews
  111, AI Mode 82, Gemini 90, Claude 0. "How many prompts it answers" taken as "answers that name you" (every engine
  runs every tracked prompt, so 152 × 5 would say nothing). Claude reads 0 in the mock; shown as 0, not hidden.
- **Brand counts** conflict slightly with the mock: `trackedPrompts` (152) are all Dermasuri's and the topic split reads
  them. The per-brand split is a sample until the app supplies it.
- **Competitor slots** only in the Overview's nudge and only when competitors are the fullest meter (4/5 = 80%); a
  prompts nudge (`?usage=near`) stays text only. Usage tab's nudge keeps the text (new wording) without slots.
- The plan riser sits at the start of the plan's first month (Aug), matching the usage chart's limit step; the axis
  label carries the exact date.
- The ring's arc is the days gone (3% on day 1, honest), the number in the middle the days left.
- `dueToday` is mine; the checkout session's `billing/change.js` (uncommitted) has its own `prorate()`. They agree on
  the $2,480 sample; worth unifying once theirs lands.

## Rounds

Screenshots: `~/Documents/kraffic-worktrees/billing-screenshots/round3/billing/` (finals in `final/`; round PNGs
deleted). Recordings: `…/round3/recordings/billing-load-{light,dark,reduced}.mp4`.

| Round | Found | Changed |
|---|---|---|
| 1 | Works in light, dark, 390. Nudge left ~45% of its row empty; 390: Authority's 10 slots wrapped to 2 lines; mini bars hard to read without values | Nudge on one row at xl; slots in a grid that shrinks to fit; values over the mini bars (scale × 1.22) |
| 2 | Past due, scheduled, cancelling, member, card loading + activity error, upgrade dialog, ended all render; motion checked in the recording (counts, 40ms bar sequence, Nov last, line + step, slot pulse at ~5s) | Phone nudge: button after the slots |
| 3 | Reduced motion: final state after the page fade; dark recording same choreography | Skeleton heights; comments |

Unit tests: 449, 448 pass, 0 fail.

## Not checked

- View as (`?userId=`), `?seller=paused`, `?invoices=none|error`, `?show=error`, 1024 and 1600 wide: same components,
  not screenshotted.
- The pulse seen in one recorded frame sequence only; IntersectionObserver fallback (no IO) shows the pulse at once.
- Favicons are fetched live (Google's favicon service); offline they fall back to initials. La Roche-Posay's favicon is
  a small wordmark.
