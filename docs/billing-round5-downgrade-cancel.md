# Billing round 5: the calm Done screens (downgrade, cancel)

Date: 2026-11-29. Branch `design/app-sync-nov27` (folder `kraffic-worktrees/content-final`). Mock only.

Owner: "Downgrade confirmation: same visual family as the upgrade Done screen (ink screen, our type, the plan cards),
but calm and reassuring rather than celebratory. ~3s, click anywhere to skip." Plus a cancel-plan version in the same
style.

Media (external drive, CLAUDE.md §9): recordings `/Volumes/Files/kraffic-design/recordings/round5/`
`upgrade-light.mp4`, `downgrade-light.mp4`, `cancel-light.mp4`, `downgrade-reduced.mp4`, `cancel-reduced.mp4`,
`upgrade-downgrade-cancel-side-by-side.mp4` (3×960, each starting 0.6s before its Pay / Schedule change / Cancel plan
click; 10s). Script: `_sync-tools/record-e6.mjs <upgrade|downgrade|cancel> [light|dark] [reduce]` and `… stack`
(imports media.mjs; frames in `<media>/tmp`, deleted after). Stills: `…/screenshots/billing-screenshots/round5/final/`
`downgrade-1440-light/dark`, `downgrade-390-light`, `downgrade-over-limit-1440-light`, `downgrade-keep-confirm-1440-light`,
`cancel-1440-light/dark`, `cancel-390-light`, `plans-after-downgrade-1440-light`. Review shots: `…/round5/downgrade/r1/`.

## The screens (`src/pages/plans/checkout/CalmMoment.jsx`, lazy like the Done moment)

| | Downgrade (Authority → Growth) | Cancel (Billing tab) |
|---|---|---|
| Entry | Checkout's "Schedule change" → a check → this screen (replaces `QuietDone`) | Billing tab → Cancel plan → the dialog's "Cancel plan" (unchanged) → this screen (`?bye=1`) |
| Handoff | The summary panel opens to the screen (clip-path) and the ink fades in over it. No circle, no shockwaves. | The ink fades in over the Billing tab |
| Headline | "Growth starts Dec 27" (display size; the date never breaks) | "Growth ends Dec 27" (the sample account is on Growth) |
| Line | "Nothing changes today. You won't be charged until then." | "You keep everything until then. Nothing more will be charged." |
| Timeline (the hero) | A thin line drawing Today → Dec 27. Today: the Authority card (tier 3, 7 bars) lands first, "You keep Authority until Dec 27". Dec 27: the Growth card (tier 2, 5 bars) slides in and settles at 90%, dimmed, "Starts Dec 27". A small marker travels the line once. | Today: the plan's card. Dec 27: the same card slides in, then fades to its outline (PlanCard `outline`), "Access ends". The marker travels once. |
| Below | Usage, not just limits: "152 of 200 · was 300 · Prompts", "4 of 5 · was 10", "2 of 3 · was 5". No odometer (numbers appear). Over a new limit the column is amber and one amber line says what to do. Engines: Growth's in colour, then the leaving ones (Grok, Perplexity) dimmed at the end; caption "5 AI engines · Grok and Perplexity not on Growth from Dec 27". | One muted line in the cancel dialog's own words: "After Dec 27: scans stop, your dashboard is kept for 90 days, and your invoices stay available." |
| Copy line | "We've sent a confirmation to maya@dermasuri.com." | same |
| Buttons | "Keep Authority" (outlined) · "See my plan" (white) | "Keep my plan" (outlined) · "See billing" (white) |
| Keep … | Inline confirm on the ink: "Keep Authority? Your change to Growth will be withdrawn." Not now / Keep Authority. Then "You're staying on Authority" / "Nothing changes. It renews Dec 27."; the Dec 27 side and the usage fade; "See my plan" → Plans with `sub=active`, nothing scheduled ("You're staying on Authority."). | "Keep Growth? It renews Dec 27 at $3,500 per month." (the Billing tab's resume wording) · Keep my plan / Not now. Then "Your plan is back on"; "See billing" → `sub=active`, `msg=resumed`. |
| Leaving | "See my plan": both cards shrink into their cards on Plans (Flip.fit, 80ms apart), the ink fades; Authority stays "Your plan", Growth's card reads "Starts Dec 27"; the sidebar meter reads "Growth from Dec 27". | "See billing": the ink fades off the Billing tab (now "cancelling"). |

Timeline (ms from the button's check; the checkout's spinner 1400 and check 650 come before it):

| ms | Downgrade | Cancel |
|---|---|---|
| 0–650 | panel opens, ink fades in | ink fades in (0–300) |
| 450–1050 | headline word by word, the line under it | 150–750 |
| 850–1650 | points appear, the line draws; Today's card lands (950–1650) | 550–1350 |
| 1550–2250 | the Dec 27 card slides in and settles | 1250–1950 |
| 1700–2700 | the marker travels Today → Dec 27 | 1400–2400 |
| — | — | 1900–2500 the card fades to its outline |
| 2000–2600 | usage row, engines | 1700–2300 the line on what's kept |
| 2600–3050 | confirmation line, buttons; focus on "See my plan" | 2300–2750; focus on "See billing" |

Click / tap / Escape: the end state (`tl.progress(1)`). Live region: "Change scheduled. Growth starts Dec 27." /
"Plan cancelled. Growth ends Dec 27." (and the kept states). Reduced motion: the final screen, one 300ms fade, no
marker, no flight. Spotlight follows the cursor (off on touch); no tilt, sheen or rising bars on these cards (calm).
On phones the timeline runs down the left edge (the line is placed between the two points, whichever way they sit).

## Decisions

- Generic for any pair from the catalogue (`from` → `to`, the dates from the change / the subscription).
- Usage: prompts from the mock's count (152, `promptUsage().real`); competitors and logins from the billing sample's
  `usage` (4 and 2, `billing/state.js`, the same figures the Billing tab shows).
- Over a limit (preview: Growth → Visibility, `/plans/checkout?plan=visibility&from=growth&billing=live&sub=active&now=growth&step=done`):
  the column is amber (`--done-warn` = the usage ring's amber, its dark-theme value) and one line:
  "You'll keep 152 prompts and 4 competitors on Visibility, but can't add more. Remove 52 prompts and 1 competitor
  before Dec 27, or stay on Growth." (built from the numbers).
- `?to=<plan>` added to `billing/state.js`'s `scheduled` state (was always Visibility), so Plans after the downgrade
  shows the plan actually booked; the checkout sets it.
- `fly.js`: the flight to Plans is shared by both Done screens (several cards; each keeps its seen size and opacity).
- PlanCard gets `outline` (the card faded to its outline); no fork.
- Centring (owner's note 8): the upgrade Done screen checked at 1280, 1440 and 1600 with the UI scale; centred in all
  three. The off-centre screen was most likely the old downgrade `QuietDone`, which sat in the checkout's 1040px frame;
  it's replaced. QuietDone remains only for a downgrade with no current plan.
- BillingTab edit is minimal: the dialog's Cancel plan also sets `bye=1`, and the calm screen mounts when the account is
  cancelling and `bye=1`.

## Invented copy

"Nothing changes today. You won't be charged until then." / "You keep everything until then. Nothing more will be
charged." (owner's), "You keep Authority until Dec 27", "Starts Dec 27", "Access ends", "Not on Growth from Dec 27",
"We've sent a confirmation to …", "Keep Authority? Your change to Growth will be withdrawn.", "You're staying on
Authority", "Nothing changes. It renews Dec 27.", "Your plan is back on", the over-limit line above. The cancel line
reuses the dialog's wording ("scans stop, your dashboard is kept for 90 days, and your invoices stay available"; the 90
days is still pending decision 12 there).

## Not verified

- Real frame rate; Safari / Firefox.
- The cancel "Keep my plan" and downgrade "Keep Authority" paths were shot as stills (the confirm) and code-read, not
  recorded end to end.
- The 390 flight to Plans (the recordings are 1440).
- `?to=` isn't sticky like `sub`/`now`: after browsing away, the scheduled plan falls back to Visibility in the mock.
