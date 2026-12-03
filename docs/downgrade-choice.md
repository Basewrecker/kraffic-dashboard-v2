# Choose what to keep: every state and its words

Owner's spec, 2026-12-02. On a downgrade that lowers a limit below what the account uses, the client chooses what
stays active. What isn't kept is paused at the renewal: listed, greyed, tagged, never deleted. The mock is the source of
truth; the app copies these strings exactly. `{…}` is a value from the data.

Code: rules `src/plan/keep.js` (tested in `keep.test.js`) · account items `src/data/keep.js` · state
`src/plan/keepState.js` · the step `src/pages/plans/keep/KeepStep.jsx` (`/plans/keep`) · page parts `src/plan/Paused.jsx`.

## Step by step, for downgrades and upgrades (owner, 2026-12-03)

**A plan that is set to end, and a plan set by hand (owner, 2026-12-03; the app's own strings, mirrored here):**
- Plans, the plan's own card: **"Keep my plan"** (ink), one click, no confirm and no payment. The card's note slot then
  says "**<Plan>** will keep renewing on **<date>**." (`role="status"`, `data-billing-kept-line`; mock: `&keptcard=1`).
- Plans, the other cards stay on: **"Upgrade now"** for a plan that costs more, else **"Switch on <date>"** (the day
  the plan was set to end). `billing/change.js` `endingLabel`, tested. Only an overdue invoice switches them off.
- Both go into the step-by-step flow, which says first (`KeepFlow` `before`, `data-keep-before`): "Your <Plan> plan was
  set to end on **<date>**. You’ll switch to **<new plan>** on **<date>** instead." or, for an upgrade, "… Once this
  upgrade is paid it keeps renewing instead." The Billing tab's change confirmation starts with the same sentence
  (`data-change-was-ending`), and the upgrade checkout says the upgrade one under the pay button
  (`data-checkout-was-ending`). `wasEndingParts`, tested. The checkout no longer turns away a plan set to end.
- A plan set by hand that ends on a date, no subscription: one line under the Plans title (`data-plans-handset`):
  "Your <Plan> access (set by your agency) ends **<date>**. Choose a plan to keep going after that." A direct client:
  no bracket. `handSetParts`, tested. Mock: `?sub=none&handset=1` (`&agency=0`).
- Plans: "Trusted by" and the Customized / Self-serve switch are left-aligned again.
- Not mirrored: the app's "Review your plan" dialog and its error step ("Choose another plan" / "Open Billing" /
  "Try again"). The mock has no such dialog (a card goes to the flow or the checkout), so there is nothing to copy from.
Screenshots: `/Volumes/Files/kraffic-design/billing/ending-hotfix/` (`_sync-tools/plans-ending-shots.mjs`, 4 CHECK lines).

**Follow-ups (owner, 2026-12-03, from the app's port):**
- **The server's refusal reason under the last button.** `onFinish` may reject with an error carrying `reason` (one
  plain sentence). The bar (and the phone line) then reads "<reason> Nothing was changed." with Retry; without a reason
  it stays "Couldn’t save your choices. Nothing was changed." (`keepFlow.js` `failedWhy`, `failedLine`, tested; mock:
  `&save=reason`).
- **Suggested competitors read "Named in N answers".** A competitor or suggestion row's count line is the string the
  data chooses (`note`); without one it falls back to "In N answers with you" from `together`, and to nothing when
  neither is there (`keepFlow.js` `countLine`, tested). The "Suggested from your answers" block is left out when the
  list is empty.
- **A first purchase** uses the upgrade wording ("Set up <Plan>", "Continue to payment"): no wording of its own.
- **The cookie notice never covers a bottom bar.** Fixed bars carry `data-bottom-bar` (this flow's bar, the checkout's
  pay bar, the prompt table's bulk bar); `CookieBanner` measures them and sits above (phones: directly on top of the
  bar; from md: 24px above it, bottom right). The mock now also shows `?state=cookies` on `/plans/keep` and
  `/plans/checkout`.

This replaces the single screen for a plan change. Where this section and the older ones below disagree, this one wins.

Code: rules `src/plan/keepFlow.js` (tested in `keepFlow.test.js`) · the flow `src/pages/plans/keep/KeepFlow.jsx` (props
in, one callback out; reads and saves nothing) · its step panels `src/pages/plans/keep/panels.jsx` · the mock's page
around it `src/pages/plans/keep/KeepStep.jsx` · what a step can add `src/data/keep.js` `keepExtras()`.

**The flow.** Steps in this order, always all four: Prompts → Engines → Logins → Competitors (also the order of the
tabs after the change, and of "fewer prompts, engines, logins and competitors"). The primary button is **Continue**
and moves to the next step; on the last step it is **Schedule change** (downgrade), **Continue to payment** (upgrade)
or **Save choices** (a booked downgrade). **Back** goes to the previous step; on the first step it leaves. The tabs
stay clickable; each shows its count against the limit and ✓ within the limit (the red count and alert icon over it).
Continue waits only for the step it is on; the last button waits for every step. The bar says "Step 2 of 4", or why
the button waits.

**Every plan change goes through it.** Plans' card button and Billing's Change plan both open it (`changeHref`,
keepState.js): a bigger plan as `mode=upgrade`, a smaller one as `mode=downgrade`. A first subscription (no plan yet)
goes straight to the checkout. A downgrade's last button schedules the change and lands on the calm screen (from
Billing: back on Billing); the checkout's own "Schedule change" page is no longer on the way. An upgrade's last button
goes to the checkout, which lists what was added under the Pay button.

**A step within its limit** has no checkboxes: the list, and the line "You have 3 of 10. You can add 7 more." At the
limit: "You have 5 of 5. That’s all your new plan includes." No limit: "You have 3. Your new plan has no limit." A
step over its limit is the picker as before (checkboxes, the counter, Reset to our picks) and adds nothing.

**Adding in place**, while the new plan has room (a step that opened full or over shows no form):

| Step | What | Words |
|---|---|---|
| Competitors (any plan change) | rows: logo, name, domain, "In {60} answers with you". Block "Add competitor" with the counter "{5} of {10}": a domain field + Add, then "Suggested from your answers" (logo, name, domain, "In {41} answers with you", Add). An added row: "New" · Remove | field placeholder "competitor.com" · errors: "Enter a domain, like example.com." · "That competitor is already on your list." · "That’s your own site." · "Your new plan’s {10} competitors are all used." · under the block: "Tracked from the first sync after payment." (upgrade) / "Tracked from {Dec 27}, when the change takes effect." (downgrade) |
| Logins (any plan change) | rows as before (owner locked when choosing; a pending invite reads "Invite pending" and counts). Block "Invite someone" "{4} of {5}": Email + Role + "Add invite". A queued row: the email, its role, "Sends after payment" / "Sends {Dec 27}" · Remove | errors: "Enter an email address, like sam@example.com." · "That person is already on your team." · "That person already has a pending invite." · "You’ve already added that invite." · "Your new plan’s {5} logins are all used." · under the block: "Invites are sent after payment." / "Invites are sent on {Dec 27}, when the change takes effect." |
| Prompts (upgrade only) | Block "Add prompts" "{154} of {300}" above the table: a box, "One prompt per line", + Add. Added ones listed with "New" · Remove | errors: "Type a prompt first." · "You already track that prompt." / "…those prompts." · note: "{2} already tracked" · "{2} left out: no room on your new plan" |
| Engines | no adding here | with room: "Turn engines on in Tracking once the change is live." (a downgrade's Prompts step with room: "Add prompts in Prompt Hub once the change is live.") |

A block that filled up with what was added here: "You’ve used all {5}. Remove one to add another {competitor}."

**Nothing is saved until the last button.** Under the intro: "Nothing is saved until you choose “{Schedule change}”
on the last step." The draft lives in the flow's own state; leaving by the header arrow or Back calls only `onLeave`.
The last button calls `onFinish({ keep, add })` once. If that save fails the flow stays open: "Couldn’t save your
choices. Nothing was changed. Retry" (`?save=fail`).

**Titles and intros.** Downgrade, something over: as before. Downgrade, all within: "{Growth} starts **{Dec 27}**.
Everything you use now fits it, so nothing is paused." Upgrade: title "Set up {Authority}", intro "{Authority} starts
today, once you’ve paid. Check what you track and add to it now, or add later."

**Prompts table.** The Topic column shows only when some prompt has a topic; no column of "—" (`?topics=0`).

**Elsewhere.** Billing's Change plan confirm: the button reads "Continue" ("Choose what to keep" when something is
over); the note under it "Next: check what you track, then pay. Card details go straight to our payment provider."
(upgrade) / "Next: check what you track, then schedule the change." / "Nothing is scheduled until the last step."
Checkout, after an upgrade's flow: "After payment: {2 competitors, 1 invite and 2 prompts} added. Change".

### What the app hands in and gets back (KeepFlow.jsx's props)

| Prop | Shape |
|---|---|
| `tabs` | `[{ kind, limit, count, items }]`, all four, in the order prompts, engines, logins, competitors. `limit: null` = no limit. Items as below, already in the pre-selection's order. `pick: true` forces the checkboxes (swap, restore) |
| `direction` (or `mode`) | `'downgrade'` \| `'upgrade'`; the mock also uses `'change'`, `'swap'`, `'restore'` |
| `planName`, `day` | "Authority", "Dec 27" |
| `suggestions` | `{ competitors: [{ id, label, domain, together }] }` |
| `roles`, `own` | `[{ id, label }]` (one role is shown as text, two or more as a menu) · the brand's own domain |
| `start`, `pre` | `{ keep: { kind: [id] }, add }` to open with · `{ kind: [id] }` for "Reset to our picks". Both optional |
| `initialTab`, `onStep(kind)` | the step it opens on · told when the step changes |
| `onFinish(result)` | `{ keep: { prompts, engines, logins, competitors: [id] }, add: { competitors: [{ domain, name }], logins: [{ email, role }], prompts: [{ text }] } }`. May return a promise (pending: "Saving…"; rejected: the error line) |
| `onLeave()` | the header arrow, and Back on the first step |

New item fields: a competitor's `together` (answers that named it and the brand; the mock's number is a sample share
of its mentions) and a login's `pending`.

### URLs

| Scenario | URL |
|---|---|
| Downgrade over every limit (Authority → Starter) | `/plans/keep?billing=live&sub=active&now=authority&mode=downgrade&plan=starter&from=authority` (`&tab=engines` opens a step) |
| Downgrade within every limit (Authority → Growth) | `…&mode=downgrade&plan=growth&from=authority` |
| Some over, some within (Authority → Visibility) | `…&mode=downgrade&plan=visibility&from=authority` |
| Upgrade (Growth → Authority) | `/plans/keep?billing=live&sub=active&now=growth&mode=upgrade&plan=authority&from=growth` |
| No topics · the save fails | add `&topics=0` · `&save=fail` |

Screenshots: `<media>/billing/keep-steps/` (`_sync-tools/keep-steps-shots.mjs`, which also checks in the browser that
abandoning saves nothing and that the last button hands the adds to the checkout).

### Not decided by the owner (the mock's own choices)

- The upgrade's title "Set up {Plan}" and both intros.
- Engines can't be added in the flow (only competitors, invites and, on an upgrade, prompts were asked for).
- Prompts are added in an inline box, not by a link to Prompt Hub (a link would leave the flow and lose the draft).
- A step that opened over its limit never shows an add form, even after unticking below the limit.
- One invitable role (Member), shown as text; the menu appears when the data lists more.
- Billing's Usage counts 2 logins where the flow counts 3 (it counts the pending invite, as ruled on 2026-12-02).

## Sample scenarios (URLs)

The mock's account is on Authority (`billing=live`): 152 prompts, 5 engines on (AI Overview, AI Mode, Gemini, ChatGPT,
Claude), 3 competitors on Northfield, 2 active logins (owner + one member). All from the mock's existing samples; no
usage was invented. Renewal Dec 27.

| Scenario | URL |
|---|---|
| All four limits over (Authority → Starter: 10 prompts, 2 engines, 1 competitor, 1 login) | `/plans/checkout?billing=live&sub=active&plan=starter&from=authority` (redirects to the step) or `/plans/keep?billing=live&sub=active&mode=downgrade&plan=starter&from=authority` |
| Prompts and engines over (Authority → Visibility) | `/plans/keep?billing=live&sub=active&mode=downgrade&plan=visibility&from=authority` |
| Only prompts over (Authority → Visibility, an account with Claude off) | `…&plan=visibility&from=authority&tracked=4` (`tracked=4` is a mock-only sample switch) |
| None over: the step is skipped, "Schedule change" as today (Authority → Growth) | `/plans/checkout?billing=live&sub=active&plan=growth&from=authority` |
| From Billing's Change plan | `/plans?billing=live&sub=active&tab=billing&change=visibility` |
| The scheduled period, with the entries | Billing `/plans?billing=live&sub=scheduled&to=starter&tab=billing` · Prompt Hub `/tracker?billing=live&sub=scheduled&to=starter` · the step `/plans/keep?billing=live&sub=scheduled&to=starter&mode=change` |
| After it takes effect (on Starter) | `/tracker`, `/tracking`, `/brands`, `/team`, `/overview`, `/sentiment`, `/opportunities/content`, `/benchmarking`, each with `?billing=live&sub=active&now=starter&paused=starter` |
| Choose what's active (swap in bulk) | `/plans/keep?billing=live&sub=active&now=starter&paused=starter&mode=swap` |
| Upgrade later (Starter → Visibility), "Turn paused items back on" | Plans `/plans?billing=live&sub=active&now=visibility&paused=starter&tab=plans&msg=upgraded` · the step `/plans/keep?billing=live&sub=active&now=visibility&paused=starter&mode=restore` · Prompt Hub `/tracker?billing=live&sub=active&now=visibility&paused=starter` |

`?paused=<plan>` = items were paused when the account moved to that plan; `?now=` = the plan today. Both are sticky for
the tab, like the other billing switches. The choice and the paused items are kept in the tab's session.

## The rules (keep.js)

- (Superseded 2026-12-03 for a plan change: every step shows, Prompts · Engines · Logins · Competitors.) After the
  change (swap, restore) a tab shows only for a kind with paused items.
- Pre-selection, ticked when the step opens and applied at the renewal if the client never confirms:
  prompts: the longest tracking history first (a tie: higher visibility, then A→Z); engines: the new plan's listed order
  (its catalogue list), then the rest in Tracking's order; competitors: the most mentioned first; logins: the owner first,
  then the most recently active.
- The owner's login can't be unticked or paused.
- Pending invites count toward the logins limit and are in the Logins picker, marked "Invite pending", ranked after the
  members. Only the ones left out of the choice are cancelled at the renewal; the owner can send them again later
  (owner, 2026-12-02: "Pending invites count toward the limit; extra ones are cancelled at renewal (the owner can
  re-send later)"; keep.js `droppedInvites`, `inviteNote`). After the change a cancelled invite is gone from Team, not
  paused.
- Ticking past a limit is allowed; Continue waits until every tab is at its limit or under.
- After the change: active = everything not paused. "Turn on" only while the plan has room; at the limit the action is
  "Swap" (opens "Choose what's active" on that tab).
- Upgrade: "Turn paused items back on" lists only paused items, pre-ticked in the same order, up to the room the new
  plan gives (new limit − active).
- The note: only while something is paused. Engines are named only on pages whose numbers average the engines.

## Owner rulings (2026-12-02)

- The engine limit is a count: the client keeps any engines, up to the plan's number. With no choice made, the
  pre-selection is the first N in the plan's listed order. (As built.)
- Prompts: the longest tracked first, even when that keeps prompts with 0% visibility. (As built.)
- Pending invites count toward the limit; extra ones are cancelled at the renewal and the owner can re-send them later.
  (Built: invites in the Logins picker, the note about the extra ones, `droppedInvites` / `inviteNote`.)

## Every state's words

### The step (`/plans/keep`), full-screen, header "Checkout" (downgrade) or "Plans" (other modes)

| State | Where | Exact text |
|---|---|---|
| Title, downgrade and change | H1 | Choose what to keep |
| Intro | under the title | {Plan} starts **{Dec 27}** and includes less than you use now. What you don’t keep is paused, not deleted. |
| Pre-selection line | under the intro, muted | We’ve ticked a starting set. If you don’t confirm, it applies on {Dec 27}. |
| Tab label | tabs | Prompts {n}/{limit} ✓ · Engines … · Competitors … · Logins … (✓ "within the limit"; red count and alert icon "over the limit") |
| Prompts line | panel | Your new plan includes {10} prompts. You have {152}. Choose the {10} to keep tracking. |
| Engines line | panel | Your new plan includes {2} engines. Choose {2} of your {5} engines. |
| Competitors line | panel | Your new plan includes {1} competitor per brand. {Northfield} has {3}. Choose the {1} to keep tracking. |
| Logins line | panel | Your new plan includes {1} login. Your team has {2}. Choose who keeps access. |
| Logins note | under it, muted | The account owner always keeps access. People you don’t keep lose access from {Dec 27}; nothing they made is removed. |
| Logins line, with invites | panel | Your new plan includes {1} login. Your team has {3}, counting pending invites. Choose who keeps access. |
| Invite row | Logins picker, right | Invite pending |
| Extra invites (only when some are left out) | appended to the Logins note | Your extra pending invite is cancelled on {Dec 27}. You can send it again later. · {n}: {3} extra pending invites are cancelled on {Dec 27}. You can send them again later. |
| Owner lock tip | dark tip on the owner's box | The account owner always keeps access. |
| Counter | panel (bottom bar on phones) | {8} of {10} selected · over: {12} of {10} selected · {2} over (red) |
| Shortcut | prompts toolbar | Select top {10} by visibility |
| Reset | beside the counter, once changed | Reset to our picks |
| Prompts table | columns | Prompt · Topic · Tracked since · Visibility ("{60}%"); search "Search prompts"; topic menu "All topics"; empty "No prompts match these filters" |
| Engine card | meta | Named you in {54} prompts · no result: No result in the latest sync |
| Competitor row | right | Mentioned in {100} answers |
| Continue waits | bar (desktop text) and the button's tip | Choose {10} or fewer {prompts} to continue. |
| Buttons | bar | Back · Continue (from Plans) · Schedule change (from Billing's Change plan) · Save choices (change) · Save (swap) · Turn back on (restore); busy "Saving…" |
| Title, swap | H1 | Choose what’s active |
| Intro, swap | | {Starter} includes less than you track. Paused items stay listed and keep their history; swap them in any time. |
| Lines, swap | panel | Your plan includes {10} prompts. You have {152}. Choose the {10} to keep tracking. (same pattern for each kind, "Your plan" for "Your new plan") |
| Title, restore | H1 | Turn paused items back on |
| Intro, restore | | You’re on {Visibility} now. Paused items you turn back on are tracked from the next sync. |
| Lines, restore | panel | Your plan has room for {90} more {prompts}. Choose up to {90} to turn back on. |
| Nothing to choose | whole step | Nothing to choose · Everything you use fits your plan. · Back |

### Plan change

| State | Where | Exact text |
|---|---|---|
| Checkout, after the step | under "Schedule change" | You’ve chosen what to keep. Change |
| Calm screen (downgrade booked) | under the usage row | What you didn’t keep is paused from {Dec 27}, not deleted. You can change what you keep until then. (the usage row shows what was kept, never amber; replaces "You’ll keep … but can’t add more. Remove …") |
| Calm screen, engines | under the engine marks | {ChatGPT and Google AI Overview} kept · {Google AI Mode, Gemini, Claude} paused from {Dec 27} |
| Billing, Change plan modal, over | note | {Visibility} includes fewer {prompts and engines} than you use now. Next, choose what to keep. The rest is paused from {Dec 27}, not deleted. (replaces the `Q7 · conflict 5` note) |
| Billing, Change plan modal, over | button | Choose what to keep (in place of "Schedule change") |

### The scheduled period (until the renewal)

| State | Where | Exact text |
|---|---|---|
| Billing banner (Downgrade scheduled) | action link before "Keep my plan" | Change what you keep, until {Dec 27} |
| Prompt Hub | under the subtitle | You’re switching to {Starter}. Change what you keep, until {Dec 27} |

### After it takes effect

| State | Where | Exact text |
|---|---|---|
| Paused tag | Prompt Hub (Status), Tracking, Brand Setup, Team rows | Paused: not in your plan |
| Row action, room left | same rows | Turn on → toast "{Name} turned on" (Prompt Hub: "Prompt turned on") |
| Row action, at the limit | same rows | Swap (opens Choose what’s active on that tab; screen readers: "Swap {name} in: your plan's {10} {prompts} are all active") |
| Entry line | Prompt Hub subtitle · Tracking subtitle · Brand Setup competitors footer · Team subtitle | Some {prompts} are paused: not in your plan. Choose what’s active |
| Note | Overview, Sentiment, Benchmarking subtitles (engines count) | Based on {10} active prompts and {2} engines (only prompts paused: "Based on {10} active prompts"; only engines: "Based on {4} active engines") |
| Note | Content subtitle (prompts only) | Based on {10} active prompts |
| Note's tip | dark tip | Paused, not in your plan: {142 prompts} · {Google AI Mode, Gemini, Claude}. They aren’t counted here. |

### Upgrading later

| State | Where | Exact text |
|---|---|---|
| Plans message after the upgrade | `msg=upgraded` | You’re on {Visibility} now. It renews {Dec 27}. Turn paused items back on |
| Entry line | Prompt Hub, Tracking, Brand Setup, Team | {Visibility} has room for paused {prompts}. Turn paused items back on |

## What the app needs (data and API)

- **Per prompt:** `since` (when tracking started) and `visibility` (0–100, latest sync). The mock uses `addedAt` and
  works visibility out from the prompt's engines; the app should send its own.
- **Per engine:** the engines that are on, and per engine the prompts that named the brand in the latest sync.
- **Per competitor:** answers that named it in the latest sync, per brand (the limit is per brand).
- **Per login:** active members with `owner` and `lastActiveAt`.
- **Save the choice** for a booked downgrade (per plan), readable and editable until the renewal; with no saved choice
  the server applies the pre-selection at the renewal (same rules as `keep.js`).
- **At the renewal:** set paused items (not deleted): paused prompts aren't scanned, paused engines don't run, paused
  competitors aren't tracked, paused logins can't sign in. History stays.
- **After:** turn on / pause / swap endpoints that refuse going over the limit; a bulk "set active" for the swap step.
- **Data pages:** every count, score and chart computed from active prompts and active engines only (the mock's
  dashboard numbers stay the sample's; only the note is shown).
- **Upgrade:** keep paused items paused; the client turns them back on (the restore step).
