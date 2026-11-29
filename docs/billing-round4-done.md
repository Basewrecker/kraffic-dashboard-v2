# Billing round 4: the Done moment

Date: 2026-11-29. Branch `design/app-sync-nov27` (folder `kraffic-worktrees/content-final`). Mock only.

Owner: "DONE SCREEN: go all out. This is the one heavy moment in the whole product. Smooth and premium, not cheap; ~4s
total, click anywhere to skip." Then the owner's polish notes (they override the first brief where they differ): the
app's typeface and type scale only, no uppercase or tracked labels, no green pills; an engraved card; one clean row of
numbers; bare engine marks.

Recordings (not in git): `~/Documents/kraffic-worktrees/billing-screenshots/round4/recordings/done-sequence-{light,dark,reduced}.mp4`
(`_sync-tools/record-d5.mjs`, copied from record-c4: Plans → select Authority → Upgrade → 4242 4242 4242 4242, 04/28,
123 → Pay → Done (the pointer moves) → See my plan → Plans). Stills: `…/round4/done/final/done-card-1440-light.png`,
`done-card-1440-dark.png`, `done-card-390-light.png`, `plans-landed-1440-light.png`.

## The sequence (ms from the Pay button's check; the spinner 1400 and the check 650 before it are unchanged)

| ms | What |
|---|---|
| 0–820 | The handoff: a copy of the summary panel lifts 6px and opens to the screen (clip-path inset → 0) while ink floods out of the Pay button in a circle (clip-path circle). The checkout page stays under it until the ink covers it. A direct link to `?step=done` starts on ink. |
| 620–1170 | The seal at the screen's centre: a thick ring draws itself, closes with an overshoot (scale 1.12, elastic back), the check strokes in. |
| 1120–2500 | Three shockwave rings ripple out across the screen and fade (140ms apart). |
| 1470–2120 | The seal shrinks into its place above the headline. |
| 1520–2400 | "You're on Authority": each letter rises out of its word's mask, blur 10px → sharp (26ms stagger); the filter is cleared after so the text is crisp. Behind it a huge outlined "AUTHORITY" fades in and then drifts with the cursor. |
| 1920–3020 | The plan card flies in with a 3D turn (rotateX 62°, rotateY −26°, rotateZ −9°, scale .68 → flat) and settles; one holographic sheen crosses it (2520–3420). It tilts with the cursor from then on. |
| 2520–3520 | The numbers roll like odometers 200 → 300 · 5 → 10 · 3 → 5, then each "+100 / +5 / +2" fades in beside its number. The engine marks orbit the card and settle into a row; the new ones (Grok, Perplexity) land last and get a small green dot. |
| 3570–4100 | The receipt line and the two buttons fade up; focus moves to "See my plan". |

Click, tap or Escape anywhere: `tl.progress(1)` (the end state, not off the page). Screen readers: "Payment complete.
You're on Authority." (polite live region). Reduced motion: the final screen with one 300ms fade; no reveal, no 3D,
the final numbers; "See my plan" goes straight to Plans.

**See my plan**: the other parts fade (250ms); a copy of the card on `<body>` flies (Flip.fit, 800ms) into the top of
the Authority card on Plans while the ink fades away; then Plans' own landing runs (the card's settle and the "Your
plan" tag), and the sidebar plan meter refills (it waits for the flight, then its bar moves from the old plan's
length to the new and the numbers roll 200 → 300). The Prompt Hub pill already rolls to the new room the next time it
shows (PlanPill's "changed" path).

Pointer: one rAF-throttled `pointermove` on window drives the spotlight, the word's parallax and the card's tilt with
`gsap.quickTo`; off on coarse pointers. Everything is in one `gsap.context`, reverted on unmount (listeners, timeline,
scroll lock).

## The screen (owner's polish)

- Ink screen tokens `--done-*` (index.css, `/* Done moment */`): fixed, the same in light and dark; light users get the ink too.
- Background: ink, faint grain (SVG noise), a soft spotlight (a blurred disc, not a gradient) following the cursor; no confetti.
- The card: 1.586:1, up to 420px (fits the phone; gives way on short screens), matte near-black, fine grain, a 1px light
  top edge, a soft long shadow. 28px padding, left-aligned: the Auden mark; "Authority" (40px semibold); the brand's
  monogram + name; "300 prompts · 10 competitors · 5 logins" muted. Only the sheen (once) and the tilt move. The sheen is
  the one gradient (owner's exception, this card only).
- Numbers: one row, thin dividers; the number (text-kpi, tabular), "+100" beside it (small, medium, green), "was 200"
  muted, then the label. No pills, no bars.
- Engines: each mark straight on the ink, 24px, 20px apart (mono marks turn white); "7 AI engines" under the row; a new
  engine has a small green dot top-right, `title` "New on Authority". The dot and the "+N" are the only green.
- 390: the same sequence; the card is the screen's width less 48px; the buttons stack.
- Generic for any upgrade: gains, "was", the new engines and the outlined word come from the catalogue pair (`current`
  → `plan`). A first subscription (no old plan): the final numbers, no gains, no dots. A downgrade keeps the quiet
  confirmation (`QuietDone` in Done.jsx), no heavy Done.

## Invented copy / data

- "Payment received. Your receipt is on its way to {email}. Renews {date}." (kept from the old Done.)
- "New on Authority" (the new engines' tooltip, from the plan's name).
- **Sample brand "Northfield"** with a drawn "N" monogram (`SAMPLE_BRAND` in DoneMoment.jsx), card only, clearly marked
  in code: Dermasuri is no longer a client. **The rest of the mock still uses Dermasuri** (brand switcher, receipts'
  maya@dermasuri.com, "Trusted by" strip, data) and may need the same swap.
- The Perplexity mark on the ink is drawn inline (an approximation, like the other marks in icons.jsx).

## Tech

- `checkout/Done.jsx`: `React.lazy` → `checkout/DoneMoment.jsx` (GSAP 3.15 + Flip, static imports there only). Checkout
  calls `preloadDone()` on Pay / wallet so the chunk is in by the check. Measured: the DoneMoment chunk is **113 KB raw /
  42.4 KB gzip** (GSAP core + Flip + the screen); GSAP is not in the entry chunk (grep of the build). The entry's own
  growth (the lazy wrapper, the handoff in Checkout.jsx, the meter tweak, the CSS block) wasn't isolated in a build
  (another session was editing the checkout at the same time); estimated well under 2 KB gzip.
- Only transform, opacity, clip-path, filter (the letters' blur) and stroke-dashoffset animate.
- `billing/moment.js` store: new key `flying` (the card is in the air); Sidebar's plan meter waits for it.
- Files: `pages/plans/checkout/DoneMoment.jsx` (new), `checkout/Done.jsx`, `pages/plans/Checkout.jsx` (handoff
  rects, page kept under the overlay, `toPlan({ defer })`, preload), `components/dashboard/Sidebar.jsx` (meter waits
  for `flying`; the bar starts at the old length after a plan change), `index.css` (`/* Done moment */`).

## Not verified

- A real 60fps measurement on a mid laptop (no performance trace taken; the recordings are headless Chrome screencasts).
- Safari / Firefox (clip-path circle and `100dvh` should work; not checked).
- The handoff on phones in a real browser (the panel there is the bottom bar; recorded only at 1440).
- Dev server note: after gsap was added the running server served duplicate React (its resolver still pointed at the
  old symlinked node_modules); it was restarted with `NODE_PATH=…/kraffic-develop/node_modules npx vite --port 5173
  --strictPort --force`, because this folder's node_modules has no native Tailwind/oxide binary.

## Round 2: the plan card's material (owner, 2026-11-29)

"Keep the layout and text exactly as now; add material and one meaningful visual. Restraint: tone-on-tone, nothing
bright." The card is now its own component, `src/pages/plans/checkout/PlanCard.jsx` (`{ plan, brand, animateIn }`),
rendered from the catalogue for every plan.

| Part | What |
|---|---|
| Material | Dark brushed metal: noise stretched sideways plus 1px horizontal lines (~2–3% contrast); a light falloff (lighter top-left, darker bottom-right); a bevel: a 1px inner edge, light along the top, gone by the bottom (a masked gradient border). |
| Pattern | The Auden waveform across the right half: one engraved bar per AI engine on the plan (Visibility 4, Growth 5, Authority 7, Enterprise 7), a few % lighter than the card with a cut-in lip. Heights follow the logo's own bar rhythm (6, 13, 18, 10, 14 of 18), stretched to n bars by linear interpolation, deterministic (`barHeights(n)`; 5 bars = the logo). On landing they rise one by one (scaleY, 40ms stagger, during the sheen). |
| Tier mark | Top right: short bars filled to the plan's level in its group (Visibility 1, Growth 2, Authority 3, Enterprise 4 of 4; the self-serve group: Starter 1, Plus 2, Pro 3 of 3). `title` + `aria-label` "Plan level 3 of 4". |
| Bottom row | The limits line left; the plan's engine marks right, 14px, all white at 50% (Gemini, Claude and Google too, on the card only; the row under the card keeps its colours). The marks are aria-hidden with one sr-only "7 AI engines included". |
| Name | A faint engraved edge (1px lighter top edge, a dark lower edge), same size and weight. |
| Light | A soft specular highlight (a tone-on-tone radial) follows the cursor across the card (the existing pointer listener and quickTo; off on touch and reduced motion), plus the one sheen on landing. Nothing else moves on the card. |

Decisions:
- **Bottom row when it doesn't fit**: with seven marks, the limits line and the marks don't fit on one row at the card's
  size (~336px rendered at 1440 with the app's UI scale; 342px on a phone). The row wraps in reverse, so the marks step up
  one line, still on the right, and the limits line never breaks. Visibility and Growth (4–5 marks) stay on one row.
- **Enterprise's limits** (custom): "500+ prompts · Custom competitors · Custom logins", as the Plans cards word custom
  limits. Its bars match Authority's (same 7 engines); only the tier mark differs.
- The falloff, bevel, specular and sheen are the card's only gradients (owner's exception, this card only).
- Reduced motion: the still card (bars in place, no highlight, no sheen).

Design preview (not a product page): `/plans/checkout?step=cards` renders the group's cards side by side on the ink,
still (`&group=self` for the self-serve cards). It's lazy-loaded with the card (Done.jsx `CardsPreview`).

Stills: `…/round4/done/final/cards-four-1440.png` (Visibility, Growth, Authority, Enterprise), `done-card-1440-light.png`,
`done-card-1440-dark.png`, `done-card-390-light.png` (reshot). Recordings re-recorded: `done-sequence-light.mp4`,
`done-sequence-reduced.mp4` (`done-sequence-dark.mp4` is from round 1).

Not verified: the specular highlight's look on a real trackpad (headless recording moves the pointer in straight
lines); `mask-composite: exclude` (the bevel) in Safari/Firefox; frame rate with the extra card layers.
