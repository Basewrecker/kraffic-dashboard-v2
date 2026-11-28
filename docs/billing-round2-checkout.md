# Billing round 2: the checkout

Date: 2026-11-28. Branch `design/checkout-r2` (worktree `kraffic-worktrees/checkout-r2`), from `428b4f0c`.
The owner's verdict on round 1: "about 10% of where it needs to be". This round reworks every step of the checkout
(`/plans/checkout`) with more weight, detail and polish. Mock only; nothing in the app repo was touched.

Screenshots: `~/Documents/kraffic-worktrees/billing-screenshots/round2/checkout/r<N>/` (not in git), named
`<n>-<state>-<1440-light|1440-dark|390-light|390-dark>.png`. Final set: `…/checkout/final/`. Recordings:
`…/billing-screenshots/round2/recordings/checkout-flow-{light,dark}.mp4` (made by `_sync-tools/record-ck2.mjs`).

States shot each round: 1 plan · 2 details · 3 payment · 4 done · 5 declined · 6 downgrade (plan) · 7 downgrade
(payment, card on file) · 8 demo (`sub=demo&from=visibility`) · 9 bank approval · 10 price changed · 11 plan retired ·
12 already subscribed · 13 error · 14 team member · 15 the Plans page (active subscriber).

## Files

| File | What |
|---|---|
| `src/pages/plans/Checkout.jsx` | The orchestrator: state, the steps, the shared-element moves, the phone bar |
| `src/pages/plans/checkout/parts.jsx` | Stepper, inputs, the pill button, engine marks, chips, the frame |
| `src/pages/plans/checkout/PlanStep.jsx` | 1 · Choose your plan: plan cards, "What you get with …" |
| `src/pages/plans/checkout/DetailsStep.jsx` | 2 · Billing details: form, live invoice, recent invoices |
| `src/pages/plans/checkout/PaymentStep.jsx` | 3 · Payment: wallets, the card hero, the card fields, "What happens next" |
| `src/pages/plans/checkout/DoneStep.jsx` | 4 · Done: the moment, "What's new for you" |
| `src/pages/plans/checkout/Summary.jsx` | The order summary (raised) |
| `src/billing/change.js` (+ test) | What changes between two plans: deltas, engines, due today, start date, room |
| `src/billing/CardArt.jsx` | New `xl` size (the hero), pointer-follow over a stage, focused-field emphasis, brand placeholder, typing caret |
| `src/billing/format.js` (+ test) | `signedMoney` ("+$2,500", "−$1,500") |
| `src/plan/RollNumber.jsx` | Rolls on from the number on screen when interrupted (was: jumped back to the old target) |
| `src/plan/plan.js`, `src/billing/state.js` | `?now=<plan>` (sticky): the account's plan after a checkout change |
| `src/plan/catalog.js` | `for:` one line per plan (who it's for) |
| `src/pages/plans/PlansPage.jsx` | Active subscriber: "Upgrade" / "Switch" go to the checkout; `GroupSwitch` exported; an "upgraded" message |
| `src/index.css` | The checkout round-2 block (tokens light + dark, bar / pop / caret / ring motions) and `--d0` on `.enter` |

## Decisions and deviations

- **Upgrades are charged in full today and start at once** (the owner's brief). This overrides pending decision 9 for
  upgrades. Downgrades keep decision 9: nothing today, "Takes effect Dec 27" (still wrapped in `<Pending n="decision 9">`
  on the Plans page).
- **Wallet buttons are outlined, not black.** Apple's and Google's buttons come in black; black ones would make three
  black primaries on the payment step. Both are drawn in their outline style so "Pay $6,000" stays the one black
  primary. Still wrapped `<Pending n="card only in v1">`.
- **A subscriber's downgrade** shows the card on file as the hero (no wallets, no card fields), with "Use another card".
  The button reads "Confirm switch to Visibility". After it, Plans opens in the `scheduled` state (that sample always
  schedules Visibility; good enough for the mock).
- **"Secure payment by Stripe" → "Secure payment".** `billing/state.js` says clients never see "Stripe"; round 1 broke it.
- **`?now=<plan>`** was added so that after paying, Plans shows Authority as "Your plan", the meter rolls 200 → 300,
  and the "What's new" links open the app on the new plan. Cleared by a new `?sub=`/`?billing=`.
- **Cancelling and past-due accounts** still see "You already have a plan" (with why), as do `?cshow=subscribed`.
- **The current plan's card is not selectable** for a subscriber ("Current plan" tag, no radio). In a demo the demo's
  plan is selectable ("Your demo plan"): subscribing to it is allowed.
- **Upgrade buttons on Plans stay tint-filled** (not black): an account two plans down would see two black buttons.
- **The app's 0.8 UI scale.** Between 1024 and 1600px wide the whole mock draws at 0.8. The frame is 1600 design px
  wide so it is 1280 real px at 1440 (round 1's 1180 drew at 944). Display sizes are design px too (64 → 51 real).
- **`text-page` is broken** (Tailwind reads it as the page colour too). The checkout uses explicit sizes.
- **`bg-surface-raised` generates nothing** (`--color-surface-raised` is on `:root`, not in `@theme`); the checkout uses
  `bg-[var(--color-surface-raised)]`.
- The saved-card method list of round 1 (`?saved=1`) was dropped; the brief's payment step has wallets + card.

## Invented copy

- Plan `for:` lines (catalog.js): Visibility "For brands starting to track their AI answers" · Growth "For teams growing
  their share of AI answers" · Authority "For category leaders in crowded AI answers" · Enterprise "For groups with many
  brands or custom needs" · Starter "For one brand getting a first read on AI search" · Plus "For small teams tracking a
  focused prompt set" · Pro "For in-house teams doing GEO work themselves".
- Step 1: "You're on Growth · using 152 of 200 prompts" · "Your demo runs on Visibility · …" · "You're on this plan
  now." · "What you get with Authority" / "What changes with Visibility" · "Compared with your Growth plan" · "You'll
  have room for 148 more prompts." · "You keep all 152 prompts. Adding new ones pauses until you're under 100." (Q7) ·
  "In use / Room today / New room / Above the new limit" · "Same", "More often", "Less often" · "Adds Grok and
  Perplexity" / "Drops Claude".
- Summary: "Order summary" · "vs Growth +$2,500/mo" · "Starts Today / Dec 27" · "Charged in full today. Growth ends
  when you pay." · "Then $2,000 per month from Dec 27." · "Renews Dec 27 at $6,000 · cancel anytime".
- Step 2: "These go on your invoices. Edit anything that should read differently." · "From your account" · "Changes
  here apply to this invoice and the ones after it. Past invoices stay as they were." · invoice: "INV-•••• · numbered
  when paid", "On receipt", "Questions about this invoice? Email …" · "Recent invoices", "Sent to …. The details above
  apply from this invoice on."
- Step 3: "or pay by card" · "Confirming in Apple Pay…" · "What happens next": "Today · $6,000 charged. Access upgraded
  instantly." → "Dec 27 · Renews at $6,000. We email you a week before." → "Anytime · Cancel from Billing. No calls, no
  forms." (downgrade: "Nothing charged. You keep Growth until then." → "Visibility starts and $2,000 is charged.") ·
  "Card details are encrypted and never stored on our servers." · "Processing payment…" · "Card on file", "On Dec 27".
- Step 4: "Payment received. Your new limits are live, right now." · "was 200" · "What's new for you": "+100 prompts
  tracked · Add 148 prompts → Prompt Hub", "+5 competitors per brand · Track 5 more competitors → Brand Setup", "+2 Grok
  and Perplexity · See them from the next refresh → Visibility Overview", "+2 team logins · Invite 2 teammates → Team",
  "Bi-weekly call · We'll email you a time for the first one" · downgrade: "Visibility starts Dec 27", "You keep Growth
  until then. Nothing was charged today."
- Plans: "Starts today." under Upgrade · "You're on Authority now. It renews Dec 27."

## Rounds

### Round 1 (`r1/`)

First full build. Shot every step and state at 1440 light, 1440 dark and 390 light, and recorded the flow once.

| Found | Changed |
|---|---|
| The 40px titles were invisible: `text-page` also sets the colour to `--color-page` | Explicit `text-[40px] leading-[44px]` |
| The content measured 984px at 1440: the app's 0.8 UI scale shrinks the 1296px frame; ~30% of the canvas empty | Frame 1600 design px (1280 real), summary 400, card hero up to 520 |
| The summary's limits line wrapped beside the engine marks | Limits on one line, engines on their own line under it |
| "152 / 200 prompts" wrapped in the bar rows; the numbers were small | A "Prompts" label above; "152 / 300" with the count at 20px bold, no unit |
| Details: "Given when you pay" wrapped; the country / tax pair squeezed its labels; empty space under the form | Invoice band reads Issued · Due · Amount; country and tax stack; "Recent invoices" under the form |
| Payment: the card hero was 310px wide | Stage columns 1.3 : 1, the card larger |
| Done: five tiles in three columns left an orphan; next steps wrapped | Two columns; the review call is a full-width row |
| The phone bar and the summary were transparent (`bg-surface-raised` generates nothing) | `bg-[var(--color-surface-raised)]` |
| Dark: the ink card vanished on the near-black stage | Dark stage `#161616` |
| Downgrade: the part above the new limit read like room | A dashed outline, with "Above the new limit" in the legend |
| Demo: the old-limit tick cut a gap through the in-use bar | The tick only shows where it is beyond the usage |
| 390 Done: "300 +100" ran into the next column | Smaller numbers on phones, the gain wraps under |
| Downgrade payment: a third of the page empty | The card on file larger, tilting, with "On Dec 27" prompts / competitors / logins / engines dropped beside it |

Motion (from the recording's stills): the Plans card lifts and flies into step 1; the bars and the due amount roll when
the pick changes ($6,000 → $0 → $6,000); the summary arrives from the picked card on step 2; the invoice fills as the
company is retyped; the card leans with the pointer, the VISA mark arrives at the first "4", the last four fill in, it
turns over at the CVC and back at the name; Pay becomes a progress bar; the ring closes, the check draws, the words rise,
the limits count 200 → 300 with green gains; back on Plans the Authority card is "Your plan" and the message shows.

### Round 2 (`r2/`)

| Found | Changed |
|---|---|
| The card's empty brand slot (an outlined box) read as a missing image | Removed; the brand mark scales in on its own once the number says which |
| Downgrade: the old-limit tick showed past the end of the smaller bar | The tick shows only on a bigger plan, beyond the usage |
| Done: the line under "You're on Authority" sat tight against it | More room above it |
| "You already have a plan": a bare card, the page 80% empty and no facts | Plan / price / prompts in use, "Manage subscription", and "Compare plans" |

Checked and fine: dark plan step (the new-room shade reads on black), the summary's raised surface in dark, 390 Done
(the gains wrap under the numbers), bank approval (Pay off, with its reason), declined (red line and field, "Try
another card"), team member (read-only note, Continue off with the reason).

### Round 3 (`r3/`)

| Found | Changed |
|---|---|
| Price changed, 390: the old price only showed inside the closed sheet | The bar shows it struck through beside "Due today" |
| Downgrade payment: still ~30% empty below the timeline | The card-on-file stage is larger (more padding, the card up to 480) |

Reduced motion (`r3/rm-*.png`, emulated): the Done moment shows the check, the words and the final limits at once;
picking a plan shows the new numbers immediately (no roll), the bars at their final length.

### Round 4 (`r4/`)

| Found | Changed |
|---|---|
| 390: a card with no chips (your plan, a demo's plan) kept a 64px empty band, kept only to line cards up side by side | The band keeps its height from 768px up only |

Checked again on every sheet: one black primary per view (the summary's button; the wallets are outlined; Done's own
light button sits on the ink moment); green only on the Done gains; red only on the declined / error lines and field;
no uppercase; bold value with a regular unit; tabular numbers; nothing cut off at 1440 or 390; at 1440 the frame is
1280 real px and no step leaves more than about a third of the canvas empty (the downgrade payment and the blocking
"already subscribed" state are the emptiest).

### Final (`final/`)

Every step and declined (plus downgrade, demo, bank, price, retired, subscribed, error, member, Plans) at 1440 light,
1440 dark, 390 light and 390 dark. Recordings: `recordings/checkout-flow-light.mp4`, `checkout-flow-dark.mp4`.

## Not verified

- Keyboard walk-through (tab order, focus return after the steps); the plan cards are radios without arrow-key moves.
- Screen readers. Safari / Firefox (3D flip and `linear()` springs were seen in Chrome only).
- 1024 and 1600+ wide.
- The wallets and "Use another card" only simulate; nothing in the app is wired.
