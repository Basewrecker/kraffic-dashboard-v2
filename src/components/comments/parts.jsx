// Comments: the card and its pieces. One ThreadCard for the popover beside the anchor (mode 'pop': the quote and the
// Resolve and Close icons on top, compact rows, a "Reply" box) and for the panel (mode 'panel').
// Your own comment: a ⋯ menu with Edit / Delete (Delete asks first, the app's ConfirmPopover). Someone else's: no menu;
// you can still reply and resolve. Same surface as the app's popovers (--color-raised, the hairline, a soft lift).
import { useState } from 'react'
import { Check, MessageSquare, MoreHorizontal, RotateCcw, X } from 'lucide-react'
import ActionMenu from '../audit/ActionMenu'
import ConfirmPopover from '../prompts/ConfirmPopover'
import { initialsOf, parseMentions, plainBody } from './logic'
import { FAILED, useComments, whenAt } from './CommentsProvider'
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
  const inner = <><span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{label}</span>{missing && <span className="shrink-0 text-stone-500">· not on the page now</span>}</>
  return onClick
    ? <button type="button" onClick={onClick} className={`${cls} rounded-r outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus`} title="Show on the page">{inner}</button>
    : <div className={cls}>{inner}</div>
}

function CommentRow({ c, thread, isFirst, expanded, showResolve, compact = false }) {
  // read only (cm.canWrite false): no Resolve / Reopen and no Edit / Delete menu; the thread is still read
  const cm = useComments()
  const [menuEl, setMenuEl] = useState(null)
  const author = cm.byId[c.authorId]
  const own = c.authorId === cm.me
  const editingThis = cm.editing === c.id
  const del = () => cm.setConfirm(c.id)
  return (
    <div className="flex gap-2.5">
      <Avatar person={author} size={compact ? 24 : 28} />
      <div className="min-w-0 flex-1">
        <div className={`flex items-start gap-1.5 ${compact ? 'min-h-6' : 'min-h-7'}`}>
          {/* the popover: the name and the time on one line */}
          {compact ? (
            <span className="flex min-w-0 flex-1 items-baseline gap-1.5 pt-[3px]">
              <span className="truncate text-[13px] leading-[18px] font-semibold text-stone-900">{author?.name ?? 'Someone'}</span>
              <span className="shrink-0 text-[12px] leading-4 text-stone-500 tabular-nums">{whenAt(c.createdAt)}{c.editedAt && ' · edited'}</span>
            </span>
          ) : (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] leading-[18px] font-semibold text-stone-900">{author?.name ?? 'Someone'}</span>
              <span className="block text-[12px] leading-4 text-stone-500 tabular-nums">{whenAt(c.createdAt)}{c.editedAt && ' · edited'}</span>
            </span>
          )}
          <span className="-mr-1 flex shrink-0 items-center gap-0.5">
            {cm.canWrite && isFirst && showResolve && (thread.status === 'resolved'
              ? <button type="button" onClick={(e) => { e.stopPropagation(); cm.reopen(thread.id) }} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-stone-600 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus" title="Reopen this thread"><RotateCcw size={13} aria-hidden />Reopen</button>
              : <button type="button" onClick={(e) => { e.stopPropagation(); cm.resolve(thread.id) }} className={iconBtn} aria-label="Resolve" title="Resolve"><Check size={15} aria-hidden /></button>)}
            {cm.canWrite && own && (expanded || isFirst) && (
              <span ref={setMenuEl} onClick={(e) => e.stopPropagation()}>
                <ActionMenu floating={compact} label={isFirst ? 'Comment actions' : 'Reply actions'} className={compact ? `${iconBtn} !h-6 !w-6` : iconBtn}
                  items={[{ label: 'Edit', onClick: () => { cm.setActive(thread.id); cm.setEditing(c.id) } }, { label: 'Delete', danger: true, onClick: del }]}>
                  <MoreHorizontal size={15} aria-hidden />
                </ActionMenu>
              </span>
            )}
          </span>
        </div>
        {editingThis
          ? <div className="mt-1.5"><Composer initial={plainBody(c.body)} initialPicked={parseMentions(c.body).filter((p) => p.mention).map((p) => cm.byId[p.mention.id]).filter(Boolean)} submitLabel="Save" label="Edit comment" placeholder="Edit your comment" cancel autoFocus onSubmit={(t, picked) => cm.edit(c.id, t, picked)} onCancel={() => cm.setEditing(null)} /></div>
          : <Body body={c.body} className={`mt-0.5 ${expanded ? '' : 'line-clamp-3'}`} />}
      </div>
      {cm.confirm === c.id && menuEl && (
        <ConfirmPopover anchor={menuEl.querySelector('button')}
          title={isFirst ? 'Delete this comment?' : 'Delete this reply?'}
          body={isFirst && thread.comments.length > 1 ? `Its ${thread.comments.length - 1 === 1 ? 'reply goes' : `${thread.comments.length - 1} replies go`} too. Everyone stops seeing it.` : 'Everyone stops seeing it.'}
          layer="z-[80]" onConfirm={() => cm.remove(c.id)} onCancel={() => cm.setConfirm(null)} />
      )}
    </div>
  )
}

// mode 'pop': the popover beside the anchor; 'panel': the side panel's list. Every comment of the thread shows in both.
// noShow: a thread on another version (the panel): its place isn't on this page, so the quote isn't a button
// onClose (pop): the ✕ beside Resolve
export function ThreadCard({ thread, mode = 'pop', missing = false, onShow, noShow = false, onClose }) {
  const cm = useComments()
  const pop = mode === 'pop'
  const resolver = thread.resolvedBy && cm.byId[thread.resolvedBy]
  const failed = cm.failed[thread.id]
  const resolved = thread.status === 'resolved'
  return (
    <div className={`flex flex-col ${pop ? 'gap-2.5' : 'gap-3'}`}>
      {pop ? (
        // the quote, with Resolve and Close in the card's top right
        <div className="flex items-start gap-1.5">
          <div className="min-w-0 flex-1 pt-1"><Quote anchor={thread.anchor} /></div>
          <span className="-mr-1 -mt-0.5 flex shrink-0 items-center gap-0.5">
            {cm.canWrite && (resolved
              ? <button type="button" onClick={() => cm.reopen(thread.id)} className={iconBtn} aria-label="Reopen" title="Reopen"><RotateCcw size={15} aria-hidden /></button>
              : <button type="button" onClick={() => cm.resolve(thread.id)} className={iconBtn} aria-label="Resolve" title="Resolve" data-cm-resolve><Check size={15} aria-hidden /></button>)}
            {onClose && <button type="button" onClick={onClose} className={iconBtn} aria-label="Close" title="Close (Esc)"><X size={15} aria-hidden /></button>}
          </span>
        </div>
      ) : <Quote anchor={thread.anchor} missing={missing && !noShow} onClick={!noShow && !missing && !resolved ? () => (onShow ? onShow() : cm.showOnPage(thread.id)) : undefined} />}
      {resolved && resolver && <p className="-mt-1 text-[12px] leading-4 text-stone-500">Resolved by {resolver.id === cm.me ? 'you' : resolver.name} · {whenAt(thread.resolvedAt)}</p>}
      <div className={pop ? 'cm-pop-rows -mr-2 flex max-h-[min(44vh,380px)] flex-col gap-3 overflow-y-auto pr-2' : 'contents'}>
        {thread.comments.map((c, i) => <CommentRow key={c.id} c={c} thread={thread} isFirst={i === 0} expanded showResolve={!pop} compact={pop} />)}
      </div>
      {failed && (
        <p role="alert" data-cm-save-error className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-4 font-medium text-negative ${pop ? 'pl-[34px]' : 'pl-[38px]'}`} onClick={(e) => e.stopPropagation()}>
          {FAILED[failed.what]}
          <button type="button" onClick={() => cm.retry(thread.id)} className="rounded px-1 font-semibold text-stone-900 underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-2 focus-visible:ring-focus">Retry</button>
        </p>
      )}
      {cm.canWrite && !resolved && !cm.editing && (
        <div className={pop ? '' : 'pl-[38px]'} onClick={(e) => e.stopPropagation()}>
          <Composer placeholder="Reply" submitLabel="Reply" label={`Reply to ${cm.byId[thread.comments[0].authorId]?.name ?? 'this comment'}`} onSubmit={(t, p) => cm.reply(thread.id, t, p)} onCancel={pop ? onClose : () => {}} />
        </div>
      )}
    </div>
  )
}

// a new comment, from a selection: what it's on (quoted, two lines at most), then the box. pop: with ✕ in the top right
export function DraftCard({ mode = 'pop', onClose, onText, focus = true }) {
  const cm = useComments()
  if (!cm.draft) return null
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-start gap-1.5">
        <div className="min-w-0 flex-1 pt-1"><Quote anchor={cm.draft.anchor} /></div>
        {mode === 'pop' && <button type="button" onClick={onClose ?? cm.cancelDraft} className={`${iconBtn} -mr-1 -mt-0.5`} aria-label="Close" title="Close (Esc)"><X size={15} aria-hidden /></button>}
      </div>
      <Composer key={JSON.stringify(cm.draft.anchor)} initial={cm.draft.text ?? ''} initialError={!!cm.draft.error} autoFocus={focus} cancel={mode !== 'pop'} label="Add a comment" onText={onText} onSubmit={cm.post} onCancel={onClose ?? cm.cancelDraft} />
    </div>
  )
}

export const CommentIcon = MessageSquare
