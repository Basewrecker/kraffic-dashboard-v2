// The header's count and the side panel (every thread: open, resolved, on other versions; the popover shows one).
// The header's count and the side panel. The panel is the site's right drawer (DrawerShell: a bottom sheet on phones):
// Open / Resolved / Mine, every thread on this version, a new comment's box when there's no margin, the version note,
// then the threads on other versions, by version: they can be replied to and resolved here (no new ones, and no
// "Show on the page": their place isn't on this version). The filter's counts are for everything the panel lists.
// Read only (cm.canWrite false): the threads are listed, with nothing to add or change.
// ?panel=1 opens it; &thread=<id> (phones and narrow screens: a tap on a highlight) opens one thread, with All comments.
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, MessageSquare } from 'lucide-react'
import DrawerShell, { useDrawer } from '../audit/DrawerShell'
import Segmented from '../dashboard/Segmented'
import { setParams, useParams } from '../audit/parts'
import { useComments } from './CommentsProvider'
import { DraftCard, ThreadCard } from './parts'
import { filterThreads, lastActivity, notifyNote, otherVersionNote, otherVersionTitle } from './logic'
import { resolveAnchor } from './anchors'

export function CommentsButton({ className }) {
  const cm = useComments()
  const n = cm.counts.open
  return (
    // every page: the button opens the panel (a page with its own right column keeps that column)
    <button type="button" onClick={() => cm.openPanel()}
      aria-label={n ? `Comments, ${n} open` : 'Comments'} data-comments-button
      className={`${className ?? 'inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-raised px-3 text-[13px] leading-[18px] font-medium text-stone-900 outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus'}`}>
      <MessageSquare size={15} aria-hidden className="text-stone-600" />Comments{n > 0 && <span className="tabular-nums text-stone-500">{n}</span>}
    </button>
  )
}

// one stable item, so the drawer hook doesn't see a new one every render
const PANEL = { id: 'comments' }
const findPanel = (id) => (id ? PANEL : null)

const EMPTY = {
  open: ['No open comments', 'Select any text, or click a table cell or a chart point, to add one.'],
  openNarrow: ['No open comments', 'Select any text, a table cell or a chart point, then Comment.'],
  openRead: ['No open comments', 'Comments on this page show here.'],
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
  const one = q.get('thread') && !cm.wide ? cm.listed.find((t) => t.id === q.get('thread')) : null
  const oneElsewhere = !!one && !cm.here.includes(one)
  const c = cm.panelCounts
  const list = filterThreads(cm.here, cm.filter, cm.me)
  // on the page's order (the anchor's place, top to bottom); a thread whose anchor isn't on the page goes last
  const root = cm.surface.current
  const place = new Map(list.map((t) => { const r = resolveAnchor(root, t.anchor); return [t.id, r ? r.box.top + window.scrollY : null] }))
  const sorted = [...list].sort((a, b) => (place.get(a.id) ?? 1e9) - (place.get(b.id) ?? 1e9) || lastActivity(b).localeCompare(lastActivity(a)))
  const v = cm.view
  // the other versions' threads under the same filter, newest activity first
  const others = v.others.map((g) => ({ ...g, threads: filterThreads(g.threads, cm.filter, cm.me).sort((a, b) => lastActivity(b).localeCompare(lastActivity(a))) })).filter((g) => g.threads.length)
  const empty = EMPTY[cm.filter === 'open' ? (!cm.canStart ? 'openRead' : cm.wide ? 'open' : 'openNarrow') : cm.filter]
  const close = () => { drawer.close(); if (q.get('thread')) setTimeout(() => setParams({ thread: null }), 0) }
  const show = (id) => { close(); setTimeout(() => cm.showOnPage(id), 260) }
  const note = notifyNote({ email: cm.email, canWrite: cm.canWrite, notifies: cm.notifies })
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
      footer={note ? <span className="text-[12px] leading-4 text-stone-500">{note}</span> : undefined}>
      <div className="flex flex-col pt-4">
        {v.viewingOld && <p className="mb-4 rounded-lg bg-tint px-3 py-2 text-[13px] leading-[18px] text-stone-700">{v.note}{cm.openVersion && <> <button type="button" onClick={() => cm.openVersion(v.latest.id)} className="inline-flex items-center gap-1 font-medium text-stone-900 underline-offset-4 hover:underline">Open the {v.latest.label} version<ArrowRight size={13} aria-hidden /></button></>}</p>}
        {cm.draft && !cm.wide && !one && (
          <section aria-label="New comment" className="mb-2 border-b border-line pb-5"><DraftCard mode="panel" /></section>
        )}
        {one ? <div className="py-1"><ThreadCard thread={one} mode="panel" noShow={oneElsewhere} /></div>
          : sorted.length === 0 && others.length === 0 && !(cm.draft && !cm.wide)
            ? (
              <div className="flex flex-col items-center px-4 py-14 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-tint text-stone-600"><MessageSquare size={18} aria-hidden /></span>
                <p className="mt-4 text-[15px] leading-5 font-semibold text-stone-900">{empty[0]}</p>
                <p className="mt-1 max-w-[34ch] text-[13px] leading-[18px] text-stone-600">{empty[1]}</p>
              </div>
            )
            : (
              <>
                {sorted.length > 0 && (
                  <ul className="flex flex-col divide-y divide-[var(--div)]">
                    {sorted.map((t) => (
                      <li key={t.id} className="py-4 first:pt-1">
                        <ThreadCard thread={t} mode="panel" missing={place.get(t.id) == null} onShow={() => show(t.id)} />
                      </li>
                    ))}
                  </ul>
                )}
                {others.map((g) => (
                  <section key={g.version} aria-label={`Comments: ${otherVersionTitle(g).toLowerCase()}`} data-cm-other-version className={sorted.length > 0 ? 'mt-2 border-t border-line pt-5' : ''}>
                    <h3 className="text-[13px] leading-[18px] font-semibold text-stone-900">{otherVersionTitle(g)}</h3>
                    <p className="mt-0.5 text-[12px] leading-4 text-stone-500">
                      {otherVersionNote(g, v.shown, { canWrite: cm.canWrite })}
                      {cm.openVersion && g.label && <> <button type="button" onClick={() => cm.openVersion(g.version)} className="inline-flex items-center gap-1 rounded font-medium text-stone-900 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus">Open that version<ArrowRight size={12} aria-hidden /></button></>}
                    </p>
                    <ul className="mt-1 flex flex-col divide-y divide-[var(--div)]">
                      {g.threads.map((t) => (
                        <li key={t.id} className="py-4">
                          <ThreadCard thread={t} mode="panel" noShow />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </>
            )}
      </div>
    </DrawerShell>
  )
}
