import { useState } from 'react'
import { ArrowDown, Check } from 'lucide-react'
import Card from '../../../components/dashboard/Card'
import { AREA, PRIORITIES, PRIORITY, areaCounts, fixFirst, priorityCounts, statusCounts, statusOf } from '../../../data/geoTechAudit'
import { PriorityPill, affectedLabel, anchor, t2, t3 } from './parts'

// The summary band, the page's one strong element: open findings by priority (count + one split bar) and by area,
// then "Fix first" (the High findings as cards that jump to them). Under it, "Since last audit" (New · Fixed · Still
// open) when there is an audit before this one. Counts follow the status the team sets on each finding.
export default function Summary({ a, statuses, go, print = false }) {
  const pc = priorityCounts(a.findings, statuses)
  const sc = statusCounts(a.findings, statuses)
  const open = sc.open
  const areas = areaCounts(a.findings, statuses)
  const maxArea = Math.max(1, ...areas.map((x) => x.total))
  const first = fixFirst(a.findings)
  const done = [sc.fixed && `${sc.fixed} marked fixed`, sc.ignored && `${sc.ignored} ignored`].filter(Boolean).join(' · ')
  return (
    <Card id="summary" className={`scroll-mt-20 lg:scroll-mt-6 overflow-hidden ${print ? '!rounded-xl' : ''}`}>
      <div className={`grid gap-6 p-5 max-md:p-4 ${print ? 'grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : 'lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-8 lg:p-6'}`}>
        <div className="min-w-0">
          {/* by priority */}
          <div {...anchor('summary:priority')}>
            <p className="flex items-baseline gap-2">
              <span className="text-kpi font-medium tabular-nums text-stone-900">{open}</span>
              <span className="text-body text-stone-700">open {open === 1 ? 'finding' : 'findings'}</span>
            </p>
            {done && <p className={`text-[13px] leading-[18px] ${t3}`}>{done}</p>}
            <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[var(--data-track)]" role="img"
              aria-label={PRIORITIES.map((p) => `${p.label} ${pc[p.id]}`).join(', ')}>
              {PRIORITIES.map((p) => pc[p.id] > 0 && <span key={p.id} className="h-full" style={{ flexGrow: pc[p.id], background: p.dot }} />)}
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
              {PRIORITIES.map((p) => (
                <li key={p.id} className="inline-flex items-center gap-1.5 text-[14px] leading-5">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.dot }} aria-hidden />
                  <span className={p.text}>{p.label}</span>
                  <span className="font-semibold tabular-nums text-stone-900">{pc[p.id]}</span>
                </li>
              ))}
            </ul>
          </div>
          {/* by area */}
          <h2 className="mt-6 text-[14px] leading-5 font-semibold text-stone-900">By area</h2>
          <ul className="mt-1.5 flex flex-col">
            {areas.map((x) => (
              <li key={x.id} {...anchor(`summary:area:${x.id}`)}>
                <button type="button" onClick={() => go(`area-${x.id}`)} disabled={print}
                  className="-mx-2 grid h-8 w-[calc(100%+16px)] grid-cols-[minmax(0,1fr)_72px_20px] items-center gap-3 rounded-md px-2 text-left outline-none transition-colors duration-150 enabled:hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus">
                  <span className="truncate text-[14px] leading-5 text-stone-700">{x.short}</span>
                  <span className="flex h-1.5 overflow-hidden rounded-full bg-[var(--data-track)]" aria-hidden>
                    <span className="h-full rounded-full bg-[var(--data-c1)]" style={{ width: `${(x.open / maxArea) * 100}%` }} />
                  </span>
                  <span className="text-right text-[14px] leading-5 font-medium tabular-nums text-stone-900">{x.open}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* fix first: the High findings */}
        <div className="min-w-0">
          <h2 className="text-[14px] leading-5 font-semibold text-stone-900">Fix first</h2>
          <p className={`text-[13px] leading-[18px] ${t2}`}>The {first.length === 1 ? 'High finding' : `${first.length} High findings`}, in page order.</p>
          <div className={`mt-3 grid gap-3 ${print ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2'}`}>
            {first.map((f) => {
              const st = statusOf(f, statuses)
              return (
                <button key={f.id} type="button" {...anchor(`summary:fix-first:${f.id}`)} onClick={() => go(`finding-${f.id}`, f.id)} disabled={print}
                  className="group flex min-h-[148px] flex-col rounded-xl border border-line bg-surface p-4 text-left outline-none transition-colors duration-150 enabled:hover:border-[var(--color-line-strong)] enabled:hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus">
                  <span className="flex items-center gap-2">
                    <PriorityPill priority={f.priority} verify={f.verify} />
                    <span className={`text-[13px] leading-[18px] tabular-nums ${t3}`}>No. {f.n}</span>
                    {st !== 'open' && <span className={`ml-auto inline-flex items-center gap-1 text-[13px] leading-[18px] ${t2}`}>{st === 'fixed' && <Check size={13} aria-hidden />}{st === 'fixed' ? 'Fixed' : 'Ignored'}</span>}
                  </span>
                  <span className={`mt-3 text-[15px] leading-[22px] font-semibold ${st === 'open' ? 'text-stone-900' : t3}`}>{f.title}</span>
                  <span className={`mt-1 text-[13px] leading-[18px] ${t3}`}>{AREA[f.area].short} · {affectedLabel(f)}</span>
                  {!print && <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] leading-[18px] font-medium text-stone-700 group-hover:text-stone-900">Go to finding<ArrowDown size={13} aria-hidden /></span>}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      {a.since && <Since a={a} print={print} />}
    </Card>
  )
}

// New · Fixed · Still open since the audit before; Fixed opens the two checks that no longer fail
function Since({ a, print }) {
  const [show, setShow] = useState(print)
  const s = a.since
  const cell = 'flex items-baseline gap-1.5 text-[14px] leading-5'
  return (
    <div className="border-t border-line bg-[var(--subtle-bg)] px-5 py-3 max-md:px-4 lg:px-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="text-[13px] leading-[18px] font-medium text-stone-700">Since last audit <span className={`font-normal ${t3}`}>· {s.date}</span></span>
        <span {...anchor('since:new')} className={cell}><span className={t2}>New</span><span className="font-semibold tabular-nums text-stone-900">{s.added.length}</span></span>
        <span {...anchor('since:fixed')} className={cell}>
          {print ? <span className={t2}>Fixed</span> : (
            <button type="button" onClick={() => setShow((x) => !x)} aria-expanded={show}
              className={`rounded underline decoration-[var(--color-line-strong)] underline-offset-4 outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus ${t2}`}>Fixed</button>
          )}
          <span className="font-semibold tabular-nums text-stone-900">{s.fixed.length}</span>
        </span>
        <span {...anchor('since:open')} className={cell}><span className={t2}>Still open</span><span className="font-semibold tabular-nums text-stone-900">{s.stillOpen.length}</span></span>
      </div>
      {show && s.fixed.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {s.fixed.map((f) => (
            <li key={f.id} className={`flex items-center gap-2 text-[13px] leading-[18px] ${t2}`}>
              <Check size={13} className="shrink-0 text-ink" aria-hidden />{f.title}<span className={t3}>· was {PRIORITY[f.priority].label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
