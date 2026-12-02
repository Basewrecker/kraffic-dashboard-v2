// The header's count and the side panel. The panel is the site's right drawer (DrawerShell: a bottom sheet on phones):
// Open / Resolved / Mine, every thread on this version, a new comment's box when there's no margin, the version note.
// ?panel=1 opens it; &thread=<id> (phones and narrow screens: a tap on a highlight) opens one thread, with All comments.
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, MessageSquare } from 'lucide-react'
import DrawerShell, { useDrawer } from '../audit/DrawerShell'
import Segmented from '../dashboard/Segmented'
import { setParams, useParams } from '../audit/parts'
import { useComments } from './CommentsProvider'
import { DraftCard, ThreadCard } from './parts'
import { filterThreads, lastActivity } from './logic'
import { resolveAnchor } from './anchors'

export function CommentsButton({ className }) {
  const cm = useComments()
  const n = cm.counts.open
  return (
    // a page with its own right column (the draft): on wide screens the button swaps that column for the comments
    <button type="button" onClick={() => (cm.side && cm.wide ? cm.setSide(cm.side === 'comments' ? 'aside' : 'comments') : cm.openPanel())}
      aria-pressed={cm.side && cm.wide ? cm.side === 'comments' : undefined} aria-label={n ? `Comments, ${n} open` : 'Comments'} data-comments-button
      className={`${className ?? 'inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-raised px-3 text-[13px] leading-[18px] font-medium text-stone-900 outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus'} aria-pressed:bg-tint aria-pressed:text-stone-900`}>
      <MessageSquare size={15} aria-hidden className="text-stone-600" />Comments{n > 0 && <span className="tabular-nums text-stone-500">{n}</span>}
    </button>
  )
}

// one stable item, so the drawer hook doesn't see a new one every render
const PANEL = { id: 'comments' }
const findPanel = (id) => (id ? PANEL : null)

const EMPTY = {
  open: ['No open comments', 'Select any text, a table cell or a chart point, then Comment.'],
  resolved: ['Nothing resolved yet', 'Resolved comments move here. You can reopen them.'],
  mine: ['Nothing for you yet', 'Threads you start, reply to or are mentioned in show here.'],
}

export default function CommentsPanel() {
  const cm = useComments()
  const q = useParams()
  const drawer = useDrawer('panel', findPanel)
  // the page's charts draw in after it loads: read the anchors' places again shortly after the panel opens
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!drawer.open) return undefined
    const ts = [300, 1200, 2500].map((ms) => setTimeout(() => setTick((t) => t + 1), ms))
    return () => ts.forEach(clearTimeout)
  }, [drawer.open])
  if (!drawer.item) return null
  const one = q.get('thread') && !cm.wide ? cm.here.find((t) => t.id === q.get('thread')) : null
  const c = cm.counts
  const list = filterThreads(cm.here, cm.filter, cm.me)
  // on the page's order (the anchor's place, top to bottom); a thread whose anchor isn't on the page goes last
  const root = cm.surface.current
  const place = new Map(list.map((t) => { const r = resolveAnchor(root, t.anchor); return [t.id, r ? r.box.top + window.scrollY : null] }))
  const sorted = [...list].sort((a, b) => (place.get(a.id) ?? 1e9) - (place.get(b.id) ?? 1e9) || lastActivity(b).localeCompare(lastActivity(a)))
  const v = cm.view
  const close = () => { drawer.close(); if (q.get('thread')) setTimeout(() => setParams({ thread: null }), 0) }
  const show = (id) => { close(); setTimeout(() => cm.showOnPage(id), 260) }
  const meta = one
    ? <button type="button" onClick={() => setParams({ thread: null })} className="-ml-1 inline-flex items-center gap-1 rounded px-1 font-medium text-stone-600 outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus"><ArrowLeft size={13} aria-hidden />All comments</button>
    : (
      <div className="flex w-full flex-col gap-2">
        <span>{cm.title}{v.shown ? ` · ${v.shown.label} version` : ''}</span>
        <Segmented label="Show" size="sm" value={cm.filter} onChange={(f) => { cm.setFilter(f); setParams({ filter: f === 'open' ? null : f }) }} full={false} className="self-start"
          options={[{ value: 'open', label: `Open ${c.open}` }, { value: 'resolved', label: `Resolved ${c.resolved}` }, { value: 'mine', label: `Mine ${c.mine}` }]} />
      </div>
    )
  return (
    <DrawerShell drawer={{ ...drawer, close }} title="Comments" meta={meta}
      footer={<span className="text-[12px] leading-4 text-stone-500">An @mention notifies that person here and by email.</span>}>
      <div className="flex flex-col pt-4">
        {v.viewingOld && <p className="mb-4 rounded-lg bg-tint px-3 py-2 text-[13px] leading-[18px] text-stone-700">{v.note} <button type="button" onClick={() => cm.openVersion(v.latest.id)} className="inline-flex items-center gap-1 font-medium text-stone-900 underline-offset-4 hover:underline">Open the {v.latest.label} version<ArrowRight size={13} aria-hidden /></button></p>}
        {!v.viewingOld && v.elsewhere.length > 0 && !one && (
          <p className="mb-4 rounded-lg bg-tint px-3 py-2 text-[13px] leading-[18px] text-stone-700">
            This report was re-run on {v.latest.label}. {v.elsewhere.map((e) => `${e.count} open ${e.count === 1 ? 'comment is' : 'comments are'} on the ${e.label} version`).join('; ')}.{' '}
            <button type="button" onClick={() => cm.openVersion(v.elsewhere[0].version)} className="inline-flex items-center gap-1 font-medium text-stone-900 underline-offset-4 hover:underline">Open that version<ArrowRight size={13} aria-hidden /></button>
          </p>
        )}
        {cm.draft && !cm.wide && !one && (
          <section aria-label="New comment" className="mb-2 border-b border-line pb-5"><DraftCard mode="panel" /></section>
        )}
        {one ? <div className="py-1"><ThreadCard thread={one} active mode="panel" /></div>
          : sorted.length === 0 && !(cm.draft && !cm.wide)
            ? (
              <div className="flex flex-col items-center px-4 py-14 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-tint text-stone-600"><MessageSquare size={18} aria-hidden /></span>
                <p className="mt-4 text-[15px] leading-5 font-semibold text-stone-900">{EMPTY[cm.filter][0]}</p>
                <p className="mt-1 max-w-[34ch] text-[13px] leading-[18px] text-stone-600">{EMPTY[cm.filter][1]}</p>
              </div>
            )
            : (
              <ul className="flex flex-col divide-y divide-[var(--div)]">
                {sorted.map((t) => (
                  <li key={t.id} className="py-4 first:pt-1">
                    <ThreadCard thread={t} mode="panel" missing={place.get(t.id) == null} onShow={() => show(t.id)} />
                  </li>
                ))}
              </ul>
            )}
      </div>
    </DrawerShell>
  )
}
