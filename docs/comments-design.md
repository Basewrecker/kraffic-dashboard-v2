# Comments: design (branch `design/comments`, for the owner's review)

Google Docs-style comments on Reports (report views, scheduled report views) and Benchmarking. Mock only: nothing is
saved past a reload and no email goes out. Nothing here goes to the app until the owner approves the screenshots
(`/Volumes/Files/kraffic-design/comments/`). The Technical GEO Audit page (being renamed "GEO Tech Audit") is being
redesigned on another branch; it will take the same layer once that lands (see "Adding comments to a page").

## What it does

- **Start a comment.** Select any text in the report, or point at a commented-on-able table cell or chart point: a small
  "Comment" button appears (the popover surface: `--color-raised`, the hairline, a soft shadow). ⌘/Ctrl + Alt + M does the
  same for a selection; Tab from a selection moves to the button. Clicking it opens a draft card in the right margin,
  lined up with the selection, and the selection keeps a stronger highlight.
- **The box.** "Comment or add others with @". Typing `@` lists the workspace's team (Team page members): ↑ ↓ move,
  Enter or Tab picks, Esc closes the list; ⌘/Ctrl + Enter posts; Esc cancels. A picked person becomes a mention
  (stored as `@[Name](userId)`), shown as a soft ink tint. Posting with a mention says who gets a notification and an
  email (a pending invite: the email only).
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
  scrolls to it and activates it). Empty states for each filter. Footer: "An @mention notifies that person here and by
  email."
- **Versions.** A thread belongs to the report version (run) it was written on. When the report is re-run, the latest
  version starts with no threads and a note: "This report was re-run on Nov 2. 4 open comments stay on the Oct 26
  version. Open that version →". On the old version: "This report was re-run on Nov 2. These comments are on the Oct 26
  version. Open the Nov 2 version →". Benchmarking uses the sync as its version.
- **The bell.** A mention of you by someone else is a notification (the author's initials as its tile, "Harsh Mehta
  mentioned you on Weekly summary: “…”", Reply). New settings switch: "Someone mentions you in a comment".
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
6. Comments on an older version can still be replied to and resolved; new comments can be added there too. — default, confirm
7. Benchmarking's "version" is the sync. — default, confirm
8. Resolved threads are only in the panel (Resolved), never on the page. — default, confirm
9. The mention email isn't designed; the toast and the panel footer say one is sent. — default, confirm
10. Touch: there is no gesture to start a comment on a cell or chart point (text selection works); tapping one that has
    a thread opens it. — default, confirm
11. No notification for a reply to your thread (only mentions). — default, confirm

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
