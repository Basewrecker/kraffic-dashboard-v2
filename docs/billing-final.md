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

## The owner's second round of answers (2026-11-30)

"Plans follows the app's Nov 24–28 decisions (update the mock to match). Billing four tabs. Checkout + ink screens
full-screen. "Keep my plan". Remove "200 → 300 prompts". Mock footer lines. Tier ramp approved with two fixes: darker
Visibility (tier mark ≥3:1 on white), deeper Enterprise so it's clearly apart from Authority, light and dark. Keep the
processing-state change. Remove our mandate sentence; Stripe shows its own."

**1. Plans follows the app** (read only: the app's `feature/billing-design` worktree, `scripts/mock-unit/
plans-request.test.mjs`, `components/dashboard-redesign/plans.tsx`, `lib/plans.js`, `lib/plans-display.js`,
`docs/billing/parallel/design-port.md` §4). Changed in `PlansPage.jsx` and `plan/catalog.js`:

| Was in the mock | Now, as the app | Pinned by |
|---|---|---|
| The current plan's card had an ink outline at rest | The light border at rest on every card; ink only on hover or keyboard focus (`has-[:focus-visible]`) | `plans-request.test.mjs`, "cards: the light border at rest on every card; ink only on hover or keyboard focus" (owner, 2026-11-24) |
| "Your plan" beside the name, in place of "Most chosen" | "Your plan" in the note slot under the divider; the name's line keeps only the plan's tag | "the cards show the difference line in the note slot ("Your plan" on the current plan)"; `cardNote` (2026-11-25 / 28) |
| Chips "+100 prompts", "+5 competitors", and "−100 prompts", "−2 competitors" on a smaller plan | The app's words: only the larger limits, with logins ("+100 prompts · +5 competitors · +2 logins"), each part a chip; a smaller plan "Fewer prompts than your plan"; equal "Same limits as your plan"; nothing comparable "Custom limits" | the four "difference:" tests (`planDiff`); the chip per part: `data-diff-seg` |
| A line under the button: "Starts today, prorated." / "Starts Dec 27. No charge today." | Removed. A state's own line (request sent or failed, a payment started, a plan ending, a bank payment processing) sits in the note slot in place of the chips; nothing under the button | `design-port.md` §4 ("The cards have a note slot above the button (pinned rows)"); `PlanButton` `onNote` |
| The note area always there | The note slot only when some card of the tab has a note (then every card keeps it) | `plans-note-slot.test.mjs` (2026-11-28) |
| Not live: "Upgrade" was the ink button, "Current plan" outlined. Live: "Manage subscription" outlined | The current plan's button is the ink one ("Current plan"; live: "Manage subscription"); Upgrade / Switch / Talk to us outlined | "cards: the button label per plan from planAction; "Current plan" stays the ink button" |
| The booked plan's card: a dead "Starts Dec 27" button and a Withdraw text link | "Switching to Growth on Dec 27" in the note slot and a Withdraw button | the app's `ScheduledOnCard` (owner, 2026-11-28) |
| Team member: a line under each button | The reason in the disabled button's dark tip, as for an admin viewing as a client | the "viewing as a client" tests (the tip, not a line) |
| 16px radius, 12px rhythm | 12px radius, 20px padding, the divider 20px under the number, 16px to the note and the button, 24px to "This includes:" | the card's markup in `plans.tsx` |

Kept as the mock had it (the same in the app): the row order (name, number, divider, note, button, "This includes:",
competitors, logins, refresh, engines, call), the short labels "Upgrade" / "Switch" / "Talk to us". Not taken: the
app's Nov 29 billing labels "Upgrade now" / "Upgrade at renewal" on an active account (after the Nov 24–28 window; say
if the mock should follow those too).

**2. Four tabs; checkout and ink screens full-screen.** Already so, confirmed in code: `App.jsx` returns `<Checkout />`
for `/plans/checkout` before the dashboard shell (no sidebar); `DoneMoment` and `CalmMoment` (downgrade, cancel, bank
processing) are `fixed inset-0` overlays above everything. Nothing changed.

**3. "Keep my plan" everywhere.** The scheduled-downgrade notice and the calm downgrade screen said "Keep Authority":
now "Keep my plan", with the confirm "Keep my plan? Your change to Growth will be withdrawn." (Keep my plan / Not now).
Plans' "Resume" and its confirm, and the sentences around them ("You can keep your plan any time before Dec 27"). No
"Resume" label is left in billing (Reports' schedule list has its own "Resume" for a paused schedule: not billing).

**4. "200 → 300 prompts".** Nothing rendered it any more; the unused helpers `limitsLine` and `deltaLabel`
(`billing/change.js`) and their tests are deleted. The checkout summary keeps "300 prompts · 10 competitors · 5
logins". `nocompare8.mjs` now fails on any "N → N" or "was N".

**5. Footer.** Unchanged: "Renews monthly. Cancel anytime from Billing." and "Secured by Stripe · Terms · Privacy".

**6. Tier ramp, applied.** `--tier-*` in `index.css`; the proposal tokens are gone; `/plans/checkout?step=tiers` is the
reference page. One hue (243°), lightest → deepest in both themes. WCAG contrast ratios (computed):

| Step | Value | vs white | vs light page `#FAFAF9` | vs dark page `#000000` | vs dark surface `#111111` | vs ink card `#0A0A0A` | vs the step before |
|---|---|---|---|---|---|---|---|
| Light · Visibility | `#8984EB` | 3.20 | 3.06 | 6.56 | 5.90 | 6.19 | — |
| Light · Growth | `#6C65E8` | 4.50 | 4.31 | 4.66 | 4.19 | 4.40 | 1.41 |
| Light · Authority | `#4F46E5` | 6.29 | 6.02 | 3.34 | 3.00 | 3.15 | 1.40 |
| Light · Enterprise | `#261FB0` | 11.02 | 10.55 | 1.91 | 1.71 | 1.80 | 1.75 |
| Dark · Visibility | `#C7C4FB` | 1.65 | 1.58 | 12.72 | 11.44 | 11.99 | — |
| Dark · Growth | `#9F9BF6` | 2.47 | 2.37 | 8.49 | 7.64 | 8.01 | 1.50 |
| Dark · Authority | `#7B75F1` | 3.71 | 3.55 | 5.66 | 5.09 | 5.33 | 1.50 |
| Dark · Enterprise | `#5750E9` | 5.63 | 5.39 | 3.73 | 3.35 | 3.52 | 1.52 |

- Light: Authority stays the brand indigo `#4F46E5` and Visibility has to reach 3:1 on white and on the page, which
  leaves 2.0:1 between them; Growth sits in the middle, so those two gaps are 1.41 and 1.40, not 1.5.
- Dark: the same direction (Visibility lightest, Enterprise deepest), so the ladder reads the same way in both themes.
  Enterprise is a saturated indigo that still has 3.35:1 on the dark surface; Authority moved from `#716AEA` to
  `#7B75F1` to stay 1.5:1 from it.
- On the ink plan card the tier mark is the theme's value mixed 62% with white (as before): light theme `#B6B3F3`,
  `#A4A0F1`, `#928CEF`, `#7874CE` (10.1, 8.4, 6.8, 4.9 against the card); dark theme 14.6, 11.6, 9.2, 7.3.
- Not seen in a browser. One thing to look at then: the value printed inside this month's bar is white on the tier
  colour in light (3.2:1 on a Visibility bar, 13px semibold).
- The two static strips in `final/` (`tier-swatches-light.png`, `-dark.png`) show the first proposal, not these values.

**7. The processing-state change stays** (confirmed by the owner).

**8. The mandate sentence is removed** from the Bank tab, with its `?notes=1` outline; the payment provider shows its
own. (The "Invented" list above still names it: it no longer exists.)

## The owner's third answers, and the final run (2026-11-30)

"1. Plans on a paying account: follow the app's Nov 29 labels too ("Upgrade now" / "Upgrade at renewal"). The mock
always follows the app's approved wording. 2. Tier ramp approved as is. […] use dark text, not white, inside Visibility
chart bars. 3. Then run the final set […]". `CLAUDE.md` §2 now carries the rule: billing and Plans copy follows the
app's approved wording.

**Plans, live states** (`PlansPage.jsx` `cardAction`; source: the app's `components/dashboard-redesign/billing/
billing-ui.tsx`, `BillingCardAction` at line 295 and its constants at lines 39–65, read only):

| State | Was in the mock | Now (the app's string) | App source |
|---|---|---|---|
| Active, a plan that costs more | "Upgrade" | "Upgrade now" | line 333 |
| Active, bigger by limits but not dearer | "Upgrade" | "Upgrade at renewal" | line 333 |
| Active, any other plan | "Switch" | "Switch at renewal" | line 333 |
| Cancelling, the current plan | "Keep my plan" + "Your plan ends Dec 27" | "Manage subscription" (ink); the note stays "Your plan" | lines 319–322 |
| Cancelling, other plans | "Upgrade at renewal" / "Switch at renewal" | "Upgrade now" / "… at renewal" by the same rule, off | lines 333–335 |
| Past due, the current plan | "Pay now" (outlined) | "Manage subscription" (ink) | lines 319–322 |
| Past due, other plans | as cancelling | as cancelling, tip "Pay the overdue invoice to switch plans." (`PAST_DUE_TIP`, line 40) | line 335 |
| Bank payment processing, its plan | "Processing" + a line in the note slot | "Processing", off, tip `BANK_TIP_CHANGE` (line 64); no line | line 312 |
| Payment started, its plan | "Finish payment" + "You started a payment … held until" | "Finish payment" (ink), no line | lines 345–346 |
| Payment started, other plans | dead "Subscribe" | the short label, off, tip "You started a payment for Authority. Finish or change it first." | line 344 |
| Demo, the demo's plan | "Subscribe", tag "Your demo plan" | "Subscribe" (ink), note "Your plan" | lines 349–352 |
| Demo, other plans | "Upgrade" or "Subscribe" | "Upgrade" or "Switch" (the short label) | line 349 |
| Team member | tip | "Only the account owner can change the plan." (`TEAM_TIP`, line 41), unchanged | line 55 |
| Client view | tip | "Can't change plans from this view" (`VIEWING_TIP_BILLING`, line 42), unchanged | line 53 |

One string is the owner's, not the app's: the app's `CANCELLING_TIP` is "Resume your plan to switch."; the owner's
"Keep my plan" answer (no "Resume") makes it "Keep your plan to switch." in the mock. No plan / ended keep the mock's
"Subscribe" (the app's label there depends on a current plan the mock's sample does not have).

**Text inside a tier bar** (`billing/tierText.js`, tested; `--tier-on-*` in `index.css`): ink or white, whichever has
the higher contrast. Light: Visibility ink 5.73 (white was 3.20) · Growth white 4.50 · Authority white 6.29 · Enterprise
white 11.02. Dark: Visibility ink 11.10 · Growth ink 7.42 · Authority ink 4.94 · Enterprise white 5.63.

**Final run, one browser at a time:** `billing8.mjs` 141 addresses × 1440 / 1024 / 390: no findings ·
`billing8-interact.mjs` 44 checks, all passed · `billing7-interact.mjs` all passed (its texts updated: "bank payment",
"Keep my plan") · `nocompare8.mjs` 39 screens, no comparison, no "N → N", no "was N" · `billing7-flows.mjs` 3 of 4 (the
old upgrade address fails as in round 7) · unit tests 461 pass, 1 skipped · `vite build` passes.
`/Volumes/Files/kraffic-design/billing/final/`: 121 files (118 screens in `billing/`, `checkout/`, `done/`, `states/`,
`plans/`, `northfield/`, plus `contact-sheet.png` and `tier-swatches-light|dark.png` from `/plans/checkout?step=tiers`).

Seen and left: at 1024 the Plans cards keep their 240px width, so the row scrolls sideways to the current plan and the
first card is partly off the left edge (as before this round). The sidebar's brand switcher cuts "northfield.exam…".

## The owner's billing rulings of 2026-12-01 (final list, rounds 1–3)

Passed on by the app session (the owner: "Put these in the mock too … so the mock stays the source of truth"), then
confirmed by the owner as one final list. Applied on `design/app-sync-nov27`.

| Ruling | In the mock |
|---|---|
| No "paused" anywhere; after the grace period the plan ends | `billing/notice.js` has no paused kind. Ended by non-payment: a red, text-only banner "Your plan ended because the payment failed. Choose a plan to start again." The dashboard's past-due banner and the held controls say "on hold" (`billing/Shell.jsx`, `billing/state.js` `pausedReason`) |
| Ended screen: one button in the hero, "Choose a plan" → Plans | `BillingTab.jsx` `EndedHero`; no "Subscribe again", no second "Talk to us" |
| Failed banner: "Pay now" (primary, pays the overdue invoice in the page) and "Update card" (secondary) | `StateNotice`; the header no longer has a pay button |
| Green = Paid, Active and successful payments | The plan card's green Active dot and the Active pill are back |
| Amber only on meters at 75–90% and the card-expiring note | `BillingParts` `TONE`, the expiring banner and note |
| Red "left" count only at 90%+ (or a failed payment) | Unchanged (it already was) |
| Processing on a first plan: "Your plan starts once it clears."; "changes once it does" for upgrades | `StateNotice`; preview `?sub=processing&first=1` (Demo state: "Processing, first plan") |
| Sidebar ring and Plans usage bars: amber 75%, red 90% | `plan/plan.js` `ringTone` (tested, was 80 / 95); Prompt Hub's "· Upgrade" from 90%. The mock's Plans page has no usage bars (the app's `SlimUsage` isn't rendered either) |
| Invoices on touch: keep "For"; View / Download in a "⋯" menu at the row end | `BillingInvoices.jsx` `RowMenu` (a bottom sheet; `touch:` devices only); the hover overlay is hidden on touch |
| Compare table: no group label; price small and muted under the name | `PlansPage.jsx`, the table's sticky header |
| Tier mark in the checkout summary | `checkout/Summary.jsx` `Head` |
| "Review your plan" footer: Back left, Continue right on one row, the note under | The mock's version is Billing's Change plan dialog (the mock has no separate review dialog): `BillingTab.jsx` `ChangePlan` |
| Billing screens show the workspace's own logo, never a hard-coded Kraffic mark | The mock's billing screens use `components/ui/Logo` (the Auden AI mark, the mock's workspace); no Kraffic mark anywhere |
| Banners don't repeat a figure | Failed: "We couldn't take your payment. We'll try again on {date}." Processing: "Your bank payment is on its way. It usually clears by {date}. …" Near limit: "You're close to this month's prompt limit." + "Need more? Change plan" |
| Near-limit banner from 90% (the meter still turns amber at 75%) | `noticeOf` (tested) |
| Checkout "Due today" + "Pay $2,333.33" | Allowed: the Pay button is the one place an amount repeats |
| Overview chart | No value on this month's bar, no axis label at the current limit (or price); the Usage item keeps 152 / 300 |
| Kept as chosen | No button on Processing; no "Need more?" under the meter; no card-expiring banner for team members |

Not in the mock (app only): the lab's "Billing tick: on / off" toggle, and the past-due emails' wording ("Your payment
of {amount} didn't go through. We'll try again on {date}. Your plan stays active until {date}.").

**Past due, ruling A (owner, 2026-12-01):** the plan stays fully active until the grace period ends. Scans, Sync
now and adding prompts, brands and competitors all keep working (the app already did: it gives full access during the
14-day grace). The mock's holds are gone (`pausedReason` removed from Prompt Hub and Brand Setup). Both banners say it,
in the email's words: the dashboard banner "Your payment of {amount} didn't go through. We'll try again on {date}. Your
plan stays active until {date}."; the Billing banner "We couldn't take your payment. [We'll try again on {date}.] Your
plan stays active until {date}." (no amount: the hero shows it). The retry sentence shows only when a retry date is
known. Still blocked while past due, as in the app: changing plans ("Pay the overdue invoice to switch plans.").
The dashboard banner (owner, confirmed 2026-12-01): shown only to the account owner and billing admins (an agency admin
or superadmin viewing the account; in the mock `?userId=`), never to a plain team member; a close ("Dismiss for today")
hides it until the viewer's next calendar day (`billing/pastDueBanner.js`, tested; the mock keeps it in this browser's
storage).

## Open for the owner

- The processing state changed (above). A new signup's own Billing page while its first payment is processing is not
  drawn: the mock has one sample (an upgrade), and "See billing" lands there for both.
- The "Active" pill is in the card's top row rather than on the name's line or beside the brand (both collide with
  the bars at 1024).
- The app's notice says "Pay by card to start now."; the brief's example said "start today". The app's is used.
- The sidebar's plan card keeps its own amber at 282 / 300 (the page shows red): outside this pass, as in round 7.

## Plans alignment pass (owner, 2026-12-03, as the app: commits fb4615b4, da78789a, fd44afd4, 50c0d377)

- **Centred:** "Trusted by" (label and logos as one group) and the Customized / Self-serve switch, on the cards'
  container. The title and the Plans / Billing tabs stay left.
- **The cards are left-aligned** (owner, same day, app commit 59082f2e: the centred row and the cards-over-the-table
  layout were undone). Equal slots sized by the tab with the most plans, from the content's left edge on both tabs, so
  switching tabs keeps Starter / Plus / Pro where Visibility / Growth / Authority are and the 4th slot stays empty. No
  label column above the cards. The compare table is as it was before the pass.
- **The same rows on every card**, in this order: prompts (where the price is the big number, on every card of the tab,
  Enterprise too), competitors, logins, refresh, AI engines, then the review call where the plan has one. A row a plan
  has no value for stays, muted, as "—" with the row's name. The rows are on shared grid rows (subgrid), so they are at
  the same height on every card. `src/plan/cardRows.js`.
- **A plan with no price** (Enterprise), where the others show theirs: the price spot reads "Custom" with "pricing"
  where they say "/mo"; its "500+ prompts" stays the first row (owner, 2026-12-03). The card gap is 12px (the app follows).
- **The note slot**: one chip style for every note (a state's line too, which wraps inside its chip), 52px tall on every
  card of the tab, nothing cut.
- **The booked plan's card** button reads "Keep my plan" (was "Withdraw"); the confirm was already "Keep my plan?".
- Also fixed the same day: Plans crashed in the processing, payment-started, cancelling and past-due states; the cards
  came out 2 per row at 1440.

## The receipt drawer and its PDF (owner, 2026-12-03; awaiting the owner's review)

Billing → Invoices → a row. `src/billing/receipt.js` (`receiptOf`, tested) builds one receipt object; the drawer
(`src/pages/plans/BillingInvoices.jsx`) and the PDF page (`src/pages/plans/receipt/ReceiptPdf.jsx`, `/plans/pdf?inv=…&paper=a4|letter`)
draw it with the same pieces (`receipt/ReceiptParts.jsx`).

- **Header**: the workspace's logo and name, newer / older, Close; then the title, the status pill and the invoice number.
  The title is "Receipt" for a paid or refunded invoice, "Next invoice" for the upcoming one and "Invoice" for one that
  isn't paid (failed, processing): an unpaid invoice is not a receipt.
- **Hero**: the label and the amount (40/44 semibold), then one muted line. Paid: "Paid Nov 29, 2026 · Visa ending 4242".
  Upcoming: "Due …". Failed: the amount in red, the decline, the retry date and "Pay now". Processing: the bank account and
  the day it should clear. Refunded: the amount muted, the refund date and where it went back to.
- **From / Billed to**: the workspace's legal entity, address, tax ID and support address; the customer's company, address,
  tax ID and receipt email. A line we don't have isn't drawn (`partyLines`; preview `&details=min`).
- **Line items**: description (the plan with its tier mark, the period under it), qty, amount. The proration credit is its
  own muted line with a minus ("Unused time on Growth, Nov 29 – Dec 27, 2026"). Then subtotal, tax or "No tax", total,
  amount paid, (refunded,) amount due.
- **Payment**: the method with its brand's logo, the date and time, the receipt number (paid only).
- **Activity**: this invoice's events, oldest first, in the GEO Tech Audit timeline's pattern. Only what happened; the
  upcoming invoice has none.
- **Footer** (stays put; the body scrolls): newer / older and "2 of 8", "Email receipt" ("Email invoice" when unpaid; none
  for the upcoming one), "Download PDF" (the one primary; off with its reason for the upcoming one).
- **PDF**: the same layout on A4 or Letter, always light: logo, title, hero, from / to, line items, totals, payment, and a
  footer with the support address and "Page 1 of 1". No activity timeline.
- **The app must supply** (samples in the mock): the seller's address and tax ID (`WORKSPACE`), each event's time of day,
  the receipt number, tax. `components/audit/DrawerShell.jsx` gained optional `header`, `width` and `bodyClass` props; its
  other users are unchanged.
- Screenshots: `/Volumes/Files/kraffic-design/billing/receipt/` (`receipt-shots.mjs` in `_sync-tools`).
