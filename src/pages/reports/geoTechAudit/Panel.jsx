import { useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, AtSign, Check, ChevronsUpDown, MessageSquare, RefreshCw, Search, UserRound } from 'lucide-react'
import DrawerShell, { useDrawer } from '../../../components/audit/DrawerShell'
import ActionMenu from '../../../components/audit/ActionMenu'
import { AREA, FINDING_STATUSES, STATUS_LABEL, collapseEvents, fmtDay } from '../../../data/geoTechAudit'
import { FixSteps, PriorityPill, RichText, anchor, h3, inkBtn, t2, t3 } from './parts'
import { AreaIcon, Avatar, OwnerPicker, TEAM } from './bits'
import { StatusIcon } from './Board'
import FindingVisual from './Previews'

// The finding panel (?finding=<id>): slides in from the right over the board. Top: title, priority, area, status,
// assignee. Then the preview, the pages affected, why it matters, how to fix, and the activity timeline (after the
// owner's reference: a line with a marker per event; older events behind "Show n more events"; comments as quoted
// bubbles; status changes as pills). The comment box at the foot takes @mentions of the team (a stand-in for the
// shared comments layer on design/comments, which replaces it when the branches are combined).
const who = (id) => TEAM.find((m) => m.id === id)
const shortName = (id) => { const m = who(id); if (!m) return 'Someone'; const [a, b] = m.name.split(' '); return b ? `${a} ${b[0]}.` : a }
const timeOf = (iso) => `${fmtDay(iso)} · ${new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })}`

export default function FindingPanel({ cards, statusFor, ownerOf, setStatus, setOwner, eventsFor, addComment, isNew, domain }) {
  const byId = useMemo(() => new Map(cards.map((f) => [f.id, f])), [cards])
  const drawer = useDrawer('finding', (id) => byId.get(id) ?? null, { exitMs: 260 })
  const f = drawer.item
  if (!f) return null
  const status = statusFor(f)
  const events = eventsFor(f)
  return (
    <DrawerShell drawer={drawer} title={f.title}
      meta={(
        <span className="flex w-full flex-wrap items-center gap-2" {...anchor(`panel:${f.id}`)}>
          <PriorityPill priority={f.priority} verify={f.verify} />
          <span className="inline-flex items-center gap-1.5 text-stone-600"><AreaIcon id={f.area} size={18} />{AREA[f.area].short}</span>
          {f.n && <span className={`tabular-nums ${t3}`}>No. {f.n}</span>}
          {isNew(f.id) && <span className="inline-flex h-5 items-center rounded-full bg-tint px-2 text-[12px] font-medium text-ink">New</span>}
          <span className="ml-auto flex items-center gap-1">
            {!f.resolved && (
              <ActionMenu label={`Status: ${STATUS_LABEL[status]}`} heading="Status" align="right"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-raised px-2.5 text-[13px] font-medium text-stone-900 outline-none hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus"
                items={FINDING_STATUSES.map((s) => ({ label: s.id === 'fixed' ? 'Fixed (re-run to confirm)' : s.label, checked: s.id === status, onClick: () => setStatus(f, s.id) }))}>
                <StatusIcon status={status} />{STATUS_LABEL[status]}<ChevronsUpDown size={13} className="text-stone-500" aria-hidden />
              </ActionMenu>
            )}
            {f.resolved && <span className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--rep-up-bg)] px-2.5 text-[13px] font-medium text-[var(--rep-up-fg)]"><Check size={14} aria-hidden />Confirmed fixed</span>}
            <OwnerPicker ownerId={ownerOf(f)} onChange={(o) => setOwner(f, o)} title={f.title} />
          </span>
        </span>
      )}
      footer={<CommentBox onSend={(text) => addComment(f, text)} />}>
      <div className="flex flex-col gap-6 pt-5">
        {status === 'review' && <p className={`rounded-lg bg-tint px-3 py-2 text-[13px] leading-[18px] ${t2}`}>Marked fixed. The next audit confirms it: re-run to move it to Fixed.</p>}
        {f.visual && <FindingVisual f={f} />}
        {f.found.length > 0 && (
          <section>
            <h3 className={h3}>What we found</h3>
            <p {...anchor(`finding:${f.id}:found`)} className="mt-1 text-[14px] leading-[22px] text-stone-700"><RichText text={f.found.join(' ')} /></p>
          </section>
        )}
        {f.pages.length > 0 && (
          <section>
            <h3 className={h3}>Pages affected <span className={`font-normal ${t3}`}>· {f.pages.length}</span></h3>
            <ul className="mt-2 divide-y divide-[var(--div)] border-y border-[var(--div)]">
              {f.pages.map((p) => (
                <li key={p.key} {...anchor(`finding:${f.id}:page:${p.key}`)}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="group -mx-2 flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 outline-none hover:bg-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] leading-5 text-stone-900">{p.title ?? p.path}</span>
                      {p.title && <span className={`block truncate text-[12.5px] leading-4 ${t3}`}>{p.path}</span>}
                    </span>
                    <ArrowUpRight size={14} className="shrink-0 text-stone-500 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {f.why && (
          <section>
            <h3 className={h3}>Why it matters</h3>
            <p {...anchor(`finding:${f.id}:why`)} className="mt-1 text-[14px] leading-[22px] text-stone-700"><RichText text={f.why} /></p>
          </section>
        )}
        {f.steps.length > 0 && <section><h3 className={h3}>How to fix</h3><FixSteps finding={f} /></section>}
        <Timeline id={f.id} events={events} domain={domain} />
      </div>
    </DrawerShell>
  )
}

// ---- the activity timeline
const MARK = {
  found: { icon: Search, tone: 'neutral' }, reaudit: { icon: RefreshCw, tone: 'neutral' }, assigned: { icon: UserRound, tone: 'neutral' },
  status: { icon: null, tone: 'neutral' }, comment: { icon: MessageSquare, tone: 'ink' }, confirmed: { icon: Check, tone: 'good' },
}
const markCls = { neutral: 'bg-surface text-stone-600 ring-1 ring-line', ink: 'bg-ink text-on-ink', good: 'bg-[var(--rep-up-fg)] text-[var(--color-surface)]' }
const Pill = ({ s }) => <span className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[12px] leading-4 font-medium ${s === 'fixed' ? 'bg-[var(--rep-up-bg)] text-[var(--rep-up-fg)]' : 'bg-tint text-stone-700'}`}><StatusIcon status={s} size={12} />{STATUS_LABEL[s]}</span>
// a comment's @mentions of team members, set in semibold
function Mentions({ text }) {
  const names = TEAM.map((m) => m.name)
  const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))`, 'g')
  return text.split(re).map((part, i) => (part.startsWith('@') && names.includes(part.slice(1)) ? <b key={i} className="font-semibold text-stone-900">{part}</b> : <span key={i}>{part}</span>))
}
function Timeline({ id, events }) {
  const [all, setAll] = useState(false)
  const { hidden, shown } = collapseEvents(events, 4, all)
  return (
    <section aria-labelledby={`activity-${id}`} {...anchor(`finding:${id}:activity`)}>
      <h3 id={`activity-${id}`} className={h3}>Activity</h3>
      <ol className="relative mt-3 flex flex-col gap-5 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-px before:bg-[var(--color-line-strong)]">
        {hidden > 0 && (
          <li className="relative flex items-center gap-3">
            <span aria-hidden className="relative z-[1] grid h-6 w-6 place-items-center rounded-full bg-surface text-stone-500 ring-1 ring-line"><ChevronsUpDown size={12} /></span>
            <button type="button" onClick={() => setAll(true)} className="rounded text-[13px] leading-[18px] font-semibold text-stone-900 outline-none hover:opacity-75 focus-visible:ring-2 focus-visible:ring-focus">Show {hidden} more events</button>
          </li>
        )}
        {shown.map((e, i) => {
          const m = MARK[e.type] ?? MARK.found
          const Icon = m.icon
          return (
            <li key={`${e.at}-${i}`} {...anchor(`finding:${id}:event:${e.at}`)} className="relative flex gap-3">
              <span aria-hidden className={`relative z-[1] grid h-6 w-6 shrink-0 place-items-center rounded-full ${markCls[m.tone]}`}>{Icon ? <Icon size={12} strokeWidth={2.25} /> : <StatusIcon status={e.to} size={12} />}</span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[13.5px] leading-5 text-stone-700"><EventText e={e} /></p>
                {e.type === 'comment' && <blockquote className="mt-1.5 rounded-lg rounded-tl-sm bg-tint px-3 py-2 text-[13.5px] leading-5 text-stone-800"><Mentions text={e.text} /></blockquote>}
                {e.type === 'status' && <p className="mt-1.5 flex flex-wrap items-center gap-1.5"><Pill s={e.from} /><ArrowRight size={13} className="text-stone-500" aria-hidden /><Pill s={e.to} /></p>}
                <p className={`mt-1 text-[12px] leading-4 tabular-nums ${t3}`}>{timeOf(e.at)}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
const pagesOf = (n) => (n == null ? '' : ` · ${n === 1 ? '1 page' : `${n} pages`}`)
function EventText({ e }) {
  const B = ({ children }) => <b className="font-semibold text-stone-900">{children}</b>
  switch (e.type) {
    case 'found': return <>Found in audit <B>{fmtDay(e.at)}</B>{pagesOf(e.pages)}</>
    case 'reaudit': return <>Re-audit <B>{fmtDay(e.at)}</B> · still on {e.pages === 1 ? '1 page' : `${e.pages} pages`}</>
    case 'assigned': return e.by === e.to ? <><B>{shortName(e.by)}</B> took it</> : <><B>{shortName(e.by)}</B> assigned it to <B>{shortName(e.to)}</B></>
    case 'status': return <><B>{shortName(e.by)}</B> {e.to === 'review' ? 'marked it fixed' : 'moved it'}</>
    case 'comment': return <><B>{shortName(e.by)}</B> commented</>
    case 'confirmed': return <><B>Confirmed fixed</B>: the re-audit no longer finds it</>
    default: return null
  }
}

// ---- the comment box: @ opens a short list of the team; Enter picks, ⌘/Ctrl + Enter sends
function CommentBox({ onSend }) {
  const [text, setText] = useState('')
  const [menu, setMenu] = useState(null) // { q, at } while typing a mention
  const box = useRef(null)
  const matches = menu ? TEAM.filter((m) => m.name.toLowerCase().includes(menu.q.toLowerCase())) : []
  const onChange = (e) => {
    const v = e.target.value
    setText(v)
    const pos = e.target.selectionStart
    const m = /@([\w ]{0,20})$/.exec(v.slice(0, pos))
    setMenu(m && !m[1].includes('  ') ? { q: m[1], at: pos - m[0].length } : null)
  }
  const pick = (member) => {
    const before = text.slice(0, menu.at), after = text.slice(box.current.selectionStart)
    const next = `${before}@${member.name} ${after}`
    setText(next); setMenu(null)
    requestAnimationFrame(() => { box.current.focus(); const p = before.length + member.name.length + 2; box.current.setSelectionRange(p, p) })
  }
  const send = () => { if (!text.trim()) return; onSend(text.trim()); setText(''); setMenu(null) }
  return (
    <div className="relative w-full" {...anchor('panel:comment-box')}>
      {menu && matches.length > 0 && (
        <ul role="listbox" aria-label="Mention someone" className="absolute bottom-full left-0 z-10 mb-2 w-64 rounded-lg border border-line bg-raised p-1 shadow-md">
          {matches.map((m) => (
            <li key={m.id}><button type="button" role="option" aria-selected="false" onMouseDown={(e) => { e.preventDefault(); pick(m) }}
              className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-stone-900 outline-none hover:bg-tint focus-visible:bg-tint"><Avatar member={m} size={20} />{m.name}{m.you && <span className={t3}>you</span>}</button></li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <label className="sr-only" htmlFor="gta-comment">Add a comment</label>
        <textarea id="gta-comment" ref={box} rows={1} value={text} onChange={onChange} placeholder="Add a comment… @ to mention"
          onKeyDown={(e) => {
            if (menu && matches.length && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); pick(matches[0]) }
            else if (e.key === 'Escape' && menu) { e.stopPropagation(); setMenu(null) }
            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send() }
          }}
          className="min-h-10 flex-1 resize-none rounded-lg border border-line bg-surface px-3 py-2 text-[14px] leading-5 text-stone-900 outline-none placeholder:text-stone-500 focus-visible:ring-2 focus-visible:ring-focus" />
        <button type="button" onClick={() => setMenu({ q: '', at: box.current.selectionStart }) || box.current.focus()} aria-label="Mention someone"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line text-stone-600 outline-none hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus"><AtSign size={16} aria-hidden /></button>
        <button type="button" onClick={send} disabled={!text.trim()} className={`${inkBtn} h-10`}>Comment</button>
      </div>
    </div>
  )
}
