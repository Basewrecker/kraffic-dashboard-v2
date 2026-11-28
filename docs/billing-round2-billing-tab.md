# Billing round 2: the Billing tab

Date: 2026-11-28. Branch `design/billing-tab-r2` (from `design/app-sync-nov27` 428b4f0c). Brief: the owner's round-2 notes
("about 10% of where they need to be"). Screen: `/plans?billing=live&tab=billing&sub=…`, file `src/pages/plans/BillingTab.jsx`.

Screenshots: `~/Documents/kraffic-worktrees/billing-screenshots/round2/billing-tab/{r0,r1,r2,r3,r4,final}/` (not in git).
Recordings: `…/billing-screenshots/round2/recordings/billing-tab-{light,dark}.mp4` (tool: `_sync-tools/record-bt2.mjs`).
Each round: active, scheduled, cancelling, past due, ended, member, View as, loading, card expiring, at 1440 light,
1440 dark and 390 light (`<state>-1440.png`, `<state>-1440-dark.png`, `<state>-390.png`).

## The layout

1440: a 2/3 + 1/3 grid. Row 1 lines up: the hero | Next payment. Below, two stacks: Usage over Spend + invoices |
Payment method over Activity (which takes the rest of the height and ends on its totals). A quiet Cancel plan row last.
A scheduled change adds a full-width banner above the grid. Ended: the ended hero | Your data, then Spend + invoices |
Activity. 390: one column (hero, Next payment, Usage, Payment method, Spend, Activity); the meters go side by side
(numbers | sparkline).

- **Hero** (raised, `--shadow-card`): "Your plan", the name at 64px, the status pill, the price (28px bold, "per month"
  regular), renewal line, the one black button (Change plan / Pay $3,500 now / Resume plan), Compare plans (quiet), and a
  176px countdown ring: days to renewal (active), days left on the plan (cancelling), days left to pay (past due, of 14).
  A bottom strip: engines, refresh, call, "With us since June 2026".
- **Next payment**: the date at 56px, the amount, the card, the period bar ("Day 1 of 30"), then "Charged in US dollars"
  (pending 7) and where receipts go. Cancelling: "None" and the last period. Past due: "Pay by Dec 8", the amount, the
  time-to-pay bar ("11 days left"), pending Q6.
- **Usage**: three meters (ring 32px, count 36px bold, limit regular, "48 left", a 3-month sparkline against the limit as
  a dashed top line, the change since the first month). Each meter opens where the count is managed (Prompt Hub, Brand
  Setup, Team) and lifts on hover. From 80% on any meter: the nudge card ("You're at 4 of 5 competitors. Authority gives
  you 10." + Upgrade to Authority → `/plans/checkout?billing=live&sub=active&plan=authority&from=growth`).
- **Payment method**: `CardArt size="sm"`, brand ·· last 4, expiry (amber dot "Expires this month", red dot "Expired"),
  "Added Oct 3" (from the activity), Update card, "Next charged Dec 27".
- **Spend**: "Paid in the last 6 invoices" $18,000 at 40px (rolls), average a month, six bars (past graphite, newest ink,
  overdue / void / refunded as a dashed outline, overdue with the red dot by its month; void and refunded amounts struck).
  The invoice list below: latest 3, "Show all".
- **Activity**: a timeline (ink dot payment, red dot failed, ring for plan changes / scheduled / cancelled / ended, grey
  ring for a card update), each with its detail and date; then totals (payments, failed, plan changes). A team member
  sees no card brand or digits here either.
- **Scheduled banner**: Now (Growth, faded) → From Dec 27 (Visibility, raised), "Switching to Visibility on Dec 27"
  (pending 9), what changes (200 → 100 prompts …), the over-the-limit sentence (pending Q7 · conflict 5), and Withdraw
  change as the one black button; Change plan steps down to a line button.

Motion: `.enter` on each block (heading 0, hero 1, Next payment 2, Usage 3, Payment method 4, Spend 5, Activity 6,
Cancel 7; 60ms apart). Once the cards are in: the ring and the period bar fill, meters fill and their sparklines wipe in
(clip-path) with the dots popping, the bars rise 50ms apart, the timeline line grows; numbers roll (RollNumber) from 0.
Reduced motion: all at the final state. New CSS: `--bill-bar`, `--bill-bar-hover`, `--bill-spark`, `--bill-track`
(light and both dark copies), `.bar-rise`, `.spark-draw`, `.spark-dot`, `.tl-grow`.

Data (`src/billing/state.js`, marked SAMPLE): 6 invoices (Jun and Jul on Visibility at $2,000, then Growth at $3,500;
INV-0006 is Nov 27: paid when active, overdue when past due; the ended states add INV-0007 Dec 27), `usageHistory`
(Sep–Nov per meter), `activity` per state.

New previews: `?meters=error`, `?activity=error` (each card fails on its own, like `?card=error` and `?invoices=error`).

## Round 0 (baseline: round 1's tab, commit b8005168)

Found: everything at body size; the plan name 30px; no single thing you see first; the right column and the invoice card
half empty at 1440 (about 40% of the screen blank below the fold line); no history, no trend, no sense of time.
Screenshot: `r0/active-1440.png`.

## Round 1

Changed: the whole layout above. Found on the first pass: the page title disappeared (`text-page` also matches
`--color-page`, so the class painted the title in the page colour; now explicit 40px sizes); the payment card stretched
to the Usage row's height with 250px empty; the activity card had a long empty tail; the hero ring sat above the name
at 390. Fixed: two stacks under row 1 (Payment method compact, Activity takes the rest); the ring after the text on phones.
Then found: the activity totals said "Paid to date $18,000", the same number as Spend; the past-due time-to-pay bar read
"Day 1 of 11"; the overdue bar's amount was struck through (as if cancelled); the ended hero was thin.
Screenshots: `r1/*` (27).

## Round 2

Changed: totals are now payments / failed / plan changes; the overdue amount is no longer struck (only void and
refunded); the hero's feature strip sits at the card's bottom; the ended hero gained the plan's limits and features
("what subscribing again brings back"). Found: the small card wrapped its number onto two lines ("•••• •••• •••• /
4242"); the member's card text dropped under the card; the time-to-pay bar started on Nov 24 while the invoice says
Nov 27 (the sample's 11-days-left vs failed-today); on phones the meters were very tall.
Screenshots: `r2/*` (27).

## Round 3

Changed: `CardArt` sm shows "•••• 4242" on one line at 184px wide (lg, the checkout's, untouched); the card's text
column shrinks beside it; the time-to-pay bar runs from the failed date with "11 days left"; meters side by side on
phones; loading skeleton rebuilt with the same stacks. Found: Activity still had ~150px of air at 1440 (the left stack
is taller); the ring at 390 hugged the left edge; a leftover always-true ternary in Your data.
Screenshots: `r3/*` (27).

## Round 4

Changed: the spend chart is 20px shorter (bars max 96px), the ring is centred on phones, the ternary removed. Checked
the dark tip on a disabled button in View as (`r4/viewas-tip-1440.png`) and a meter's hover lift
(`r4/hover-meter-1440.png`). Recorded the tab loading in light and dark and checked stills: heading, hero, then the
details arrive in order; the ring counts 0 → 30, meters 0 → 152, spend $0 → $18,000; no jumps. No page or console errors
in any shot. Screenshots: `r4/*` (29); finals in `final/` (18).

## Decisions and deviations

- **Withdraw is the black button when a change is scheduled.** The brief says Change plan stops being the primary; the
  one primary moves to the banner's "Withdraw change" (still behind its confirm popover).
- **Upgrade on the nudge is a line button**, not black: the hero's Change plan is the view's one primary.
- **The nudge shows only while active with nothing scheduled** (not cancelling, past due, ended, or with a downgrade
  booked). It names the next plan up in the same group with a price (never Enterprise). Team member / View as: shown,
  Upgrade disabled with the reason; seller paused: disabled, "Not available right now".
- **The ring is ink, never amber or red** (amber belongs to the meters, red to errors).
- **Past due Next payment** shows "Pay by Dec 8" in display size instead of round 1's "—" (the renewal date is still
  set once it's paid: pending Q6 kept).
- **Cancelling Next payment** shows "None" in display size, muted.
- **Sparklines are drawn against the plan's limit** (the top edge, a dashed line), so the height reads as fullness;
  their last point is the live count (`promptUsage()`), so `?usage=warn|near` previews stay consistent.
- **The page title (Plans page header) is 40px on desktop and 28px on phones**: this changes the Plans tab's title too.
- **"Receipts go to maya@dermasuri.com"** uses `WORKSPACE.owner`; shown to the owner only.
- **Activity for a team member** hides card brands and digits ("Card on file replaced"), as Payment method does.
- **Invoice numbers shifted**: the active history is now INV-0001 … INV-0006 (the past-due overdue one is INV-0006, the
  ended states' last is INV-0007). The superadmin page (`console/BillingAdminPage.jsx`) still hard-codes INV-0001–0003
  for its own sample and wasn't touched.
- `CardArt` sm: number shortened to the last group and width 168 → 184 (only the Billing tab uses sm).

## Not verified

Keyboard order and screen-reader reading of the new cards (aria labels were added but not read with a screen reader);
the Change plan / Cancel dialogs were kept as they were and not re-shot; the checkout link target (another session's
page) wasn't opened; reduced motion was reasoned through the CSS, not recorded; 390 dark only for active.
