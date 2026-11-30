# Billing, the final pass: payment tabs, the bank payment, the states (mock)

Date: 2026-11-30. Branch `design/app-sync-nov27` (from `94271ecc`). Mock only; nothing in the app repo was edited.

Owner's brief (part 1): "Finish everything still open on billing in the mock": Billing page round 2, the checkout's
polish with **payment tabs: Card · Bank · Link; no SEPA**, the Done / downgrade / cancel screens, the states (payment
processing (bank), failed, downgrade scheduled, near limit, card expiring, cancelled) plus the **"Bank payments take
3–5 business days…" notice before a new signup pays by bank**, and no "What changes" table anywhere. Checked at 1440
and 1024.

Already built and only verified here: Billing round 2 (`docs/billing-round7.md`), the one-page checkout
(`docs/billing-round4-checkout.md`), the Done screen (`docs/billing-round4-done.md`), the calm downgrade and cancel
screens (`docs/billing-round5-downgrade-cancel.md`), the What changes removal (`94271ecc`).

## New: the checkout's payment tabs (`checkout/PayMethods.jsx`, `PayForm.jsx`, `Checkout.jsx`)

Under "Pay with", after the wallet button and "or": a tablist of three equal tiles (icon over label, 60px, 10px radius,
the selected one outlined in ink), then the tab's panel. ← → Home End move and select; the tab is in `?method=`.

| Tab | What it shows | Its own steps (addresses) |
|---|---|---|
| Card | The grouped card block, as before | `&cshow=declined` |
| Bank | A US bank account (a direct debit; no SEPA, no IBAN): the notice, "Search for your bank", six sample banks as monogram tiles, "Enter bank details manually instead" (routing number, account number, account holder name), the mandate line | `&bankstep=connected` · `&bankstep=manual` |
| Link | The receipt email, "Continue with Link", a 6-box one-time code, then the saved card "Visa •••• 4242", selected; "What is Link?" in a dark tip | `&linkstep=code` · `&linkstep=saved` |

- The button reads "Pay $2,333.33" on all three; the summary's footer keeps "Secured by Stripe". Country, the receipt
  line and the business details stay under the tabs.
- A downgrade ("Schedule change") keeps the card-on-file line and has no tabs.
- Every field is drawn to look like the payment provider's own; the app mounts the provider's element in its place.

## New: the bank notice (wording from the app)

The app already has the sentence. Source, read only: app repo, branch `feature/billing` (also `billing/par-a…d`),
`components/dashboard-redesign/billing/checkout-page.tsx`:
`BANK_NOTICE = 'Bank payments take 3–5 business days. Your plan starts once it clears. Pay by card to start now.'`
The rule behind it: `docs/billing/DECISIONS-USED.md`, "Delayed payments (a bank account), owner's rules" (2026-11-30):
access changes only when the payment succeeds; while it is processing the plan stays as it is; a new signup paying by
bank has no access until it clears. (`docs/billing/PARALLEL-PLAN.md` exists only on those branches, not on the app's
`develop`; it lists the notice as subagent A's work and does not word it.)

- **A new signup** (`sub=none` or `sub=demo`): a calm tinted notice at the top of the Bank panel with that sentence;
  "Pay by card" is a link that opens the Card tab.
- **A subscriber changing plans**: one muted line, "Bank payments take 3–5 business days. Your plan changes once it
  clears." ("Your plan changes once it clears." is the app's `return-page.tsx` wording for an upgrade.)

## New: "Payment on its way" (`checkout/CalmMoment.jsx`, mode `processing`)

Paying from a bank account never plays the celebration. The button spins, then the calm screen family: the headline
"Payment on its way", the notice's sentence under it, the timeline Today → "Around Dec 2".
- A subscriber: the plan they stay on today ("You stay on Growth until it clears"), the new one at the date ("Authority
  starts when it clears").
- A new signup: the plan's card as an outline today ("Payment processing"), solid at the date ("Authority starts when
  it clears").
- One line: "$2,333.33 from your bank account ending 6789. Until then nothing changes, and no other plan change can be
  made. We'll email you either way." Buttons: "See billing" / "Go to the dashboard". Reduced motion: the final screen.
- "See billing" opens Billing in its processing state (`?sub=processing`).

## Changed: Billing's processing state now follows the app's rule

Round 7 drew "payment processing" as already on Authority ("Authority is already active"). The owner's rule in the
app says the opposite (the plan changes only when the payment clears), and the new notice says it to the customer, so
the state was brought in line:
- The account stays on **Growth** (152 / 200) while INV-0007 ($2,333.33, bank account •••• 6789) is processing.
- Notice: "Your bank payment of $2,333.33 for INV-0007 is processing. Expected to clear around Dec 2. Your plan changes
  to Authority once it clears. Until then nothing changes, and no other plan change can be made. We'll email you
  either way." (the app's `billing-ui.tsx` wording).
- "Change plan" is off with the app's reason; on Plans, Authority's button reads "Processing". Next charge: $6,000 on
  Dec 27 "for Authority".
- `billing/state.js` (`processing.plan`), `plan/plan.js` (`ON_LIVE_PLAN`), `state.test.js`.
This is its own commit, so it can be taken back alone if the owner prefers round 7's version (the "Payment on its
way" screen would then need its captions changed to match).

## Fixed

| What | Fix | File |
|---|---|---|
| The "Active" pill sat on the card's engraved bars | The status sits in the card's top row beside the Auden mark (the bars start at the card's middle) | `checkout/PlanCard.jsx` |
| Authority's 7 engine marks wrapped and pushed its name up | The card's bottom block is two rows tall on every card; all four names are on one line. No text changed | `checkout/PlanCard.jsx` |
| "You keep Authority until Dec 27" looked fainter than "Starts Dec 27" (the card's long shadow fell on it) | Both captions use one solid grey (`--done-cap`) above the shadow | `checkout/CalmMoment.jsx`, `index.css` |
| The ended Overview kept its older hero and "Your data" card | One hero in the live hero's grid: the plan card as an outline with "Ended", "Your data is kept until" Apr 10 2027 as the big number, why it ended, "Subscribe again", one line of what the plan gave. Invoices and Activity flush under it | `BillingTab.jsx` |
| `?to=` (the booked plan) was lost when moving between pages | `to` is sticky like `sub` and `now` | `billing/state.js` |
| Change plan → "Schedule change" booked Visibility whatever was picked | It passes the picked plan (`to=`) | `BillingTab.jsx` |

## Addresses (for the port)

Checkout, an active subscriber upgrading (`K` = `/plans/checkout?plan=authority&from=growth&billing=live&sub=active&now=growth`):
- `K&method=card` · `K&method=card&cshow=declined`
- `K&method=bank` · `K&method=bank&bankstep=connected` · `K&method=bank&bankstep=manual`
- `K&method=link` · `K&method=link&linkstep=code` · `K&method=link&linkstep=saved`
- Done: `K&step=done` (the celebration) · `K&step=done&paid=bank` ("Payment on its way")

A new signup (`N` = `/plans/checkout?plan=authority&billing=live&sub=demo`; `sub=none` behaves the same):
- `N&method=card` (first subscription) · `N&method=bank` (the notice) · `N&step=done&paid=bank`

Downgrade: `/plans/checkout?plan=growth&from=authority&billing=live&sub=active&now=authority` (+ `&step=done`).
Cancel's calm screen: `/plans?billing=live&sub=cancelling&tab=billing&bye=1`. The four cards: `/plans/checkout?step=cards`.

Billing (`P` = `/plans?billing=live`): tabs `P&sub=active&tab=billing|usage|invoices|payment`; `&row=prompts`,
`&inv=INV-0007`, `&pay=card`. States: processing `P&sub=processing&tab=billing` (also `&tab=invoices`, `&tab=payment`,
`&tab=plans`) · failed `P&sub=pastdue&tab=billing` · downgrade scheduled `P&sub=scheduled&to=growth&tab=billing` ·
near limit `P&sub=active&usage=282&tab=billing` · card expiring `P&sub=active&card=expiring&tab=payment` · cancelled
`P&sub=cancelling&tab=billing` · ended `P&sub=ended&tab=billing` (`&ended=cancel|refund`, `&kept=past`).
Plans: `P&sub=active&now=growth&tab=plans` · `P&sub=active&tab=plans`. All of them are on `/billing-states`.

## Components, by screen

| Screen | Files |
|---|---|
| Checkout page | `pages/plans/Checkout.jsx` (state, validation, pay), `checkout/PayForm.jsx` (left column), `checkout/PayMethods.jsx` (tabs, Bank, Link, the notice's strings), `checkout/parts.jsx` (frame, fields, buttons), `checkout/Summary.jsx` + `Receipt.jsx` (the receipt summary) |
| Done (upgrade) | `checkout/Done.jsx` → `checkout/DoneMoment.jsx`, `checkout/PlanCard.jsx` |
| Payment on its way · downgrade · cancel | `checkout/Done.jsx` → `checkout/CalmMoment.jsx` (modes `processing`, `downgrade`, `cancel`), `checkout/fly.js` |
| Billing page | `pages/plans/BillingTab.jsx` (header, notices per state, ended hero, dialogs), `BillingOverview.jsx`, `BillingUsage.jsx`, `BillingInvoices.jsx`, `BillingPayment.jsx`, `BillingParts.jsx` |
| Plans ("Processing" on a plan) | `pages/plans/PlansPage.jsx` `cardAction` |
| Data | `billing/state.js`, `plan/plan.js`, `billing/checklist.js` |

## Invented (samples and copy to confirm)

- **The mandate line, for legal review:** "By continuing, you authorise Auden Labs, Inc. to debit your account for this
  and future payments under your plan's terms." (`?notes=1` outlines it.) The provider supplies its own text in the app.
- The six bank names (Alder Bank, Brightwater, Cinder & Co., Dovetail Credit Union, Eastlake Trust, Fernhill Savings):
  made up, drawn as monogram tiles, no logos. The connected account "Checking •••• 6789".
- Link's tip: "Link saves your payment details with our payment provider, so next time you pay with a one-time code
  instead of typing your card."; "We'll email you a one-time code to use the card you saved with Link."; "Signed in to
  Link as …"; the Link mark (a drawn glyph, not the provider's logo); the saved card (the card on file, 04/28).
- "Payment on its way"; "Around Dec 2"; "You stay on Growth until it clears"; "Authority starts when it clears";
  "Payment processing"; "$… from your bank account ending 6789."
- The field errors ("Choose your bank, or enter your bank details manually." and the three manual-entry ones).
- The ended hero's label "Your data is kept until".
- Dec 2 as the expected clear date is round 7's sample (3 business days after Nov 29).

## Checks (`~/Documents/kraffic-worktrees/_sync-tools/`)

- `billing8.mjs`: billing7's 98 Billing addresses plus 43 checkout, Done and state addresses × 1440 / 1024 / 390:
  sideways overflow, page errors, cut text, anything off screen, three equal tabs, no "SEPA" / "IBAN".
- `billing8-interact.mjs`: tabs by keyboard and after a reload, the Pay label and the footer per tab, the notice only
  for a new signup, the bank panel (search, pick, manual entry, errors, the mandate), pay by bank → "Payment on its
  way" → Billing processing, Link's code step, the downgrade without tabs, the sticky `?to=`, the plan card fixes,
  the captions, the ended hero, reduced motion.
- `billing7-interact.mjs` (round 7's 45: 44 pass; the one that pins the old notice's words "bank debit" fails by
  design, and `billing8-interact.mjs` checks that state with the new words), `billing7-flows.mjs` (as in round 7), `nocompare8.mjs` (no "What changes" or
  old-against-new block on 39 screens; "was N" is gone from the Done screens too, see below).
- Unit tests, `vite build`.

Screenshots: `/Volumes/Files/kraffic-design/billing/final/` (`billing/`, `checkout/`, `done/`, `states/`, `plans/`,
`contact-sheet.png`). The earlier set moved to `/Volumes/Files/kraffic-design/billing/round-1/`.

## The owner's four answers (2026-11-30, same day)

1. **"was 200" removed** from the Done, downgrade and fallback screens. Upgrade: the new number and its small "+100".
   Downgrade: "152 of 200" with a small muted "−100" (never green or red); the amber over-limit line is unchanged.
   `DoneMoment.jsx`, `CalmMoment.jsx`, `Done.jsx`.
2. **Tier colours: one indigo ramp, PROPOSED, not applied.** The live pages keep sky / soft indigo / indigo / lavender
   until the owner approves the swatch strip: `/Volumes/Files/kraffic-design/billing/final/tier-swatches-light.png` and
   `-dark.png` (`_sync-tools/billing8-tiers.mjs`, a first static strip), and in the mock the preview page
   `/plans/checkout?step=tiers` (`checkout/TierSwatches.jsx`, tokens `--tier-next-*` in `index.css`: the real tier
   mark, chip, chart fills and plan card drawn with the proposed values, on that page only; not yet screenshotted).
   The mock has no indigo scale token, only the one indigo
   (`utils/brandColors.js` `BRAND_PALETTE[0]` `#4F46E5`, dark `#716AEA`), so the steps are derived from it with
   color-mix in sRGB: light `#BCB9F5` (38% + white) · `#8E89EE` (64% + white) · `#4F46E5` · `#3731A0` (70% + black);
   dark `#C3C0F6` · `#9C97F0` · `#716AEA` · `#5A55BB`. Weak spots, shown on the strip: Visibility on the light page is
   1.76:1 against the page (fine as a bar or a chip fill, faint as the small tier mark); Authority against Enterprise
   is 1.58:1 in light and 1.43:1 in dark.
3. **Self-serve plans match the packages sheet** (its copy in the app repo, `scripts/fixtures/packages-sheet-local.csv`,
   resolved as `lib/plans-display.js` does). Changed in `plan/catalog.js`: Starter prompts 25 → 10, competitors 2 → 1,
   engines 4 → 2 (ChatGPT, AI Overviews); Plus prompts 50 → 30, logins 2 → 1; Pro prompts 100 → 75, competitors 5 → 3,
   logins 3 → 1, engines 5 → 4 (no Claude), refresh "Weekly, then daily" → "Weekly", competitor sentiment "1" → none.
   The four managed plans already matched (100 / 200 / 300 / 500+, 3 / 5 / 10 / as agreed, 2 / 3 / 5, engines 4 / 5 / 7 /
   all, review calls, engineering hours 10 / 20 / 30). Not in the sheet, left as the mock's samples: every price (the
   copy holds "$1,234" placeholders), a brands limit, Plus's refresh (blank), the self-serve "Competition level" row
   and "Email support", each plan's "for" line. The sheet writes Google's two engines as one item; the app's display
   counts two, and so does the mock (7 on Authority). The self-serve feature ticks (the sheet leaves several blank,
   e.g. no history or marketplace rows on Starter) were not changed: the brief was the plan numbers.
4. **The sample brand is Northfield everywhere.** 65 files: brands "Northfield" and "Northfield Men", domains
   `northfield.example` / `northfieldmen.example` (reserved), emails, data keys, report and prompt sample text, tests.
   The logo is a local "N" monogram (`public/logos/northfield.svg`): SiteLogo, the report's favicons and the brand
   dialog read it, so nothing is fetched for the sample brand. The alias sample reads "North Field".
   `grep -rni dermasuri src public index.html` returns nothing. Earlier round logs in `docs/` still say Dermasuri (they
   record what was true then). Spot-checks: `/Volumes/Files/kraffic-design/billing/final/northfield/`.
   Note: the sidebar's brand switcher truncates the longer domain ("northfield.exam…").

## Not finished: screenshots paused (owner, 2026-11-30)

All headless-browser runs were paused before the final set was shot (the Mac was out of memory). `final/` holds a
partial set from before the four answers (it still shows Dermasuri and "was 200" in places): treat it as stale. To
run when the owner says so, one at a time: `billing8-shots.mjs` (the full set), `billing8-sheet.mjs` (contact sheet),
`shot.mjs` on `/plans/checkout?step=tiers` light and dark, then `billing8.mjs`, `billing8-interact.mjs`,
`nocompare8.mjs` and `vite build` again on the final code, and delete `final/_work/`.

## Open for the owner

- The processing state changed (above). A new signup's own Billing page while its first payment is processing is not
  drawn: the mock has one sample (an upgrade), and "See billing" lands there for both.
- The "Active" pill is in the card's top row rather than on the name's line or beside the brand (both collide with
  the bars at 1024).
- The app's notice says "Pay by card to start now."; the brief's example said "start today". The app's is used.
- The sidebar's plan card keeps its own amber at 282 / 300 (the page shows red): outside this pass, as in round 7.
