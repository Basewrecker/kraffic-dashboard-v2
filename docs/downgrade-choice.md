# Choose what to keep: every state and its words

Owner's spec, 2026-12-02. On a downgrade that lowers a limit below what the account uses, the client chooses what
stays active. What isn't kept is paused at the renewal: listed, greyed, tagged, never deleted. The mock is the source of
truth; the app copies these strings exactly. `{…}` is a value from the data.

Code: rules `src/plan/keep.js` (tested in `keep.test.js`) · account items `src/data/keep.js` · state
`src/plan/keepState.js` · the step `src/pages/plans/keep/KeepStep.jsx` (`/plans/keep`) · page parts `src/plan/Paused.jsx`.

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

- The step shows a tab only for a limit that is over: count > the new plan's limit. Order: Prompts · Engines ·
  Competitors · Logins. None over: no step.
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
