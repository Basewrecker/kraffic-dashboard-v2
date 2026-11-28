# Billing: the design round (mock)

Date: 2026-11-28. Built from `docs/design-handoff/BILLING-BRIEF.md` (app repo, branch `docs/design-handoff`).
Everything here is in the mock only. Nothing was changed in the app repo.

The eight screens were designed on the brief's **recommended defaults**. Every element that depends on an open decision
or an open conflict is wrapped in `<Pending n="…">`; add `&notes=1` to any address to see them outlined and tagged.

## How to look at it

Run the mock (`npm run dev`) and open any address below. The full list of states, one address each, is
`src/billing/checklist.js` (167 states), and `/billing-states` in the mock lists them as links.
Screenshots of every state at 1440 and 390 wide, light and dark, are in
`~/Documents/kraffic-worktrees/billing-screenshots/` (not in git: about 650 images).

The switches (they stick for the browser tab until `?billing=off`):

| Switch | Values |
|---|---|
| `billing` | `live` (prices and card payments) · `off` (default: today's page, no prices) |
| `sub` | `none` · `demo` · `pending` · `active` · `scheduled` · `cancelling` · `pastdue` · `ended` · `demo-ended` |
| `ended` / `kept` | `nonpay` · `cancel` · `refund` / `past` |
| `who` / `userId` | `member` (a team member) / any value (an admin's View as) |
| `seller` | `paused` (can't take payments) · `test` (with `as=admin`: the admin sees prices) |
| `days` | 14 … 0, for past due |
| `tab` | `plans` · `billing` |
| `notes` | `1` outlines every pending-decision element |

## The screens and their files

| # | Screen | Address | Files |
|---|---|---|---|
| 1 | Plans with prices | `/plans?billing=live&sub=…` | `src/pages/plans/PlansPage.jsx`, `src/plan/catalog.js` |
| 2 | The review step | `…&review=<plan>` (dialog), `/plans/review?plan=<plan>` (page) | `src/pages/plans/ReviewModal.jsx` |
| – | Stripe's pages (placeholder, not a design) | `/plans/pay?kind=checkout|invoice|card` | `src/pages/plans/PayPlaceholder.jsx` |
| 3 | The return page | `/plans/return?show=…` | `src/pages/plans/ReturnPage.jsx` |
| 4 | The Billing tab | `/plans?billing=live&tab=billing&sub=…` | `src/pages/plans/BillingTab.jsx` |
| 5 | Past-due banner, demo notice, paused controls | any page with `?billing=live&sub=pastdue` | `src/billing/Shell.jsx` (`ShellNotices`), `src/plan/LimitTip.jsx` |
| 6 | Ended | `/plans?billing=live&sub=ended` | `src/billing/Shell.jsx` (`ReducedShell`, `AccessEnded`), `BillingTab.jsx` (`EndedCard`) |
| 7 | Workspace Payments | `/console/white-label/acme/payments?st=…` | `src/pages/console/PaymentsPage.jsx` |
| 8 | Superadmin billing | `/console/billing?tab=…` | `src/pages/console/BillingAdminPage.jsx` |

Shared: `src/billing/format.js` (money and dates, tested), `src/billing/state.js` (the sample states),
`src/billing/ui.jsx` (pills, tabs, banner, buttons, split button, renewal terms), `src/billing/consoleData.js`,
`src/billing/checklist.js`.

The click-through: Plans (`/plans?billing=live&sub=none`) → Subscribe → Review → Continue to payment → the placeholder
("Payment succeeds") → Return (paid) → Manage subscription → the Billing tab. Branches: the placeholder's "Card
declined" → Return (declined) → Try again; the past-due banner's Pay now → the placeholder → back with "Payment
received. Thank you."

## New components proposed

None of the brief's listed components was missing a fit. Three small things were added, each built from existing ones:

| Added | Why |
|---|---|
| `SplitBtn` (`billing/ui.jsx`) | The brief names the split button from Connect your data; the mock's main branch didn't have a shared one yet. It is the ink button plus `ActionMenu` (portal). When the Connect and Research dialog's split button lands from the sync, the two should become one component. |
| `StatusPill` with three tones | One component for the neutral pill, the green Connected / Active pill and the neutral pill with a red dot. The mock had the looks, not a shared component. |
| `Pending` + `?notes=1` | Review tooling only: marks pending-decision elements. Not for the app. |

## Elements that follow a pending decision

| Decision | Default designed | Where it shows |
|---|---|---|
| 6 When clients see prices | Only where billing is live | The plan card's big number (`$3,500 /mo`); the review step's Price row; the Billing tab's price line |
| 7 Currency, tax | USD, no tax line | "Charged in US dollars." in the review step |
| 9 When a change starts | At the next renewal, no part charge | "Starts Dec 27. No charge today." under Switch at renewal; the scheduled row; step 2 of Change plan |
| 10 What's paused | Dashboard readable; no scans, Sync, new prompts or brands | The banner's "Until then…" line; the disabled controls on Prompt Hub and Brand Setup |
| 11 Grace length | 14 days | "11 days left to pay" in the banner; "Pay by Dec 8" on the Billing tab |
| 12 What Ended keeps | Data 90 days, invoices for good | The ended card's "kept until" line; the cancel dialogs; the demo-ended card |
| 13 How long a checkout is held | 24 hours | "It's held until Nov 28, 2:14 PM"; the return page's Expired state |
| 14 The demo | Stays, leads into checkout | "See plans" on the demo notice where billing is live |
| 17 Public plans page | Not drawn | See "Not done" |
| C Refund / lost dispute | Ends access | The ended card's refund wording and "Talk to us" |
| Q6 Late payment moves the renewal | Yes | "Your plan now renews Dec 27." after paying |
| Q7 Downgrade over the limits | Keep everything, block adding | The notice in Change plan, step 2 |
| Harsh: does the seller see the minimum | No | The price editor leaves room for one helper line (visible with `?notes=1`) |

## The 9 open conflicts: what was designed

**Settled by the owner on 2026-11-28:** 1 to 7 stand as designed below (1: the new design system, the old console is redesigned later; 6: all four checks stay; 7: handled on the app side). 3 gained one line in the reduced shell saying why the rest is locked. 8: the old pages are deleted. 9: superadmin only in v1, agency admins later.

1. **Console style.** Screens 7 and 8 are in the locked design system, inside a plain stand-in frame. The old console wasn't touched or imitated.
2. **Demo banner.** Built on the plain sentence in a graphite card.
3. **Expired page.** An ended account signs in to the Plans page in a reduced shell (logo, Sign out). Today's "Account access ended" card is kept only for a demo that expired where billing isn't live, restyled on tokens.
4. **Support address.** The renewal terms use the workspace's address (`WORKSPACE.support`).
5. **Used above the limit vs the downgrade warning.** The warning is a sentence about the new plan ("You're using more than Visibility includes: 152 prompts (Visibility has 100)"), not a "used of limit" pair.
6. **Checklist.** Four lines: connected, verified, a priced plan shown, and the self-confirmed "Stripe's own failed-payment emails are off" with a tick box and "Show me where".
7. **Site Audit's "API access" dialog.** Not touched. No billing screen mentions a key.
8. **The mock's old Billing page.** It had two pages, now unrouted (`src/pages/billing/*`; `/billing` redirects to `/plans`): a Billing page (plan, usage rows, invoices, payment method, a switch-plan drawer) and "Choose a plan" (prices, a Monthly / Yearly switch, "We prorate the difference"). Yearly billing and proration contradict the brief, so the Billing tab was designed fresh. The old files can be deleted once this round is accepted.
9. **Who uses the Payments page.** Whoever opens it acts for the workspace. Nothing in the page depends on the console frame.

## Open questions back to the owner

- Does "Paid" on an invoice count as an active state (green)? Drawn neutral.
- Where billing is live the card's big number is the price and the prompt count leads "This includes:". The compare table's header still says "200 prompts". Is that the wanted place for the prompts?
- Does the seller see the minimum price? (Harsh.)
- The wording for a cancellation asked for while payments are disconnected ("We've received your cancellation. We'll confirm it by email as soon as it's in place."): shown in the cancel dialog, marked "owner sign-off".
- **Answered (owner, 2026-11-28): the renewal terms on the Plans page.** Under the plan cards, before a plan is picked, the first line reads "Plans renew every month until you cancel. You'll see the exact price before you pay." The review step names the amount.
- **New: the overdue invoice's amount.** On the Billing tab in past due, the amount is in the plan card's sentence and also in the overdue invoice's row. The row keeps it (a table row without its amount reads as missing data). The banner stays hidden there, as the brief says.
- **New: the pending card.** While a payment is pending, the other cards' buttons read "Subscribe" and are off. The brief says "others disabled" without a label.
- **New: "Card on file" for a team member** has no Update card button and no helper line.

## Notes for the port

New mock files: everything under `src/billing/`, `src/pages/plans/` (`PlansRouter`, `PlansPage`, `BillingTab`,
`ReviewModal`, `ReturnPage`), `src/pages/console/`, `src/plan/` (from the sync).

What the mock fakes and the app must supply:

- The account's state, plan, price, dates, invoices and card: all from `billing/state.js` (URL switches). The card's brand and last four must be read live when the Billing tab opens.
- Every action is a URL change with a short timer ("Opening…" 700 to 900ms). The app waits for its server.
- "Opening…" then `/plans/pay`: a placeholder for the provider's pages. Not to be ported.
- The price editor's refusal compares with a made-up floor in `consoleData.js`. In the app the server refuses; the page never knows the minimum.
- Workspace name, legal name, support address and owner email: `WORKSPACE` in `billing/state.js`.
- The console frame (`ConsoleShell.jsx`) is a stand-in.
- Plan names, counts, feature rows and prices are data (`plan/catalog.js`, `PRICES`); the three Self-serve plans are the mock's own samples.

## Not done, or not checked

- **A signed-out visitor on a public plans page** (decision 17) isn't drawn.
- **Reduced motion** was coded (fades only, final states) but not looked at in a browser.
- **Keyboard**: focus rings, tab order, Esc and focus return come from the shared Modal, drawer, menu and popover; not walked through screen by screen.
- **1024 and 1600 wide** weren't checked; 1440 and 390 were.
- Screen 8 was rebuilt on Walbox's structure: see `docs/billing-walbox-admin.md` (its Would block filters now filter).
- Screens 7 and 8 weren't tuned for 390 beyond not breaking (they're staff pages).

## Design review, 2026-11-28

The owner's eight fixes, then four self-review rounds (the fourth found nothing new). Round sheets are in
`~/Documents/kraffic-worktrees/billing-screenshots/rounds/`, named `r<round>-s<screen>-<light|dark|390>.png`: each is
one screen's key states. A round's sheets were shot BEFORE its fixes, so a fix's "after" is the next round's sheet.

### The owner's eight fixes (before: the first export; after: `r1-*`)

1. Compare plans header: the second Done for you / Self-serve switch is gone; the active group is a small muted label.
2. The current plan's card has the "Your plan" tag and an ink outline; the note under the hairline no longer repeats it.
3. "Upgrade at renewal" for bigger plans, "Switch at renewal" for smaller ones.
4. Where billing is live the compare header reads "$3,500 /mo · 200 prompts" under each name.
5. The footer note shows in full.
6. Review step: "We'll email you before each renewal." The renewal terms stay in the dialog and are no longer on the Plans page.
7. Billing tab: the status pill sits beside the plan name in the Your plan card; "Opens a secure page to change your card." is Update card's tooltip.
8. Past-due banner: "11 days left to pay. After that, your plan ends."

### Round 1 (before `r1-s*-light.png`, after `r1b-s*-light.png`)

| Found | Changed |
|---|---|
| Three black Subscribe buttons at once (no plan, demo, ended): breaks "one black primary per view" | Black only on one card: the demo's plan, else the "Most chosen" one. The others use the app's tint-filled button |
| Past due, Plans tab: a black Pay now in the banner and another on the card | The card's Pay now is tint-filled; the banner keeps the black one |
| A dialog opened straight from its address stayed closed (change plan, cancel, go live, disconnect), so the first export showed those states without their dialog | The shared Modal now opens once the page has settled |
| Payments, restricted and disconnected: the same Stripe button three times (header, alert, card or checklist) | The alert has the one button |
| Payments, not connected: no primary | The Stripe account card holds the black "Connect Stripe" |

### Round 2 (before `r1b-*` and close-ups, after `r2-s*-{light,dark,390}.png`)

| Found | Changed |
|---|---|
| One row of plan cards mixed two secondary button looks (outlined white and tint-filled) | Every secondary card button is the app's tint-filled one |
| Past due, Billing tab: "Update card" twice (Your plan and Payment method) | Once, on Payment method |
| The past-due sentence wrapped early beside empty space | Wider (640px) |
| Change plan, step 1: a wrapped limits line started with a dot | One limit per line |
| Phones: the plan row opened on the first card, so the user's plan and the black button were off-screen | The row opens on the user's plan (else the card with the black button) |

### Round 3 (before `r3-s*-light.png`, after `r4-s*-light.png`)

| Found | Changed |
|---|---|
| Payments, restricted: the checklist said "Connect your Stripe account" though it is connected | Check 1 passes; check 2 (verified) fails |
| Payments, not connected: "Connect Stripe" on the card and again in the checklist | Once, on the card |
| Ended: the locked line and the card both said "Your plan has ended" | The line reads "The rest of {product} is locked until you subscribe again." (demo: "until you pick a plan.") |
| Demo ended: a notifications bell in the reduced shell | Removed |

### Round 4 (`r4-s*-light.png`)

Nothing new. Checked again: one black primary per view on every sheet; green only on Active and Connected; red only on
error lines, the alert icon and the overdue / failed dots; no uppercase labels; bold value with a regular unit; no cut-off
text at 1440; dialogs, pills, tables and tooltips are the shared components.

### Left for the owner (couldn't decide)

- **The past-due Billing tab has one "Update card"** (on Payment method). The brief lists it on the Your plan card too. Removed as a duplicate.
- **"Subscribe" is black on one card only.** With no plan of your own, the black one is the "Most chosen" plan. That makes the page recommend it. If no plan should be favoured, all would be tint-filled and the page would have no primary.
- **The compare header uses "/mo"** ("$3,500 /mo · 200 prompts"), as asked. The brief's rule was "/mo only beside a plan card's big number"; this is now a second place.
- **The renewal terms' middle line** ("Cancel any time from Billing in your account, or email …. Cancellation stops the next renewal; the current period stays active until it ends.") is the brief's kept wording; it still reads a little legal.
- **Phones and dark** were reviewed on sheets in round 2 only; rounds 3 and 4 were 1440 light.
