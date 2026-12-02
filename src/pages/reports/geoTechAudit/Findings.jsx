import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, ChevronRight, EyeOff } from 'lucide-react'
import Card from '../../../components/dashboard/Card'
import SiteLogo from '../../../components/ui/SiteLogo'
import { MenuSelect, MOBILE_TRIGGER } from '../../../components/dashboard/PageHeader'
import { PRIORITY, plural, splitFixed } from '../../../data/geoTechAudit'
import { FixSteps, PriorityPill, ReportTable, RichText, StatusMenu, affectedLabel, anchor, h3, t2, t3 } from './parts'
import { AreaIcon, FaviconStack, NewChip, OwnerPicker, Ring } from './bits'
import FindingVisual from './Previews'

// The findings, round 2: one section per area (icon, title, what it covers, a card of rows; the fixed ones collapse
// into a "Fixed" group at its end). A row: a thin severity bar on its left edge, number, title, New, priority pill,
// pages as a favicon stack, owner, quiet status. Open (smooth height): the finding's visual, what we found, the
// affected pages (hover: Mark fixed · Ignore · Open page; touch: swipe), why it matters, how to fix.

export const sectionId = (area) => `area-${area}`
export const findingDomId = (id) => `finding-${id}`
const pageKeyOf = (f, p) => `${f.id}|${p.key}`

// one finding row
export function FindingRow({ f, open, onToggle, status, setStatus, pageStatus, setPageStatus, owner, setOwner, isNew, domain, fixing = false }) {
  const ignored = status === 'ignored'
  const bodyId = `${findingDomId(f.id)}-body`
  return (
    <li id={findingDomId(f.id)} {...anchor(`finding:${f.id}`)} data-finding={f.id} data-open={open || undefined} data-status={status}
      className={`relative scroll-mt-20 transition-opacity duration-500 lg:scroll-mt-6 ${fixing ? 'opacity-40' : ''}`}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: PRIORITY[f.priority].dot }} />
      <div onClick={onToggle}
        className="group/row grid cursor-pointer grid-cols-[22px_minmax(0,1fr)] items-start gap-x-3 py-3.5 pl-5 pr-4 transition-colors duration-150 hover:bg-tint focus-within:bg-tint md:grid-cols-[22px_minmax(0,1fr)_104px_92px_36px_96px_20px] md:items-center md:pr-5">
        <span className={`pt-0.5 text-[13px] leading-5 tabular-nums md:pt-0 ${t3}`} aria-hidden>{fixing ? <Check size={15} className="text-[var(--rep-up-fg)]" /> : f.n}</span>
        <div className="min-w-0">
          <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={(e) => { e.stopPropagation(); onToggle() }}
            className={`flex w-full items-start gap-2 rounded text-left text-[15px] leading-[22px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus ${ignored ? t3 : 'text-stone-900'}`}>
            <span className="sr-only">Finding {f.n}: </span>
            <span className="min-w-0 flex-1">{f.title}{isNew && <span className="ml-2 inline-flex translate-y-[-1px] align-middle"><NewChip /></span>}</span>
            <ChevronDown size={16} className={`mt-1 shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none md:hidden ${open ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {/* phones: priority, pages, owner and status under the title */}
          <div className="mt-2 flex items-center gap-2 md:hidden">
            <PriorityPill priority={f.priority} verify={f.verify} />
            {f.pages.length > 0 && <FaviconStack pages={f.pages} domain={domain} />}
            <span className="ml-auto flex items-center gap-1"><OwnerPicker ownerId={owner} onChange={setOwner} title={f.title} /><StatusMenu value={status} onChange={setStatus} title={f.title} /></span>
          </div>
        </div>
        <span className="hidden md:block"><PriorityPill priority={f.priority} verify={f.verify} /></span>
        <span className="hidden md:block">{f.pages.length ? <FaviconStack pages={f.pages} domain={domain} /> : <span className={`text-[13px] ${t3}`}>{affectedLabel(f)}</span>}</span>
        <span className="hidden md:block"><OwnerPicker ownerId={owner} onChange={setOwner} title={f.title} /></span>
        <span className="hidden justify-end md:flex"><StatusMenu value={status} onChange={setStatus} title={f.title} /></span>
        <ChevronDown size={16} className={`hidden shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none md:block ${open ? 'rotate-180' : ''}`} aria-hidden />
      </div>
      <div className="gta-collapse" data-open={open || undefined}>
        <div>{open && <FindingBody f={f} id={bodyId} pageStatus={pageStatus} setPageStatus={setPageStatus} domain={domain} />}</div>
      </div>
    </li>
  )
}

// the open finding, indented to the title
export function FindingBody({ f, id, pageStatus = () => 'open', setPageStatus = () => {}, domain }) {
  return (
    <div id={id} className="flex flex-col gap-5 pb-6 pl-[55px] pr-5 max-md:pl-5 max-md:pr-4 md:pr-[56px]">
      <FindingVisual f={f} />
      <section>
        <h3 className={h3}>What we found</h3>
        {f.found.length > 1 ? (
          <ul {...anchor(`finding:${f.id}:found`)} className="mt-1 flex max-w-[72ch] list-disc flex-col gap-1 pl-5 text-[14px] leading-[22px] text-stone-700">
            {f.found.map((x, i) => <li key={i}><RichText text={x} /></li>)}
          </ul>
        ) : <p {...anchor(`finding:${f.id}:found`)} className="mt-1 max-w-[72ch] text-[14px] leading-[22px] text-stone-700"><RichText text={f.found[0]} /></p>}
      </section>
      {f.table && !f.visual && (
        <section><h3 className={h3}>Details</h3><ReportTable finding={f} /></section>
      )}
      {f.pages.length > 0 && (
        <section>
          <h3 className={h3}>{f.pages.every((x) => !x.sampled) ? 'Addresses' : 'Affected pages'} <span className={`font-normal ${t3}`}>· {f.pages.length}</span></h3>
          <PageList f={f} pageStatus={pageStatus} setPageStatus={setPageStatus} domain={domain} />
        </section>
      )}
      <section>
        <h3 className={h3}>Why it matters</h3>
        <p {...anchor(`finding:${f.id}:why`)} className="mt-1 max-w-[72ch] text-[14px] leading-[22px] text-stone-700"><RichText text={f.why} /></p>
      </section>
      <section>
        <h3 className={h3}>How to fix</h3>
        <FixSteps finding={f} />
      </section>
    </div>
  )
}

// ---- affected pages: favicon, title, path, count. Hover (desktop): Mark fixed · Ignore · Open page. Touch: swipe
// left for Fixed / Ignore, right for Open page. Every action can be undone from the toast.
const touch = () => typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches
function PageList({ f, pageStatus, setPageStatus, domain }) {
  const [all, setAll] = useState(false)
  const rows = all ? f.pages : f.pages.slice(0, 5)
  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-line">
      <ul className="divide-y divide-[var(--div)]">
        {rows.map((p) => <PageRow key={p.key} f={f} p={p} status={pageStatus(pageKeyOf(f, p))} set={(s) => setPageStatus(pageKeyOf(f, p), s, p)} domain={domain} />)}
      </ul>
      {!all && f.pages.length > 5 && (
        <button type="button" onClick={() => setAll(true)}
          className="flex h-10 w-full items-center border-t border-line px-3 text-left text-[13px] leading-[18px] font-medium text-stone-700 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
          Show all {f.pages.length} pages
        </button>
      )}
    </div>
  )
}
const LEFT = -152, RIGHT = 88
function PageRow({ f, p, status, set, domain }) {
  const [dx, setDx] = useState(0)
  const [open, setOpen] = useState(0) // -1: Fixed / Ignore shown · 1: Open page shown
  const drag = useRef(null)
  const spec = f.countSpec
  const count = spec && p.count != null ? (spec.unit === 'ms' ? `${p.count.toLocaleString('en-US')} ms` : plural(p.count, spec.unit)) : null
  const onDown = (e) => { if (!touch()) return; e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, base: open === -1 ? LEFT : open === 1 ? RIGHT : 0 } }
  const onMove = (e) => { if (!drag.current) return; setDx(Math.max(LEFT - 20, Math.min(RIGHT + 20, drag.current.base + e.clientX - drag.current.x))) }
  const onUp = () => {
    if (!drag.current) return
    drag.current = null
    const next = dx < LEFT / 2 ? -1 : dx > RIGHT / 2 ? 1 : 0
    setOpen(next); setDx(0)
  }
  const shift = drag.current ? dx : open === -1 ? LEFT : open === 1 ? RIGHT : 0
  const act = (s) => { setOpen(0); set(s) }
  const done = status !== 'open'
  const btn = 'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] leading-[18px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus'
  return (
    <li {...anchor(`finding:${f.id}:page:${p.key}`)} data-page-row={p.key} className="relative overflow-hidden">
      {/* under the row (touch): Open page on the left, Fixed and Ignore on the right */}
      <div aria-hidden={open === 0} className="absolute inset-0 flex items-stretch justify-between md:hidden">
        <a href={p.url} target="_blank" rel="noopener noreferrer" tabIndex={open === 1 ? 0 : -1} className="flex w-[88px] items-center justify-center gap-1 bg-tint text-[13px] font-medium text-stone-900">Open<ArrowUpRight size={14} aria-hidden /></a>
        <span className="flex">
          <button type="button" tabIndex={open === -1 ? 0 : -1} onClick={() => act('fixed')} className="flex w-[76px] items-center justify-center gap-1 bg-[var(--rep-up-bg)] text-[13px] font-medium text-[var(--rep-up-fg)]"><Check size={14} aria-hidden />Fixed</button>
          <button type="button" tabIndex={open === -1 ? 0 : -1} onClick={() => act('ignored')} className="flex w-[76px] items-center justify-center gap-1 bg-tint text-[13px] font-medium text-stone-700"><EyeOff size={14} aria-hidden />Ignore</button>
        </span>
      </div>
      <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className={`group/page relative flex min-h-14 select-none items-center gap-3 bg-surface px-3 py-2 [&_img]:pointer-events-none ${drag.current ? '' : 'gta-slide'}`} style={{ transform: `translateX(${shift}px)`, touchAction: 'pan-y' }}>
        <span className={done ? 'opacity-50' : ''}><SiteLogoSmall domain={domain} /></span>
        <span className={`min-w-0 flex-1 ${done ? 'opacity-60' : ''}`}>
          <span className={`block truncate text-[14px] leading-5 ${done ? 'text-stone-600 line-through decoration-[var(--color-line-strong)]' : 'text-stone-900'}`}>{p.title ?? p.path}</span>
          <span className={`block truncate text-[13px] leading-[18px] ${t3}`}>{p.title ? p.path : ''}{count && <span className="tabular-nums">{p.title ? ' · ' : ''}{count}</span>}</span>
        </span>
        {done && <span className={`shrink-0 text-[13px] leading-[18px] ${status === 'fixed' ? 'text-[var(--rep-up-fg)]' : t3}`}>{status === 'fixed' ? 'Fixed' : 'Ignored'}</span>}
        {/* desktop: the actions on hover / focus */}
        <span className="hidden shrink-0 items-center gap-1 opacity-0 transition-opacity duration-150 group-hover/page:opacity-100 group-focus-within/page:opacity-100 md:flex">
          {done ? <button type="button" onClick={() => set('open')} className={`${btn} text-stone-700 hover:bg-tint`}>Reopen</button> : (
            <>
              <button type="button" onClick={() => set('fixed')} className={`${btn} text-stone-700 hover:bg-tint`}><Check size={14} aria-hidden />Mark fixed</button>
              <button type="button" onClick={() => set('ignored')} className={`${btn} text-stone-700 hover:bg-tint`}><EyeOff size={14} aria-hidden />Ignore</button>
            </>
          )}
          <a href={p.url} target="_blank" rel="noopener noreferrer" className={`${btn} text-stone-700 hover:bg-tint`}>Open page<ArrowUpRight size={14} aria-hidden /><span className="sr-only">(opens in a new tab)</span></a>
        </span>
      </div>
    </li>
  )
}
const SiteLogoSmall = ({ domain }) => <SiteLogo domain={domain} name={domain} className="h-6 w-6 rounded-md" initialClass="text-[10px]" />

// an area: icon, title + open count, what it covers, its rows; the fixed ones in a collapsed group at the end. A row
// that turns Fixed shows a check and fades for 0.5s in place, then joins the group.
export function AreaSection({ group, openIds, toggle, statusOf: st, setStatus, pageStatus, setPageStatus, owners, setOwner, isNew, domain }) {
  const statuses = Object.fromEntries(group.findings.map((f) => [f.id, st(f.id)]))
  const { active, fixed } = splitFixed(group.findings, statuses)
  const [lingering, setLingering] = useState([])
  const prevFixed = useRef(new Set(fixed.map((f) => f.id)))
  useEffect(() => {
    const now = new Set(fixed.map((f) => f.id))
    const fresh = [...now].filter((id) => !prevFixed.current.has(id))
    prevFixed.current = now
    if (!fresh.length) return undefined
    setLingering((x) => [...x, ...fresh])
    const t = setTimeout(() => setLingering((x) => x.filter((id) => !fresh.includes(id))), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600)
    return () => clearTimeout(t)
  }, [fixed.map((f) => f.id).join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const [showFixed, setShowFixed] = useState(false)
  const inPlace = group.findings.filter((f) => active.includes(f) || lingering.includes(f.id))
  const grouped = fixed.filter((f) => !lingering.includes(f.id))
  const open = active.filter((f) => statuses[f.id] === 'open').length
  const row = (f, fixing) => (
    <FindingRow key={f.id} f={f} open={openIds.has(f.id)} onToggle={() => toggle(f.id)} status={statuses[f.id]} setStatus={(s) => setStatus(f.id, s, f)}
      pageStatus={pageStatus} setPageStatus={setPageStatus} owner={owners[f.id]} setOwner={(o) => setOwner(f.id, o)} isNew={isNew(f.id)} domain={domain} fixing={fixing} />
  )
  return (
    <section id={sectionId(group.id)} {...anchor(`area:${group.id}`)} className="scroll-mt-20 lg:scroll-mt-6" aria-labelledby={`${sectionId(group.id)}-h`}>
      <div className="flex items-center gap-3">
        <AreaIcon id={group.id} size={36} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h2 id={`${sectionId(group.id)}-h`} className="text-[18px] leading-[26px] font-semibold text-stone-900">{group.heading}</h2>
            <span className={`text-[13px] leading-[18px] tabular-nums ${t3}`}>{group.findings.length ? `${open} open` : 'No findings'}</span>
          </div>
          <p className={`text-[13px] leading-[18px] ${t2}`}>{group.about}</p>
        </div>
      </div>
      {group.findings.length > 0 && (
        <Card className="mt-3 overflow-hidden">
          <ul className="divide-y divide-[var(--div)]">{inPlace.map((f) => row(f, lingering.includes(f.id)))}</ul>
          {grouped.length > 0 && (
            <div className="border-t border-line" data-fixed-group={group.id}>
              <button type="button" onClick={() => setShowFixed((x) => !x)} aria-expanded={showFixed}
                className="flex h-11 w-full items-center gap-2 px-5 text-left text-[13px] leading-[18px] font-medium text-stone-600 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus max-md:px-4">
                <Check size={14} className="text-[var(--rep-up-fg)]" aria-hidden />Fixed <span className="tabular-nums text-stone-500">{grouped.length}</span>
                <ChevronRight size={14} className={`ml-auto text-stone-500 transition-transform duration-200 ${showFixed ? 'rotate-90' : ''}`} aria-hidden />
              </button>
              <div className="gta-collapse" data-open={showFixed || undefined}><div><ul className="divide-y divide-[var(--div)] border-t border-[var(--div)]">{grouped.map((f) => row(f, false))}</ul></div></div>
            </div>
          )}
        </Card>
      )}
    </section>
  )
}

// below lg: one "Jump to" menu instead of the side nav
export function JumpMenu({ areas, go, passedCount }) {
  const groups = [{ items: [
    { id: 'summary', label: 'Overview' },
    ...areas.map((g) => ({ id: sectionId(g.id), label: g.heading, meta: g.findings.length })),
    { id: 'passed', label: 'Passed checks', meta: passedCount },
  ] }]
  return (
    <div className="lg:hidden">
      <MenuSelect prefix="Jump to" value="" onChange={(id) => go(id)} groups={groups} listLabel="Jump to a section" align="left"
        className="w-full md:w-auto" triggerClassName={`${MOBILE_TRIGGER} md:w-72`} />
    </div>
  )
}

// ---- 8. Passed checks: "8 of 18 checks passed" with a ring; open: a grid of green-check chips
export function PassedChecks({ passed, checksRun, open, setOpen }) {
  return (
    <section id="passed" className="scroll-mt-20 lg:scroll-mt-6" aria-labelledby="passed-h">
      <Card className="overflow-hidden">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="passed-list"
          className="flex w-full items-center gap-4 px-5 py-4 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus max-md:px-4">
          <Ring value={passed.length} max={checksRun} size={48} stroke={5} color="var(--rep-up-fg)" label={`${passed.length} of ${checksRun} checks passed`}>
            <Check size={16} className="text-[var(--rep-up-fg)]" aria-hidden />
          </Ring>
          <span className="min-w-0 flex-1">
            <span id="passed-h" className="block text-[18px] leading-[26px] font-semibold text-stone-900"><span className="tabular-nums">{passed.length}</span> of <span className="tabular-nums">{checksRun}</span> checks passed</span>
            <span className={`block text-[13px] leading-[18px] ${t2}`}>Nothing to fix in these</span>
          </span>
          <ChevronRight size={16} className={`shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} aria-hidden />
        </button>
        <div className="gta-collapse" data-open={open || undefined}>
          <div>
            <ul id="passed-list" className="grid gap-2 border-t border-line p-5 max-md:p-4 sm:grid-cols-2 xl:grid-cols-4">
              {passed.map((p) => (
                <li key={p.id} {...anchor(`passed:${p.id}`)} className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--rep-up-bg)]"><Check size={12} strokeWidth={2.5} className="text-[var(--rep-up-fg)]" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block text-[13px] leading-5 font-medium text-stone-900">{p.title}</span>
                    <span className={`block text-[12px] leading-4 ${t3}`}>{p.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </section>
  )
}
