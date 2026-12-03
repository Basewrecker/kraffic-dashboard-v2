# Comments: design (branch `design/comments`, for the owner's review)

Google Docs-style comments on Reports (report views, scheduled report views) and Benchmarking. Mock only: nothing is
saved past a reload and no email goes out. Nothing here goes to the app until the owner approves the screenshots
(`/Volumes/Files/kraffic-design/comments/`). The Technical GEO Audit page (being renamed "GEO Tech Audit") is being
redesigned on another branch; it will take the same layer once that lands (see "Adding comments to a page").

## The comment popover (owner, 2026-12-03) — replaces the margin column
Owner: "restyle the comment box to match this pattern (the inline comment popover in Claude's own app)". Where the
sections below still say "margin card" or "margin column", read "the popover": there is no 272px margin any more.

- **Select text** → the selection is a soft blue and a 360px popover opens right under it (above when there is no room
  under), left edge on the last line's start. It does not take the keyboard, so the selection can still be copied; Tab
  or a click moves into it. A click on a cell or chart point with no thread opens the same popover on it.
- **A new comment**: the selected text quoted (muted, thin left bar, 2 lines then "…"), ✕ top right, then one box,
  placeholder **"Add a comment"**, growing to 8 lines, with @ (mention) and the send arrow at its right.
  **Enter** sends, **Shift + Enter** is a new line, **Esc** closes. On a touch keyboard Enter is a new line.
- **After sending** the same card is the thread: quote, **Resolve (✓) and Close (✕) icons top right**, each comment
  (24px avatar, name, time on one line, the words, ⋯ for Edit / Delete on your own), then a box with placeholder
  **"Reply"**. Resolved: the popover closes; the thread is in the panel under Resolved, with Reopen.
- **Opening a thread**: click its highlight, ring or marker. One popover at a time.
- **Closing**: Esc, ✕, or a click outside. A new comment with words typed stays open on a click outside (only Esc or ✕
  drop it); an untouched one goes when the selection goes.
- **Follows the anchor** on every scroll and resize; hidden while the anchor is outside the window. A thread opened
  from a link (`?thread=`, the bell) is scrolled into view first.
- **Failed save**: the words stay, the box has a red edge and "Couldn’t save. Your words are kept: send again."; the
  arrow sends again. A failed resolve / reply / edit: the existing line with Retry.
- **From 768px** (`WIDE` is now `(min-width: 768px)`). Narrower: the Comments sheet holds the box and the thread, as
  before, with the new box.
- **The toolbar** shows only when it has something besides Comment: Bold · Italic · Link on the draft, Ask AI where the
  page passes `ai`. With neither (Benchmarking in v1) there is no bar from 768px, only the popover. Below 768px the
  bar keeps Copy | Comment. ⌘/Ctrl + Alt + M puts the keyboard in the popover's box.
- **The Comments button always opens the panel**, on every page and width (the draft no longer swaps its right column;
  `side` prop and `?side=comments` are gone). So resolved threads can be seen and reopened on a wide draft, and the
  draft's checks column always stays.
- **`store.notifies === false`** (mock: `&notify=0`): the panel's footer line is left out and the toast is the verb
  alone ("Comment added").

Fixes after the app's browser pass (2026-12-03):
- The delete confirmation opens above the popover (`ConfirmPopover` takes `layer`, here `z-[80]`).
- The ⋯ menu in the popover floats over the page (`ActionMenu floating`: fixed, in a portal, opens upward when there is
  no room), so the scrolling rows can't cut it off.
- Esc closes only the top layer, in one press. The popover and the toolbar hear Esc first (capture) and mark it taken
  (`preventDefault`); `useDialogFocus` ignores an Esc that is already taken, so the draft workspace stays open. Tab
  stays inside the popover once focus is in it, and `useDialogFocus` leaves Tab alone while focus is in a layer marked
  `data-own-focus` (the popover, the drawer), a confirm or a menu.
- The popover is not drawn while the Comments panel is open.
- The panel's empty line from 768px: "Select any text, or click a table cell or a chart point, to add one." (narrower:
  "…then Comment.", where the bar still has the button).

From the app (2026-12-03), now in the mock so the next copy carries them:
- **A report written from an older sync**: `store.stale = { from: 'Oct 27', latest: 'Oct 28' }` shows a note above the
  page (`logic.js` `staleSyncNote`, tested): "This report was written from the Oct 27 sync. New comments start on a
  report from the newest sync (Oct 28): make a new report to add one. You can still reply to the comments here and
  resolve them." The store sets `canStart` false with it. Mock: `&stale=1`.
- **The server's reason**: a save that rejects with `reason` (one plain sentence) also shows that sentence in a toast
  (6s); the box / card keeps its "Couldn’t save" line and retry. `store.error` (the threads couldn't be read) shows its
  `reason` in a toast, or "Couldn’t load the comments." without one. `logic.js` `failReason`, tested. Mock:
  `&fail=reason`, `&read=reason`, `&read=fail`.

Colour (to confirm): the blue is `--send`, the one blue already in the system, as a tint: `--cm-sel` (18% light / 36%
dark) for the live selection, a pointed-at cell and the comment being written; `--cm-sel-strong` for the open thread's
text; `--cm-sel-ring` for the ring on an open cell or point. Saved highlights at rest stay the ink tint (`--cm-hl`).
This is a new exception to "no colour except green for connected and red for drops" and to comments decision 1 ("ink
tints, no yellow"). These no longer use `--ai` / `--ai-soft`, so they don't depend on Ask AI being there.

Files: `CommentPopover.jsx` (new), `logic.js` `placePopover` (replaces `layoutCards`; tested), `Composer.jsx`,
`parts.jsx` (`ThreadCard` / `DraftCard` mode `pop` | `panel`), `CommentsSurface.jsx` (no margin), `SelectionToolbar.jsx`,
`CommentsProvider.jsx` (`startDraft(anchor, { focus, live })`, `notifies`, `dirty`), `index.css` (`--cm-sel*`,
`.cm-popover`; `.cm-card*` removed). Screenshots: `/Volumes/Files/kraffic-design/comments/popover/`
(`_sync-tools/comments-pop-shots.mjs`, which also prints eight CHECK lines for the keyboard and the scroll).

Not decided by the owner: whether the panel stays as the only place for resolved and older-version threads (built so);
popover under the selection rather than to its right; 768px as the floor; the @ button in the box.

## What it does

- **Start a comment.** Select any text in the report, or point at (or click) a commentable table cell or chart point:
  the selection toolbar appears (see "Selection toolbar" below: Copy | Comment | Ask AI on read-only pages). ⌘/Ctrl +
  Alt + M comments on a selection; Tab from a selection moves into the toolbar. Comment opens a draft card in the right
  margin, lined up with the selection, and the selection keeps a stronger highlight.
- **The box.** "Comment or add others with @". Typing `@` lists the workspace's team (Team page members): ↑ ↓ move,
  Enter or Tab picks, Esc closes the list; ⌘/Ctrl + Enter posts; Esc cancels. A picked person becomes a mention
  (stored as `@[Name](userId)`), shown as a soft ink tint. Posting says who hears about it, and only what the page
  really does (see "v1 for the app" below): v1 "Harsh Mehta gets a notification."; once mentions also email, "…gets a
  notification and an email" (a pending invite: the email only).
- **Threads.** Replies; your own comments have a ⋯ menu with Edit and Delete (Delete asks first, the app's
  `ConfirmPopover`; deleting the first comment deletes the thread and its replies). Someone else's comment has no menu:
  you can reply and resolve. Resolve (✓) takes the thread out of the margin and the highlight off the page (with Undo);
  it lives under Resolved in the panel, where Reopen brings it back.
- **The margin (≥1280px wide).** A 272px column on the right appears once the page has an open thread or a draft. Each
  card sits at its anchor's top; when cards would overlap they are pushed down (cards above the active card are pushed
  up instead, like Docs). The active card moves 12px left and gets a stronger edge and lift. Inactive cards show the
  first comment (3 lines) and "n replies". Clicking a highlight, ring or marker activates its card; clicking a card
  activates it; clicking elsewhere in the content deactivates.
- **Highlights.** Text: a soft ink tint (`--cm-hl`), stronger with an underline when active (`--cm-hl-active`), drawn
  with the CSS Custom Highlight API so the page's markup never changes. Cells and chart points: a ring (`--cm-ring`) and
  a small marker (a speech-bubble dot; ink when active). Resolved threads: nothing on the page.
- **Below 1280px and on phones.** No margin. Highlights, rings and markers stay; a tap opens the thread in the panel
  (on phones the bottom sheet), with "All comments" to go back. A new comment's box opens at the top of the panel.
- **Header count.** "Comments n" (open threads on the version shown) next to the page's header controls; it opens the
  panel.
- **The panel.** The site's right drawer (`DrawerShell`; a bottom sheet on phones). Title, the document and version,
  Open / Resolved / Mine (`Segmented`, with counts). Threads in page order, each with its quote ("Show on the page"
  scrolls to it and activates it). Empty states for each filter. Footer: "An @mention notifies that person. A reply notifies
  whoever started the thread." (with "here and by email" once mentions also email).
- **Versions.** A thread belongs to the report version (run) it was written on. When the report is re-run, the latest
  version starts with no threads and a note: "This report was re-run on Nov 2. 4 open comments stay on the Oct 26
  version. Open that version →". On the old version: "This report was re-run on Nov 2. These comments are on the Oct 26
  version. Open the Nov 2 version →". Benchmarking uses the sync as its version.
- **The bell.** A mention of you by someone else is a notification (the author's initials as its tile, "Harsh Mehta
  mentioned you on Weekly summary: “…”", Reply). A reply to a thread you started is one too ("Harsh Mehta replied to
  your comment on Weekly summary: “…”", Reply). One settings switch for both: "Comments: mentions and replies".
- **Motion.** Cards ease to their place (200ms, `--fc-ease-out`); the Comment button and the mention list fade up
  (140ms). All off under reduced motion.

## Every state (dev server, e.g. http://localhost:5174)

Index: `/comments-states` (mock only). `?comments=` picks the threads the page opens with (default `many`); `&thread=<id>`
the active thread; `&panel=1` (`&filter=open|resolved|mine`) the panel; `&version=<id>` an older version.

| State | URL |
|---|---|
| Empty | `/reports/r-ds-week?comments=empty` |
| Empty, the panel | `/reports/r-ds-week?comments=empty&panel=1` |
| One thread | `/reports/r-ds-week?comments=one` |
| Many (text, chart point, table cell) | `/reports/r-ds-week?comments=many` |
| Composer just opened from a selection | `/reports/r-ds-week?comments=compose` |
| Mention picker open | `/reports/r-ds-week?comments=mention` |
| Someone else's comment, active | `/reports/r-ds-week?comments=other` |
| A chart point's thread, active | `/reports/r-ds-week?comments=many&thread=w2` |
| Editing your comment | `/reports/r-ds-week?comments=edit` |
| Deleting your comment (confirm) | `/reports/r-ds-week?comments=delete` |
| Resolved (gone from the margin) | `/reports/r-ds-week?comments=resolved` |
| Panel: Open / Resolved / Mine | `/reports/r-ds-week?comments=many&panel=1` · `?comments=resolved&panel=1&filter=resolved` · `?comments=many&panel=1&filter=mine` |
| Re-run: latest version | `/reports/r-ds-week?comments=rerun` |
| Re-run: the old version | `/reports/r-ds-week?comments=rerun&version=2026-10-26` |
| One-off report (CEO summary): many / cell active / compose | `/reports/r-foa-ceo?comments=many` · `&thread=e2` · `?comments=compose` |
| Benchmarking: many / cell active / point active / compose on a cell / panel | `/benchmarking?comments=many` · `&thread=b1` · `&thread=b2` · `?comments=compose` · `?comments=many&panel=1` |
| A mention in the bell | `/benchmarking?comments=many&inbox=all` |

`r-ds-week` is the scheduled Weekly summary (its weekly runs are the versions); `r-foa-ceo` is a one-off report.

## Files

| File | What |
|---|---|
| `src/components/comments/CommentsProvider.jsx` | The provider: threads, the URL states, actions (post, reply, edit, delete, resolve, reopen, open a version), the toast |
| `src/components/comments/CommentsSurface.jsx` | Wraps the page content: margin cards and their layout, highlights, rings and markers, the Comment button, the version note |
| `src/components/comments/CommentsPanel.jsx` | `CommentsButton` (header count) and `CommentsPanel` (DrawerShell) |
| `src/components/comments/parts.jsx` | `ThreadCard`, `DraftCard`, `Avatar`, `Body` (mentions), `Quote` |
| `src/components/comments/Composer.jsx` | The box with the @mention list |
| `src/components/comments/anchors.js` | `anchorProps()`, anchor ↔ DOM (find the quote again, read a selection) |
| `src/components/comments/logic.js` (+ `.test.js`) | Pure rules: card layout, mentions, filters, versions, quote matching, dates |
| `src/data/comments.js` | Mock threads, versions, scenarios, the bell's mentions, the states index list |
| `src/pages/comments/CommentsStates.jsx` | `/comments-states` (mock only) |
| `src/index.css` | `--cm-*` tokens (light, `html[data-theme="dark"]`, prefers-color-scheme), `::highlight(cm)`, card / ring / marker styles |
| Touched | `Report5.jsx` (anchors, `headerExtra`), `ReportPage.jsx` (the layer on the latest version), `VisibilityHistory.jsx` (optional `commentKey`: chart points), `BenchmarkingPage.jsx` (anchors, header button), `notifications/*` (mention items), `App.jsx` (route) |

## Adding comments to a page (e.g. the GEO Tech Audit redesign)

```jsx
<CommentsProvider docId="audit" title="GEO Tech Audit">
  <Header extra={<CommentsButton />} />
  <CommentsSurface contentClassName="flex flex-col gap-4">{cards}</CommentsSurface>
  <CommentsPanel />
</CommentsProvider>
```
Mark what can be commented on: `anchorProps('text', 'audit.summary')` on a text block (any selection inside it anchors
to it; the surface itself is a fallback text anchor), `anchorProps('cell', 'audit.heat./products.technical', '/products · Technical · 35')`
on a table cell, `anchorProps('chart-point', 'audit.history.2026-10-12', 'AI readiness · Oct 12 · 53')` on a point.
Keys must be stable across renders and versions (ids and ISO dates, not indexes). Add the page's versions and threads
to the data source.

## Data shape (what the app's adapter would return)

```js
thread  = { id, docId, version, anchor, status: 'open' | 'resolved', resolvedBy?, resolvedAt?, comments: [comment] }
anchor  = { kind: 'text' | 'cell' | 'chart-point', key, quote, occurrence? }   // quote: the selected text, or the cell / point's label
comment = { id, authorId, body, createdAt, editedAt? }                          // body: plain text, "@[Name](userId)" per mention
person  = { id, name, email, status: 'active' | 'pending' }                     // the workspace's team
version = { id, label }                                                         // a report run / a sync, newest first
```

## What an app port needs from the API

- **Threads:** list by document + version; create (anchor + first comment); reply; edit and delete your own comment
  (server checks the author); resolve / reopen (who and when). Deleting a first comment deletes the thread.
- **Versions:** the report's runs (id, date), so threads attach to the run on screen and a re-run starts clean; for
  Benchmarking, the sync id. "Open that version" needs a way to open an older run's report (today only the latest run's
  full report is kept: All reports' earlier runs show a summary). **Gap to confirm.**
- **Mentions:** the team list (the Team page's members, pending invites included); the server parses `@[Name](id)`
  tokens, checks each id is in the workspace, and creates a mention event.
- **Notifications:** a `mention` item per mention in the notification feed (per user, with read state), linking to
  `<page>?thread=<id>`; a settings switch for it. Possibly replies to your thread too (not designed; see decisions).
- **Email:** one email per mention (author, document, quote, the comment, a link to the thread); pending invites get
  the email only. The email itself is not designed yet.
- **Permissions:** who can comment (any workspace member?) and whether client viewers of a shared report can.

## Decisions for the owner to confirm (all "default — confirm")

1. Highlights, rings and markers are ink tints, not Docs' yellow (no yellow in the design system). — default, confirm
2. The margin is 272px and appears only when there's an open thread or a draft, so the content narrows when the first
   comment arrives (and widens when the last is resolved). — default, confirm
3. The margin starts at a 1280px wide window; below it, the panel / sheet holds the threads. — default, confirm
4. The @ list is the Team page's members only (today Harsh Mehta and Jordan Lee, plus you); pending invites can be
   mentioned and get the email only. — default, confirm
5. "Mine" = threads you started, replied to or were mentioned in. — default, confirm
6. Comments on an older version can still be replied to and resolved, from the panel; no new ones there. — decided (owner, 2026-12-03)
7. Benchmarking's "version" is the sync. — default, confirm
8. Resolved threads are only in the panel (Resolved), never on the page. — default, confirm
9. The mention email isn't designed; the toast and the panel footer say one is sent. — default, confirm
10. Touch: there is no gesture to start a comment on a cell or chart point (text selection works); tapping one that has
    a thread opens it. — default, confirm
11. A reply notifies the person who started the thread (the bell only). — decided (owner, 2026-12-03)

## v1 for the app (owner, 2026-12-03)

The first port is small: comments on Benchmarking and the content draft (reports later), the toolbar with Copy and
Comment only, behind an allowlist. The app copies these files 1:1, so every switch it needs is in the mock:

- **One data hook.** `src/data/commentsStore.js` (`useCommentsStore(docId)`) returns the threads, versions, people, the
  signed-in user, `canWrite`, `ai`, `email`, `openVersion` and the saves (`createThread`, `addReply`, `editComment`,
  `deleteComment`, `setStatus`, each a promise). The app replaces that one file; `components/comments` has no data in it.
- **No Ask AI unless the page offers it.** A page that passes no `ai` adapter (or a store with `ai: false`) gets
  Copy | Comment: no second separator, no Ask AI button, no `?ask=` state. `?ai=0` shows it in the mock.
- **Read only.** `<CommentsProvider canWrite={false}>` (or the store's `canWrite: false`; `?write=0`): threads are read;
  no reply box, no Resolve / Reopen, no Edit / Delete, no Comment button, no ⌘/Ctrl + Alt + M. The toolbar is Copy
  (plus Ask AI when the page has it). The panel's empty text is "Comments on this page show here." and its footer
  "View only: you can read these comments, not add or change them."
- **Reply and resolve only.** `canStart={false}` on the provider (or the store's `canStart: false`; `?start=0`): reply,
  Resolve and Reopen stay; the Comment button, ⌘/Ctrl + Alt + M and the new-comment box are gone. An older version on
  screen is always like this (decision 6; the app's server answers 409 to a new thread there).
- **Times are the viewer's.** `when(iso, now, zone)`: no zone means the viewer's local time (the app). The mock's store
  sets `commentsZone = 'UTC'` so its fixed clock reads the same on every machine.
- **Older versions, in the panel.** Under the page's own threads the panel lists the threads on other versions, by
  version ("On the Oct 26 version · Written before the page was updated on Nov 2. You can reply and resolve here."; a
  version later than the one on screen: "Written on a later version of this page."; one the page doesn't know: "On
  another version · Written on another version of this page."):
  reply and resolve work, the quote isn't a link, and there's no new comment there. The Open / Resolved / Mine counts
  cover everything the panel lists; the header button counts this version's open threads. When the page has no way to
  open another version (`openVersion: null`, `?openv=0`), "Open that version" is gone and the page's note says
  "See them in Comments", which opens the panel.
- **A save that fails.** A typed comment, reply or edit keeps its text: "Couldn’t save." beside the buttons and the
  button reads Retry (Saving… while it runs). Resolve, Reopen and Delete: "Couldn’t resolve this. Retry" on the card.
  States: `?comments=failpost`, `?comments=failresolve`; `&fail=1` makes every save fail.
- **Notifications that are true.** v1: only active members are in the @ list, a mention is a bell notification, and a
  reply notifies whoever started the thread (bell only). `email` (a provider prop or the store's; `?email=1`) turns on
  the email wording and lets pending invites be mentioned (email only). The rules are `mentionable`, `notifyLine` and
  `notifyNote` in `logic.js`, with tests.

Defaults in this round, to confirm: the panel's counts include older-version threads while the header button doesn't;
the older-version section's wording; "See them in Comments" on the page note; the failed-save wording.

## Known limits of the mock

- An older version shows the same report content as the latest (the mock has one set of numbers per report).
- A thread whose anchor isn't on the page (a filtered-out brand, a collapsed list) stays in the panel, marked "not on
  the page now", and isn't in the margin.
- Comment times use the mock's clock (Nov 3, 6:00 PM, the notification feed's "now").

## Screenshots

`/Volumes/Files/kraffic-design/comments/` (71 + `contact-sheet.png`), made by
`~/Documents/kraffic-worktrees/_sync-tools/comments-shots.mjs` (dev server on 5174; `node comments-shots.mjs sheet`).
Names: `<page>-<state>-<width>-<theme>.png`. Report states at 1440 light and dark; the sheets, the panel states and
Benchmarking at 390 light and dark; the states index at 1440.

Beside the margin the report is 700–870px wide, so it takes its narrower layout there (`[data-cm-margin]` rules at the end
of `report5.css`): rows of three panels become two, What moved drops its Engines column, step-card tags go under the
title and their links wrap.

## Selection toolbar (owner, 2026-12-02)

One floating toolbar (`src/components/comments/SelectionToolbar.jsx`, after UI Stacks' "Floating toolbar", rebuilt with
our tokens) replaces the lone "Comment" button on every page that has the comments layer.

- **Where it shows:** select text (or point at / click a commentable cell or chart point) → just above the selection,
  centred on it, 8px off; under it when there's no room above. It follows the selection while the page (or a panel)
  scrolls, and hides while the selection is scrolled out of view. Esc or a click away closes it.
- **Read-only pages** (reports, Benchmarking, later the GEO Tech Audit): **Copy | Comment | Ask AI**. Ask AI → "Explain
  this", "Why did this change?". The answer opens in a card under the selection (Ask AI's sparkle, the answer, "From
  the … chart / table", **Comment on this**, Copy).
- **The content draft** (Opportunities → Content → the Draft step, editable): **Bold · Italic · Link | Comment | Ask AI**.
  Bold / Italic toggle on the selected words and Link opens a small URL field in the bar (http/https only); each edits the
  draft's Markdown and saves it as a hand edit (the same store as Edit draft; "Restore the generated draft" undoes all).
  ⌘/Ctrl + B / I do the same. Ask AI → Rewrite, Shorten, Make it clearer, Match brand guidelines: the suggestion shows
  inline (the old words struck through in place, the new words in a card under them with a word diff and a one-line
  note), **Accept** replaces the text (toast with Undo), **Discard** leaves it (toast with Undo to bring it back).
- **Comment** opens the margin card lined up with the selection, as before. On the draft, the right column switches from
  the draft checks to the comments (the footer's **Comments n** button switches back; it's pressed while comments show).
- **Look:** the menus' surface and size: a `rounded-lg` raised box, 4px padding, 32px buttons, hairline separators.
  **Ask AI is the one accent button** (`--ai`, the Reports send blue); the live selection is the soft accent
  (`--ai-soft`, light and dark), also kept on the text while a menu, the link field or a card has focus. Saved comment
  highlights stay ink grey.
- **Keyboard:** Tab from a selection moves into the bar; ← → (Home / End) move between buttons; Enter acts; Esc closes the
  Ask AI menu or the link field first, then the bar; ↑ ↓ in the Ask AI menu. ⌘/Ctrl + Alt + M comments.
- **Motion:** 140ms fade-up (`.cm-pop`); none under reduced motion.

**Mock AI.** `src/components/comments/ai.js` and `facts.js` are pure and tested (`ai.test.js`): the answers are built
only from what the page already has (a chart point's value and the sync before, the report's What moved topics as the
drivers, the Benchmarking crossings and failed scans; a table that keeps only the latest sync says so instead of
guessing). The draft's suggestions are rule-based (filler words, plain words, the brand's "never say" list: the brand's
saved guidelines, else the sample in `ai.js`). **In the app these come from the model**, with the same inputs (the
selection, the page's facts, the guidelines); the formatting stays as built here.

**States** (also on `/comments-states`):

| Placement | State | URL |
|---|---|---|
| Draft | Toolbar | `/opportunities/content/5?select=a%20ceramide%20moisturiser%20twice%20a%20day` |
| Draft | Ask AI menu | same `&ask=menu` |
| Draft | Suggestion (Shorten / Match brand guidelines) | `/opportunities/content/5?select=<the "Most people see…" sentence>&ask=shorten` (`&ask=brand`) |
| Draft | Link field | `…&ask=link` |
| Draft | Comment card open | `/opportunities/content/5?comments=compose` |
| Report | Toolbar on a chart point | `/reports/r-ds-week?select=point%3Areport.history.named.you.Oct%2026` |
| Report | Ask AI menu / Why did this change? | same `&ask=menu` / `&ask=why` |
| Report | Explain this on a table cell | `/reports/r-ds-week?select=cell%3Areport.panel.engines.engines.ChatGPT.Share&ask=explain` |
| Benchmarking | Toolbar on a cell / Ask AI menu | `/benchmarking?select=cell%3Abench.engine.cerave.gemini` (`&ask=menu`) |
| Benchmarking | Why did this change? (Over time) | `/benchmarking?select=point%3Abench.rank.ordinary.2026-09-21&ask=why` |

`?select=` takes a quote (text), `cell:<key>`, `point:<key>` or `text:<key>|<quote>`; `&ask=` takes `menu`, `link`,
`explain`, `why`, `rewrite`, `shorten`, `clearer`, `brand`.

**Dropping it onto a page** (the GEO Tech Audit, once its branch and this one are combined): it comes with the layer.
Pass the page's Ask AI adapter to the provider and mark the anchors:
```jsx
<CommentsProvider docId="geo-audit" title="GEO Tech Audit" ai={{ variant: 'read', fact: (anchor) => auditFact(audit, anchor) }}>
```
`auditFact` is a pure function like `reportFact` / `benchFact` (facts.js): anchor → `{ label, value, unit, at, prev,
prevLabel, what, drivers, note, none, source }`. An editable page passes `{ variant: 'edit', format, suggest, apply }`
(DraftStep.jsx). A page with its own right column passes `aside={…}` to `CommentsSurface` and `side="aside"` to the
provider.

Screenshots: `tb-*.png` in `/Volumes/Files/kraffic-design/comments/`, sheet `toolbar-contact-sheet.png`
(`node comments-shots.mjs tb sheet`).

### Decisions 12–16: approved by the owner (2026-12-02)

12. **Accent exception:** Ask AI uses the Reports send blue (`--ai` = `--send`), and the live selection its soft tint
    (`--ai-soft`: 16% light, 30% dark). A new use of colour outside the documented exceptions, approved for Ask AI and the live selection only. — **approved** (owner, 2026-12-02)
13. The soft accent is for the **live selection only**; saved comment highlights stay ink grey. — **approved** (owner, 2026-12-02)
14. On the content draft the comments **replace the draft checks column** while shown (a toggle), rather than a third
    column. — **approved** (owner, 2026-12-02)
15. Formatting writes Markdown and saves as a hand edit (like Edit draft); there's no separate "suggest edits" mode. — **approved** (owner, 2026-12-02)
16. Ask AI answers on the read-only pages are short (2–3 sentences) and only use the page's own numbers; with no earlier
    value they say so instead of guessing. — **approved** (owner, 2026-12-02)

- **The version on screen without `?version=`** (the app, 2026-12-03): `<CommentsProvider version={id}>`, or the store's
  `version` field, takes the place of the URL read (`onScreen` in `logic.js`), so the dated wording ("On the Dec 7
  version") works on a page whose address doesn't name the version.
