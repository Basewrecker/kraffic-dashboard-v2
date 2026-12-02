import { useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import Card from '../../../components/dashboard/Card'
import { MenuSelect, MOBILE_TRIGGER } from '../../../components/dashboard/PageHeader'
import { AREA, plural, statusOf } from '../../../data/geoTechAudit'
import { FixSteps, PagesTable, PriorityPill, ReportTable, RichText, StatusMenu, affectedLabel, anchor, h3, t2, t3 } from './parts'

// The findings: one section per area (title, what the area covers, a card of rows), a sticky table of contents on the
// left from lg, a "Jump to" menu above the sections below it. Rows collapse; one or more can be open (?open=<id> opens
// one and scrolls to it). The passed checks close the list, collapsed.

export const sectionId = (area) => `area-${area}`
export const findingDomId = (id) => `finding-${id}`

// one finding: number, title, area · New, priority, pages affected, status, chevron. Open: what we found, the pages,
// why it matters, how to fix.
export function FindingRow({ f, open, onToggle, status, onStatus, isNew }) {
  const ignored = status === 'ignored'
  const bodyId = `${findingDomId(f.id)}-body`
  return (
    <li id={findingDomId(f.id)} {...anchor(`finding:${f.id}`)} data-finding={f.id} data-open={open || undefined} className="scroll-mt-20 lg:scroll-mt-6">
      {/* the whole row toggles; the status menu stops its own clicks */}
      <div onClick={onToggle}
        className="group grid cursor-pointer grid-cols-[20px_minmax(0,1fr)] items-start gap-x-3 px-5 py-3.5 transition-colors duration-150 hover:bg-tint max-md:px-4 md:grid-cols-[20px_minmax(0,1fr)_120px_80px_124px] md:items-center">
        <span className={`pt-0.5 text-[13px] leading-5 tabular-nums md:pt-0 ${t3}`} aria-hidden>{f.n}</span>
        <div className="min-w-0">
          <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={(e) => { e.stopPropagation(); onToggle() }}
            className={`flex w-full items-start gap-2 rounded text-left text-[14px] leading-5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus ${ignored ? t3 : 'text-stone-900'}`}>
            <span className="sr-only">Finding {f.n}: </span>
            <span className="min-w-0 flex-1">{f.title}</span>
            <ChevronDown size={16} className={`mt-0.5 shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none group-hover:text-stone-900 md:hidden ${open ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          <p className={`mt-0.5 text-[13px] leading-[18px] ${t3}`}>
            {AREA[f.area].short}{isNew && <> · <span className="font-medium text-stone-700">New</span></>}
            <span className="md:hidden"> · {affectedLabel(f)}</span>
          </p>
          {/* phones: priority and status under the title */}
          <div className="mt-2 flex items-center justify-between gap-2 md:hidden">
            <PriorityPill priority={f.priority} verify={f.verify} />
            <StatusMenu value={status} onChange={onStatus} title={f.title} />
          </div>
        </div>
        <span className="hidden md:block"><PriorityPill priority={f.priority} verify={f.verify} /></span>
        <span className={`hidden text-[13px] leading-[18px] tabular-nums md:block ${t2}`}>{affectedLabel(f)}</span>
        <span className="hidden items-center justify-end gap-3 md:flex">
          <StatusMenu value={status} onChange={onStatus} title={f.title} />
          <ChevronDown size={16} className={`shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none group-hover:text-stone-900 ${open ? 'rotate-180' : ''}`} aria-hidden />
        </span>
      </div>
      {open && <FindingBody f={f} id={bodyId} />}
    </li>
  )
}

// the open finding, indented to the title
export function FindingBody({ f, id, print = false }) {
  return (
    <div id={id} className={print ? '' : 'pb-5 pl-[52px] pr-5 max-md:pl-4 max-md:pr-4 md:pr-[148px]'}>
      <section>
        <h3 className={h3}>What we found</h3>
        {f.found.length > 1 ? (
          <ul {...anchor(`finding:${f.id}:found`)} className="mt-1 flex max-w-[68ch] list-disc flex-col gap-1 pl-5 text-[14px] leading-[22px] text-stone-700">
            {f.found.map((x, i) => <li key={i}><RichText text={x} /></li>)}
          </ul>
        ) : <p {...anchor(`finding:${f.id}:found`)} className="mt-1 max-w-[68ch] text-[14px] leading-[22px] text-stone-700"><RichText text={f.found[0]} /></p>}
      </section>
      {f.table && (
        <section className="mt-4">
          <h3 className={h3}>Details</h3>
          <ReportTable finding={f} />
        </section>
      )}
      {f.pages.length > 0 && (
        <section className="mt-4">
          <h3 className={h3}>{f.pages.every((x) => !x.sampled) ? `Addresses · ${f.pages.length}` : `Affected pages · ${f.pages.length}`}</h3>
          <PagesTable finding={f} limit={print ? null : 5} print={print} />
        </section>
      )}
      <section className="mt-4">
        <h3 className={h3}>Why it matters</h3>
        <p {...anchor(`finding:${f.id}:why`)} className="mt-1 max-w-[68ch] text-[14px] leading-[22px] text-stone-700"><RichText text={f.why} /></p>
      </section>
      <section className="mt-4">
        <h3 className={h3}>How to fix</h3>
        <FixSteps finding={f} print={print} />
      </section>
    </div>
  )
}

// an area: title + count, what it covers, then its rows in a card
export function AreaSection({ group, openIds, toggle, statuses, setStatus, isNew }) {
  const open = group.findings.filter((f) => statusOf(f, statuses) === 'open').length
  return (
    <section id={sectionId(group.id)} {...anchor(`area:${group.id}`)} className="scroll-mt-20 lg:scroll-mt-6" aria-labelledby={`${sectionId(group.id)}-h`}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 id={`${sectionId(group.id)}-h`} className="text-title text-stone-900">{group.heading}</h2>
        <span className={`text-[13px] leading-[18px] tabular-nums ${t3}`}>{group.findings.length ? `${open} open of ${group.findings.length}` : 'No findings'}</span>
      </div>
      <p className={`mt-0.5 text-[13px] leading-[18px] ${t2}`}>{group.about}</p>
      {group.findings.length > 0 && (
        <Card className="mt-3 overflow-hidden">
          <ul className="divide-y divide-[var(--div)]">
            {group.findings.map((f) => (
              <FindingRow key={f.id} f={f} open={openIds.has(f.id)} onToggle={() => toggle(f.id)} status={statusOf(f, statuses)} onStatus={(s) => setStatus(f.id, s)} isNew={isNew(f.id)} />
            ))}
          </ul>
        </Card>
      )}
    </section>
  )
}

// which section is on screen (the TOC's current row): the last section whose top has passed 30% of the viewport
function useCurrent(ids) {
  const [cur, setCur] = useState(ids[0])
  useEffect(() => {
    const on = () => {
      const line = window.innerHeight * 0.3
      let best = ids[0]
      for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= line) best = id }
      setCur(best)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [ids.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  return cur
}

// lg+: sticky on the left, the areas with their open counts and, under each, its findings; Passed checks last
export function Toc({ areas, statuses, go, passedCount }) {
  const ids = ['summary', ...areas.map((g) => sectionId(g.id)), 'passed']
  const cur = useCurrent(ids)
  const row = (on) => `flex w-full items-center gap-2 rounded-md px-2 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus ${on ? 'bg-tint text-stone-900' : 'hover:bg-tint'}`
  return (
    <nav aria-label="On this page" className="sticky top-6 max-h-[calc(100vh-48px)] overflow-y-auto pb-4">
      <ul className="flex flex-col gap-px">
        <li><button type="button" onClick={() => go('summary')} className={`${row(cur === 'summary')} h-8 text-[14px] leading-5 font-medium ${cur === 'summary' ? '' : 'text-stone-700'}`}>Summary</button></li>
        {areas.map((g) => {
          const on = cur === sectionId(g.id)
          const open = g.findings.filter((f) => statusOf(f, statuses) === 'open').length
          return (
            <li key={g.id} className="mt-2">
              <button type="button" onClick={() => go(sectionId(g.id))} aria-current={on ? 'location' : undefined}
                className={`${row(on)} h-8 text-[14px] leading-5 font-medium ${on ? '' : 'text-stone-700'}`}>
                <span className="min-w-0 flex-1 truncate">{g.short}</span>
                <span className={`text-[13px] font-normal tabular-nums ${t3}`}>{open}</span>
              </button>
              <ul className="mt-px flex flex-col gap-px">
                {g.findings.map((f) => {
                  const st = statusOf(f, statuses)
                  return (
                    <li key={f.id}>
                      <button type="button" onClick={() => go(findingDomId(f.id), f.id)} title={f.title}
                        className={`${row(false)} min-h-7 py-1 text-[13px] leading-[18px] ${st === 'open' ? t2 : t3}`}>
                        <span className={`w-5 shrink-0 tabular-nums ${t3}`}>{f.n}</span>
                        <span className={`min-w-0 flex-1 truncate ${st === 'open' ? '' : 'line-through decoration-[var(--color-line-strong)]'}`}>{f.title}</span>
                        {st === 'fixed' && <Check size={12} className="shrink-0 text-stone-500" aria-label="Fixed" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
        <li className="mt-2"><button type="button" onClick={() => go('passed')} className={`${row(cur === 'passed')} h-8 text-[14px] leading-5 font-medium ${cur === 'passed' ? '' : 'text-stone-700'}`}>
          <span className="flex-1">Passed checks</span><span className={`text-[13px] font-normal tabular-nums ${t3}`}>{passedCount}</span>
        </button></li>
      </ul>
    </nav>
  )
}

// below lg: one "Jump to" menu instead of the TOC
export function JumpMenu({ areas, go, passedCount }) {
  const groups = [{ items: [
    { id: 'summary', label: 'Summary' },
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

// the checks that passed, collapsed: the count; open: one row each (tick, title, area, detail)
export function PassedChecks({ passed, open, setOpen }) {
  return (
    <section id="passed" className="scroll-mt-20 lg:scroll-mt-6" aria-labelledby="passed-h">
      <Card className="overflow-hidden">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="passed-list"
          className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus max-md:px-4">
          <span className="min-w-0 flex-1">
            <span id="passed-h" className="block text-[15px] leading-5 font-semibold text-stone-900">Passed checks</span>
            <span className={`block text-[13px] leading-[18px] ${t2}`}>{plural(passed.length, 'check')} with nothing to fix</span>
          </span>
          <ChevronRight size={16} className={`shrink-0 text-stone-500 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} aria-hidden />
        </button>
        {open && (
          <ul id="passed-list" className="divide-y divide-[var(--div)] border-t border-line">
            {passed.map((p) => (
              <li key={p.id} {...anchor(`passed:${p.id}`)} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-3 px-5 py-3 max-md:px-4 md:grid-cols-[16px_minmax(0,1fr)_200px]">
                <Check size={16} className="mt-0.5 text-ink" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[14px] leading-5 text-stone-900">{p.title}</span>
                  <span className={`block text-[13px] leading-[18px] ${t2}`}>{p.detail}</span>
                  <span className={`block text-[13px] leading-[18px] ${t3} md:hidden`}>{AREA[p.area].short}</span>
                </span>
                <span className={`hidden text-[13px] leading-5 md:block ${t3}`}>{AREA[p.area].short}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  )
}
