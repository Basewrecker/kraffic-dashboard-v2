// Comments: the card and its pieces. One ThreadCard for the margin (collapsed until it's active) and the panel (open).
// Your own comment: a ⋯ menu with Edit / Delete (Delete asks first, the app's ConfirmPopover). Someone else's: no menu;
// you can still reply and resolve. Same surface as the app's popovers (--color-raised, the hairline, a soft lift).
import { useState } from 'react'
import { Check, MessageSquare, MoreHorizontal, RotateCcw } from 'lucide-react'
import ActionMenu from '../audit/ActionMenu'
import ConfirmPopover from '../prompts/ConfirmPopover'
import { initialsOf, parseMentions, plainBody, when } from './logic'
import { FAILED, nowIso, useComments } from './CommentsProvider'
import Composer from './Composer'

export function Avatar({ person, size = 24 }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] font-semibold text-stone-700"
      style={{ width: size, height: size, fontSize: size <= 20 ? 9 : 10.5 }}>{initialsOf(person?.name)}</span>
  )
}
// a stored body: mentions as a soft tint (ink, never a colour)
export function Body({ body, className = '' }) {
  return (
    <p className={`whitespace-pre-wrap break-words text-[14px] leading-5 text-stone-800 [overflow-wrap:anywhere] ${className}`}>
      {parseMentions(body).map((p, i) => (p.mention
        ? <span key={i} className="rounded bg-tint px-1 py-px font-medium text-stone-900">@{p.mention.name}</span>
        : <span key={i}>{p.text}</span>))}
    </p>
  )
}
const iconBtn = 'grid h-7 w-7 shrink-0 place-items-center rounded-md text-stone-500 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus'
// what a cell / chart point thread is on (text threads have their highlight instead), and every thread in the panel
export function Quote({ anchor, onClick, missing }) {
  const label = anchor.kind === 'text' ? `“${anchor.quote}”` : anchor.quote
  const cls = 'flex min-w-0 max-w-full items-start gap-1.5 border-l-2 border-[var(--color-line-strong)] pl-2 text-left text-[12.5px] leading-[18px] text-stone-600'
  const inner = <><span className="line-clamp-2 min-w-0">{label}</span>{missing && <span className="shrink-0 text-stone-500">· not on the page now</span>}</>
  return onClick
    ? <button type="button" onClick={onClick} className={`${cls} rounded-r outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus`} title="Show on the page">{inner}</button>
    : <div className={cls}>{inner}</div>
}

function CommentRow({ c, thread, isFirst, expanded, showResolve }) {
  // read only (cm.canWrite false): no Resolve / Reopen and no Edit / Delete menu; the thread is still read
  const cm = useComments()
  const [menuEl, setMenuEl] = useState(null)
  const author = cm.byId[c.authorId]
  const own = c.authorId === cm.me
  const editingThis = cm.editing === c.id
  const del = () => cm.setConfirm(c.id)
  return (
    <div className="flex gap-2.5">
      <Avatar person={author} size={28} />
      <div className="min-w-0 flex-1">
        <div className="flex min-h-7 items-start gap-1.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] leading-[18px] font-semibold text-stone-900">{author?.name ?? 'Someone'}</span>
            <span className="block text-[12px] leading-4 text-stone-500 tabular-nums">{when(c.createdAt, nowIso())}{c.editedAt && ' · edited'}</span>
          </span>
          <span className="-mr-1 flex shrink-0 items-center gap-0.5">
            {cm.canWrite && isFirst && showResolve && (thread.status === 'resolved'
              ? <button type="button" onClick={(e) => { e.stopPropagation(); cm.reopen(thread.id) }} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-stone-600 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus" title="Reopen this thread"><RotateCcw size={13} aria-hidden />Reopen</button>
              : <button type="button" onClick={(e) => { e.stopPropagation(); cm.resolve(thread.id) }} className={iconBtn} aria-label="Resolve" title="Resolve"><Check size={15} aria-hidden /></button>)}
            {cm.canWrite && own && (expanded || isFirst) && (
              <span ref={setMenuEl} onClick={(e) => e.stopPropagation()}>
                <ActionMenu label={isFirst ? 'Comment actions' : 'Reply actions'} className={iconBtn}
                  items={[{ label: 'Edit', onClick: () => { cm.setActive(thread.id); cm.setEditing(c.id) } }, { label: 'Delete', danger: true, onClick: del }]}>
                  <MoreHorizontal size={15} aria-hidden />
                </ActionMenu>
              </span>
            )}
          </span>
        </div>
        {editingThis
          ? <div className="mt-1.5"><Composer initial={plainBody(c.body)} initialPicked={parseMentions(c.body).filter((p) => p.mention).map((p) => cm.byId[p.mention.id]).filter(Boolean)} submitLabel="Save" label="Edit comment" autoFocus onSubmit={(t, picked) => cm.edit(c.id, t, picked)} onCancel={() => cm.setEditing(null)} /></div>
          : <Body body={c.body} className={`mt-0.5 ${expanded ? '' : 'line-clamp-3'}`} />}
      </div>
      {cm.confirm === c.id && menuEl && (
        <ConfirmPopover anchor={menuEl.querySelector('button')}
          title={isFirst ? 'Delete this comment?' : 'Delete this reply?'}
          body={isFirst && thread.comments.length > 1 ? `Its ${thread.comments.length - 1 === 1 ? 'reply goes' : `${thread.comments.length - 1} replies go`} too. Everyone stops seeing it.` : 'Everyone stops seeing it.'}
          onConfirm={() => cm.remove(c.id)} onCancel={() => cm.setConfirm(null)} />
      )}
    </div>
  )
}

// mode 'margin': collapsed (first comment, 3 lines, "n replies") until active; 'panel': always open
// noShow: a thread on another version (the panel): its place isn't on this page, so the quote isn't a button
export function ThreadCard({ thread, active, mode = 'margin', missing = false, onShow, noShow = false }) {
  const cm = useComments()
  const open = mode === 'panel' || active
  const replies = thread.comments.length - 1
  const resolver = thread.resolvedBy && cm.byId[thread.resolvedBy]
  const showQuote = mode === 'panel' || thread.anchor.kind !== 'text'
  const failed = cm.failed[thread.id]
  return (
    <div className="flex flex-col gap-3">
      {showQuote && <Quote anchor={thread.anchor} missing={missing && !noShow} onClick={mode === 'panel' && !noShow && !missing && thread.status !== 'resolved' ? () => (onShow ? onShow() : cm.showOnPage(thread.id)) : undefined} />}
      {thread.status === 'resolved' && resolver && <p className="-mt-1 text-[12px] leading-4 text-stone-500">Resolved by {resolver.id === cm.me ? 'you' : resolver.name} · {when(thread.resolvedAt, nowIso())}</p>}
      {thread.comments.map((c, i) => (open || i === 0) && <CommentRow key={c.id} c={c} thread={thread} isFirst={i === 0} expanded={open} showResolve={open || mode === 'margin'} />)}
      {!open && replies > 0 && <p className="-mt-1 pl-[38px] text-[12px] leading-4 font-medium text-stone-500">{replies === 1 ? '1 reply' : `${replies} replies`}</p>}
      {failed && (
        <p role="alert" data-cm-save-error className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-[38px] text-[12px] leading-4 font-medium text-negative" onClick={(e) => e.stopPropagation()}>
          {FAILED[failed.what]}
          <button type="button" onClick={() => cm.retry(thread.id)} className="rounded px-1 font-semibold text-stone-900 underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-2 focus-visible:ring-focus">Retry</button>
        </p>
      )}
      {cm.canWrite && open && thread.status !== 'resolved' && !cm.editing && (
        <div className="pl-[38px]" onClick={(e) => e.stopPropagation()}>
          <Composer quiet placeholder="Reply or add others with @" submitLabel="Reply" label={`Reply to ${cm.byId[thread.comments[0].authorId]?.name ?? 'this comment'}`} onSubmit={(t, p) => cm.reply(thread.id, t, p)} onCancel={() => {}} />
        </div>
      )}
    </div>
  )
}

// a new comment, from a selection: who you are, what it's on, the box
export function DraftCard({ mode = 'margin' }) {
  const cm = useComments()
  const me = cm.byId[cm.me]
  if (!cm.draft) return null
  return (
    <div className="flex flex-col gap-2.5">
      {(mode === 'panel' || cm.draft.anchor.kind !== 'text') && <Quote anchor={cm.draft.anchor} />}
      <div className="flex items-center gap-2.5"><Avatar person={me} size={28} /><span className="text-[13px] leading-[18px] font-semibold text-stone-900">{me?.name}</span></div>
      <Composer key={JSON.stringify(cm.draft.anchor)} initial={cm.draft.text ?? ''} initialError={!!cm.draft.error} autoFocus onSubmit={cm.post} onCancel={cm.cancelDraft} />
    </div>
  )
}

export const CommentIcon = MessageSquare
