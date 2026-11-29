# Billing round 4: the checkout, one page

Date: 2026-11-29. Branch `design/app-sync-nov27` (folder `kraffic-worktrees/content-final`), from `631b33c6`; the
Billing tab session worked in the same folder at the same time (its commit `e46645b7`). Mock only.

Owner: "Checkout = one simple page like Semrush / Grok-X checkouts; clean beats full on a payment screen." Then a
polish pass the same day (centred 1040px layout, one type scale, 10px radii, official wallet buttons, Due today as the
big number, "Payments secured by Stripe", receipt line under Country, the 390 bottom bar).

Screenshots (not in git): `~/Documents/kraffic-worktrees/billing-screenshots/round4/checkout/final/`
`<checkout|done|plans-selected>-<1440-light|1440-dark|390-light|390-dark>.png`, `declined-1440-light.png`,
`downgrade-1440-light.png`. Round PNGs deleted. Recordings: `…/round4/recordings/checkout-flow-{light,dark,reduced}.mp4`
(`_sync-tools/record-c4.mjs`, port 5173: Plans → select Authority ("What changes" opens) → Upgrade → card 4242 4242
4242 4242, 04/28, 123 → Pay → Done → See my plan → Plans with Authority as "Your plan").

## The page (`/plans/checkout?plan=<id>&from=<id>`)

| Where | What |
|---|---|
| Frame | Back arrow, the product's mark, "Checkout", on the content's width. No stepper, no "Secure checkout". |
| Layout | 1040px, centred; form left, summary right (400px), 64px apart; "Pay with" and the plan name on one line. |
| Left · Pay with | Apple Pay (Safari) or Google Pay: the brands' official black button, 48px (white in dark mode, their own dark variant); "or"; "Card information": one grouped block (number with Visa / Mastercard / Amex tiles: the detected one lit, the others dim; MM / YY; CVC); "Country or region" (the app's menu select, 48px); then one line: "Receipt to maya@dermasuri.com · Edit" left, "+ Add business details" right (Company name + Tax ID open under it). Edit opens Billing name + Receipt email. |
| Right · summary | A quiet panel (`--cx-panel`, 16px corners, no shadow): plan name + "200 → 300 prompts · 5 → 10 competitors" (`billing/change.js limitsLine`) + a plain muted "Change" (back to Plans); "Due today" with **$2,480** big and "Prorated for the rest of this month"; "Then $6,000/mo from Dec 27" on one line; the terms ("Renews monthly until you cancel. Cancel anytime from Billing. Terms · Privacy"); the one black button "Pay $2,480"; "Payments secured by Stripe". |
| 390 | The plan as a short strip on top (name, line, Change, Then); the form; the terms and the Stripe line; a fixed bottom bar with "Due today $2,480" + the Pay button. |
| Type | Section labels 15px medium; field text 16px regular; muted lines 14px; the terms 13px. Fields and buttons 48px, 10px corners. |
| Motion | Subtle only: fields get a soft ink ring on focus; business details / contact open by grid rows; the brand tiles fade; the amounts roll (RollNumber) when they change; Pay → spinner → a check draws → Done. Reduced motion: final states. |

Removed: the card picture (CardArt `xl` is no longer used by the checkout; CardArt itself untouched, `sm` still serves
the Billing tab), the invoice preview, "What you get", logo / competitor slots, diff chips, "What happens next", "We
accept", recent invoices, the stepper, the plan-card fly-in. No client logos in the checkout.

## States on one page

`?cshow=declined` (prefilled 4000 0000 0000 0002, red border + inline error under the card block, "Nothing was
charged.") · `bank` (button spinner + "Waiting for your bank. Approve the payment in the window your bank opened.";
the 3155 card auto-approves after 2.6s in the live flow) · `price` (old price struck on the Then row, "The price changed
since you opened this page.", the figures roll to the new ones) · `retired` (page replaced: "Authority isn't offered any
more" + Back to Plans) · `subscribed` (also cancelling / past due / already on that plan: "You already have a plan" +
Open Billing) · `error` (inline under the button: "Couldn't take the payment. Nothing was charged. Try again."; also the
card 4000 0000 0000 0119) · `?who=member` (all disabled; "Only the account owner can pay. Ask Maya Chen
(maya@dermasuri.com).") · `?userId=` (View as: "Can't change plans from this view.") · downgrade (`plan=visibility`:
the card on file as one muted line "Visa ending 4242 · Expires 04/28 · Change", Due today $0 "Starts Dec 27 · no charge
today", "Confirm downgrade", "You keep Growth until Dec 27.") · demo (`sub=demo`: full price today, not prorated) ·
`?wallet=apple|google|none` · `?step=done`.

Validation (provider-style copy): "Your card number is incomplete." · "Your card's expiration date is incomplete." ·
"Your card's expiration year is in the past." · "Your card's security code is incomplete." Declines: "Your card was
declined. Try another card or call your bank." · "Your card has insufficient funds." · "Your card has expired."

## Done

Kept as the flow's one bold moment (ring → check, "You're on Authority", limits counting up in green), trimmed to the
moment only ("What's new for you" removed). Renamed `DoneStep.jsx` → `checkout/Done.jsx`, props
`{ plan, current, change, email, renews, onPlan, onDashboard }`. **Next session rebuilds Done.jsx** (the owner wants a
bigger premium sequence pending an animation-library decision); the file is self-contained for that. "See my plan" →
Plans (`sub=active&now=<plan>`), the card lands (existing `up-land`) and its "Your plan" tag settles in (`cx-pop`).

## Plans page (the persuasion)

- Cards: the old muted note became chips: "+100 prompts" "+5 competitors" (`deltaLabel`), "−100 prompts" on a smaller
  plan; a custom plan keeps "Custom limits, agreed with you".
- Selecting a card (a click on its body, or focus within it) gives it a 2px ink outline and opens **What changes**
  under the row: a small table (Growth · now | Authority) for Prompts, Competitors, AI engines, Price. `?sel=<id>`
  previews it. On phones the row scrolls to the selected card.
- "Trusted by" (client logos) stays on Plans as it mirrors the live app; flagged for the owner (the "no client logos
  anywhere" note was read as the checkout).

## Code

- `pages/plans/Checkout.jsx` (rewritten), `checkout/PayForm.jsx` (new), `checkout/Summary.jsx`, `checkout/parts.jsx`
  (rewritten: Shell, fieldCls, CardMark, AppleMark / GMark, WalletButton, PayButton, Secured, LinkBtn), `checkout/Done.jsx`.
- Deleted: `checkout/PlanStep.jsx`, `DetailsStep.jsx`, `PaymentStep.jsx`.
- `billing/change.js`: `limitsLine()` + a test (450 tests, 449 pass, 1 skipped).
- `index.css`: dead CSS from earlier checkout rounds removed (review timeline `.tl-dot/.tl-line/.tl-text`, `.pay-bar`,
  `.ck-step/.ck-reveal`, `--ck-room/headroom/over/pay-fill/stage/paper`, `.ck-bar*`, `.ck-pop/.ck-type/.ck-fade/
  .ck-line-x/.ck-spin/.ck-pay-bar`, `--ck3-*`, `.ck3-pop/.ck3-draw/.ck3-hl/.ck3-type/.ck3-morph`); kept what CardArt,
  Done and the Billing tab use. New block at the end: `/* Checkout one-page */` (`--cx-panel`, `--cx-panel-line`,
  `--cx-spin-track`, `--cx-wallet-bg/fg`, light and dark; `.cx-field`, `.cx-enter`, `.cx-reveal`, `.cx-brand`,
  `.cx-pop`, `.cx-spin`, `.cx-draw`).
- Tool: `_sync-tools/record-c4.mjs` (new).

## Invented copy (for review)

"Pay with" · "Card information" · "Country or region" · "Receipt to <email> · Edit" · "+ Add business details" ·
"Company name" / "Tax ID" (placeholder "Optional") · "Billing name" / "Receipt email" · "Prorated for the rest of this
month" · "Then $6,000/mo from Dec 27" · "Renews monthly until you cancel. Cancel anytime from Billing." · "Payments
secured by Stripe" · "Starts Dec 27 · no charge today" · "Confirm downgrade" · "You keep Growth until Dec 27." ·
"Waiting for your bank…" · "Only the account owner can pay. Ask Maya Chen (maya@dermasuri.com)." · "<Plan> isn't
offered any more" · "What changes" · "Growth · now".

## Not verified

Real Apple Pay detection (Safari UA sniff only; screenshots are Chromium → Google Pay); keyboard pass through the
country menu; screen reader output; the Terms / Privacy links are `#` placeholders; 3DS approval in a real bank window.
