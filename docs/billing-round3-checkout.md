# Billing round 3: the checkout

Date: 2026-11-29. Branch `design/app-sync-nov27` (folder `kraffic-worktrees/content-final`), from `a30db60d`; the
Billing tab session worked in the same folder at the same time (its commit `0674226d`). Mock only; the app repo was
only searched, read-only.

The owner's brief: "fill the remaining empty space with meaningful visuals (mostly logos we already have) and add bold
motion. Nothing decorative: every logo must mean something." Two later owner rules: upgrades are prorated (below), and
no client logos ("Trusted by" or similar) in the checkout without confirmed permission: none were added.

Screenshots: `~/Documents/kraffic-worktrees/billing-screenshots/round3/checkout/final/` (not in git):
`<1-plan|2-details|3-payment|4-done|5-declined>-<1440-light|1440-dark|390-light|390-dark>.png`. The round folders'
PNGs were deleted after the final round. Recordings: `…/round3/recordings/checkout-flow-{light,dark,reduced}.mp4`
(made by `_sync-tools/record-c3.mjs`, port 5173: Upgrade on Authority from `/plans?billing=live&sub=active`, the four
steps, card 4242 4242 4242 4242, 04/28, CVC focus, 123, Maya Chen, Pay, Done, "See my plan").

## What changed

| Where | What |
|---|---|
| Stepper (all steps) | Advancing: the connecting line draws to the next step, then that dot fills with ink from the centre (scale, 260ms later). A finished step's number becomes a check that draws in (stroke). |
| 1 · plan cards | Picking a plan replays its difference chips: they pop in one by one (60ms apart, scale 0.82 → 1). Bars grow and "Due today" rolls as before. |
| 1 · What you get | **Competitor slots**: one slot per competitor the plan allows. The 4 tracked today carry their logos and names (CeraVe, The Ordinary, Paula's Choice, La Roche-Posay: `TRACKED_COMPETITORS` in billing/state.js); Growth's free slot is outlined; Authority's 5 new slots are dashed and pop in. A bracket under the slots: "4 tracked today" and "Room for 6 more". **Engines**: Grok and Perplexity fly from the picked plan card's engine row into the "AI engines" row (transform, 60ms apart, a small overshoot). |
| Summary | The engine row re-arranges (FLIP): marks both plans share glide to their new place, new ones pop in one by one, and the count rolls and slides with the row's end. |
| 2 · invoice | Every bill-to line follows its field live; each edit briefly tints the edited line; a value that arrives whole (a country picked, a field retyped or pasted) types in left to right (clip-path steps). The seller's logo (the Auden AI mark, `components/ui/Logo`, the app's own logo file) top left, as before. |
| 2 · Where it goes | Under the invoice: an envelope with "Receipt by email to" + the receipt email (it follows the field, with the same highlight), and a PDF icon with "Download PDF any time from Billing". |
| 3 · card (CardArt `xl`) | The seller's mark, quiet, top right. The network logo moved to the bottom right and morphs in once detected (clip-path circle + scale + a small turn). One pass of a low-opacity white band crosses the card when the number is complete (transform, once; replays only if the number is retyped). Tilt with the pointer and the flip on CVC focus as before. `sm` and `lg` unchanged (the Billing tab uses `sm`). |
| 3 · We accept | Under the form: Visa, Mastercard, Amex tiles, plus Apple Pay and Google Pay tiles when the wallets are offered on that screen (not on a downgrade / card on file); "Encrypted, never stored on our servers" and "Payments by [Stripe logo] Stripe". |
| 3 · Pay | Press → the button fills left to right as a progress bar (as before) → on success the bar completes, the pill closes into a 48px circle (clip-path) and a check draws in → ~760ms later the Done step (250ms with reduced motion). |
| 4 · Done | The summary's "Paid today" card ends with where the receipt went: "Receipt for $2,480 sent to maya@dermasuri.com" + Download receipt (it filled the empty column under the summary). |

## Prorated upgrades (owner, 2026-11-29)

Replaces round 2's "an upgrade is charged in full today" (round 2 log, first decision). Owner: "Upgrades start
immediately and charge only the prorated difference ("Due today $2,480, prorated for the rest of this month · Renews
Dec 27 at $6,000"). Remove "Charged in full today. Growth ends when you pay." Downgrades: "Starts Dec 27 · no charge
today"."

- `billing/change.js`: `planChange(…, { prorated })` → `change.prorated` (a subscriber's upgrade) and `dueToday` =
  the figure passed in, else `prorate()` = (new − old monthly) × days left ÷ days in the period, whole dollars. The
  checkout passes `dueToday(from, to)` from `billing/state.js` (the Billing session's helper): SAMPLE $2,480 for
  Growth → Authority (the owner's number; the app takes the payment provider's own proration). A demo subscribing is
  not prorated (full price).
- Due today (summary, 390 bar), "Pay $2,480", the payment heading ("You're charged $2,480 today, prorated for the rest
  of this month, then $6,000 each month from Dec 27."), What happens next ("Today · $2,480 charged, prorated for the
  rest of this month. Access upgraded instantly." → "Dec 27 · Renews at $6,000. We email you before each renewal."),
  the invoice (Amount $2,480; line "Authority, prorated · Nov 27 – Dec 27 · the difference from Growth for the rest of
  this month"; "Then Authority plan, monthly, from Dec 27 · $6,000/mo"; subtotal, total and amount due $2,480), Done's
  "Paid today $2,480". Under Due today: "Prorated for the rest of this month · Renews Dec 27 at $6,000". "vs Growth
  +$2,500/mo" stays (the monthly difference).
- "Charged in full today. Growth ends when you pay." is gone. Downgrade summary: "Starts Dec 27 · no charge today. Then
  $2,000 per month."; plan-card chip "Starts Dec 27" (was "Takes effect Dec 27").
- PlansPage: the Upgrade helper reads "Starts today, prorated." (was "Starts today."); its comment updated.
- Tests: `change.test.js` asserts $2,480 with the sample, `prorate()` for 30/30, 15/30 and 1/30 days, never negative,
  and no proration for a downgrade or a demo. 448 tests pass.
- The proration period uses TODAY (Nov 27) as its start, so the line reads Nov 27 – Dec 27 (the coordinator's note
  suggested Nov 28; the mock's today is the 27th).

## The renewal reminder

"We email you a week before" is now **"We email you before each renewal."** Searched read-only:
- mock: `grep -rni "renew" src docs`: the only "week before" was this checkout's own copy; no reminder email exists.
- app repo `/Users/rubairsiddhu/app_kraffic.ai`: no 7-day / upcoming-renewal reminder job, template or webhook. The only
  hit is `components/RenewalDisclosure.js:29`: "You will receive a renewal reminder by email before each charge when
  required by law." So the app promises a reminder only where the law requires one; the checkout's line is a promise
  the app must keep for every client, or soften to match (flag for the owner).

## Decisions

- **"Payments by Stripe"** is the owner's explicit wording (2026-11-29). It overrides round 2's "clients never see
  Stripe" (`billing/state.js` header comment still says so; left for the Billing session to update). The Stripe mark is
  the site favicon (SiteLogo `stripe.com`), like every other site logo in the mock.
- **Slots: 4 of 10 = room for 6.** Growth allows 5 and 4 are tracked, so Growth's spare (outlined, solid) plus
  Authority's 5 new (dashed) = 6 empty slots, and the "Room for 6 more" bracket spans exactly those 6. A downgrade to
  Visibility (3): 4 slots, the 4th logo dimmed in a dashed slot under "Above the new limit". A demo (no usage yet):
  as many tracked as its plan allows (3 on Visibility), so Growth shows "Room for 2 more".
- **The 4th competitor** (La Roche-Posay) comes from the Billing session's `TRACKED_COMPETITORS`; the dashboard's Brand
  Setup sample has only 3. Its favicon is a tiny wordmark, so slots carry the name under the logo (from 768px).
- The network logo moved to the bottom right of the `xl` card (the brief puts the seller's mark top right).
- The highlight on an edited invoice line is a tint fading out (opacity), not a colour: no green, no red.
- No client logos anywhere in the checkout. (The Plans page's "Trusted by · Eco Pet Kind · ASAP Tickets · Skolux
  Travel" row is outside the checkout and not this round's file; flagged for the owner's permission rule.)

## Invented copy

"Room for 6 more" · "4 tracked today" · "Above the new limit" · "Competitors 5 → 10 per brand" · "Where it goes" ·
"Receipt by email to" · "Download PDF any time / from Billing" · "We accept" · "Encrypted, never stored on our servers"
· "Payments by Stripe" (owner) · "We email you before each renewal." · "Authority, prorated" · "the difference from
Growth for the rest of this month" · "Then Authority plan, monthly, from Dec 27" · "Prorated for the rest of this month
· Renews Dec 27 at $6,000" (owner) · "Starts Dec 27 · no charge today. Then $2,000 per month." (owner + ours) · "Cancel
anytime from Billing" · "Receipt for $2,480 sent to …" · "Starts today, prorated." (Plans).

## Rounds

### Round 1
| Found | Changed |
|---|---|
| Full-page shots hid the sticky summary and froze the stepper mid-animation | Desktop shots at 1440×1150 without full page; 390 full page |
| La Roche-Posay's favicon unreadable in its slot | Names under the logos (768px up); bracket text "4 tracked today" |
| Done: the column under the summary was half empty | The receipt card ("Receipt for $2,480 sent to …") |
| Motion stills (plan pick 60/200/420/900ms, card typing, CVC, tilt, pay 600–2050ms) | All moved: chips pop, slots pop, an engine in flight at 200ms, the sweep crossing at 250ms, the brand morphing, the pill closing to a check |

### Round 2
| Found | Changed |
|---|---|
| The edit highlight spanned the whole invoice column | It hugs the value (inline-block) |
| The finished Pay circle read grey (the progress fill on ink) | The fill fades after it completes: an ink circle with the check |
| 390: "Payments by Stripe" broke across lines | The two notes wrap as units |
| States sheet (downgrade plan and payment, demo, bank, price, retired, subscribed, error, member, Plans) | All render; demo showed 4 tracked on a 3-competitor plan → fixed (round 3) |

### Round 3
Demo slots fixed; downgrade and demo slot rows re-checked; finals shot (1440 light / dark, 390 light / dark); the
three recordings watched as contact sheets (reduced motion: the Done moment and every pop at their final state; the
card flips without a turn).

## Not verified

- Safari / Firefox (clip-path circle, `steps(var())`, `linear()` springs, 3D flip: Chrome only).
- The FLIP and fly animations when the window is resized mid-move; keyboard-only picking (the cards are radios without
  arrow keys, as in round 2); screen readers.
- That the app sends a reminder before each renewal (see above), and the provider's real proration figure.
- 1024 and 1600+ wide.
