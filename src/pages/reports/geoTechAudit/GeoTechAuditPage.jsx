import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Download, RefreshCw } from 'lucide-react'
import ErrorBoundary from '../../../components/ui/ErrorBoundary'
import BetaTag from '../../../components/ui/BetaTag'
import ConfirmPopover from '../../../components/prompts/ConfirmPopover'
import { useToast } from '../../../components/dashboard/overlays'
import { setParams, useParams } from '../../../components/audit/parts'
import { UnreadPill, useNotificationsEntry } from '../../../notifications/Notifications'
import Summary from './Summary'
import { AreaSection, JumpMenu, PassedChecks, Toc, findingDomId } from './Findings'
import { EmptyAudit, RunningAudit } from './States'
import { PAGE_PATH } from './Pdf'
import { inkBtn, lineBtn, t2, t3 } from './parts'
import { geoTechAuditRun, getGeoTechAudit } from '../../../data/geoTechAudit'
import { productName } from '../../../store/workspace'
import { linkClick } from '../../../router'

// /reports/technical-geo-audit — "GEO Tech Audit" (owner, 2026-12-02; sidebar: Optimize, after Site Audit, Beta). The
// app's page is components/mock/pages/reports/TechnicalGeoAuditPage.jsx over lib/technical-geo-audit.js; this is the
// redesign, on the same report shape (data/geoTechAudit.js).
// States by URL (the mock pattern): ?audit=empty | running | report (default) · &first=1 a first audit (no "Since
// last audit") · &open=<finding id> opens a finding and scrolls to it · &at=<n> holds the running state at n pages ·
// &passed=1 opens Passed checks. Download PDF opens the print view (…/pdf, ./Pdf.jsx).
// Status changes (Open · Fixed · Ignored) live in this page's state (the app would save them per finding).
const STATES = ['empty', 'running', 'report']

export default function GeoTechAuditPage() {
  const q = useParams()
  const state = STATES.includes(q.get('audit')) ? q.get('audit') : 'report'
  const first = q.get('first') === '1'
  const a = useMemo(() => getGeoTechAudit(first), [first])
  useEffect(() => { document.title = `GEO Tech Audit · ${productName()}` }, [])
  const [toastNode, toast] = useToast({ position: 'center' })

  const run = () => setParams({ audit: 'running', at: null, open: null, rerun: state === 'report' ? '1' : null }, { push: true })
  const done = useCallback(() => { setParams({ audit: null, at: null, rerun: null }); toast('GEO Tech Audit finished') }, [toast])
  const at = q.get('at') != null ? Math.max(0, Math.min(geoTechAuditRun.pagesPlanned, Number(q.get('at')) || 0)) : null

  return (
    <>
      <Header a={a} state={state} onRun={run} first={first} />
      {state === 'empty' ? <EmptyAudit site={a.site} />
        : state === 'running' ? <RunningAudit site={a.site} at={at} onDone={done} previousDate={q.get('rerun') ? a.date : null} />
          : (
            <ErrorBoundary resetKey={first ? 'first' : 'report'} name="GEO Tech Audit">
              <Report a={a} q={q} toast={toast} />
            </ErrorBoundary>
          )}
      {toastNode}
    </>
  )
}

// the notification card's bell, at the header's right end after a hairline (the app's NotificationsBell); it opens the
// mock's notification card (?inbox=all)
function HeaderBell() {
  const { shown, open, toggle } = useNotificationsEntry()
  return (
    <span className="flex items-center gap-3 lg:ml-1">
      <span aria-hidden className="hidden h-5 w-px bg-line lg:block" />
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={`Notifications${shown ? `, ${shown} unread` : ''}`}
        className={`relative grid h-9 w-9 place-items-center rounded-lg text-stone-600 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus max-lg:h-10 max-lg:w-10 ${open ? 'bg-tint text-stone-900' : ''}`}>
        <Bell size={18} aria-hidden />
        {shown > 0 && <UnreadPill n={shown} className="absolute -right-1 -top-1 ring-2 ring-[var(--color-page)]" />}
      </button>
    </span>
  )
}

// title + Beta + one-line subtitle, the meta line; Re-run · Download PDF (report) or Run GEO Tech Audit (empty), bell
function Header({ a, state, onRun, first }) {
  const [confirm, setConfirm] = useState(null)
  const report = state === 'report'
  const pdf = `${PAGE_PATH}/pdf${first ? '?first=1' : ''}`
  return (
    <div className="relative flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
      <div className="min-w-0 max-lg:pr-12">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-h1">GEO Tech Audit</h1>
          <BetaTag tipAlign="left" className="-translate-y-[3px] lg:-translate-y-[6px]" />
        </div>
        <p className="mt-1 text-body text-stone-600">Crawlability, site structure, on-page metadata, social sharing and performance for {a.site.name}</p>
        {report && <p className={`mt-1 text-[13px] leading-[18px] tabular-nums ${t3}`}>Audited {a.date} · {a.pagesSampled} pages sampled · {a.site.domain}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap lg:pt-1">
        {/* comments layer (design/comments): its count button goes here */}
        <span data-comments-slot="header" className="contents" />
        {state === 'empty' && <button type="button" onClick={onRun} className={`${inkBtn} max-lg:h-10 max-lg:flex-1`}><RefreshCw size={14} aria-hidden />Run GEO Tech Audit</button>}
        {report && (
          <>
            <button type="button" onClick={(e) => setConfirm(e.currentTarget)} aria-haspopup="dialog" className={`${lineBtn} max-lg:h-10 max-lg:flex-1`}><RefreshCw size={14} aria-hidden />Re-run</button>
            <a href={pdf} onClick={linkClick(pdf)} className={`${lineBtn} max-lg:h-10 max-lg:flex-1`}><Download size={14} aria-hidden />Download PDF</a>
          </>
        )}
        {/* the bell: the row's right end from lg; below lg the header's top-right corner */}
        <span className="max-lg:absolute max-lg:right-0 max-lg:top-0"><HeaderBell /></span>
      </div>
      {confirm && (
        <ConfirmPopover anchor={confirm} title="Re-run the GEO Tech Audit?" confirmLabel="Re-run"
          body={`It reads ${a.pagesSampled} pages again and takes about ${geoTechAuditRun.minutes} minutes. This report stays until the new one is ready.`}
          onConfirm={() => { setConfirm(null); onRun() }} onCancel={() => setConfirm(null)} />
      )}
    </div>
  )
}

function Report({ a, q, toast }) {
  const [statuses, setStatuses] = useState({})
  const [openIds, setOpenIds] = useState(() => new Set(q.get('open') ? [q.get('open')] : []))
  const [passedOpen, setPassedOpen] = useState(q.get('passed') === '1')
  const allOpen = a.findings.every((f) => openIds.has(f.id))

  const toggle = (id) => setOpenIds((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })
  const setStatus = (id, s) => {
    setStatuses((prev) => ({ ...prev, [id]: s }))
    toast(s === 'fixed' ? 'Marked as fixed' : s === 'ignored' ? 'Ignored' : 'Reopened')
  }
  // jump to a section or a finding (opening it), then scroll it to the top
  const go = (domId, findingId) => {
    if (findingId) setOpenIds((prev) => new Set(prev).add(findingId))
    if (domId === 'passed') setPassedOpen(true)
    requestAnimationFrame(() => document.getElementById(domId)?.scrollIntoView({ block: 'start' }))
  }
  // ?open=<id>: open it and scroll to it once the page has drawn
  const opened = useRef(null)
  const openParam = q.get('open')
  useEffect(() => {
    if (!openParam || opened.current === openParam) return
    setOpenIds((prev) => new Set(prev).add(openParam))
    // marked done only once it has scrolled (StrictMode runs the effect twice, clearing the first timer)
    const t = setTimeout(() => { opened.current = openParam; document.getElementById(findingDomId(openParam))?.scrollIntoView({ block: 'start' }) }, 120)
    return () => clearTimeout(t)
  }, [openParam])

  return (
    <>
      <Summary a={a} statuses={statuses} go={go} />
      <div className="mt-4 lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block"><Toc areas={a.areas} statuses={statuses} go={go} passedCount={a.passed.length} /></aside>
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-[15px] leading-5 font-semibold text-stone-900">Findings</h2>
              <p className={`text-[13px] leading-[18px] ${t2}`}>By area, numbered as in the PDF. Open one for the pages and the fix.</p>
            </div>
            <div className="flex items-center gap-2">
              <JumpMenu areas={a.areas} go={go} passedCount={a.passed.length} />
              <button type="button" onClick={() => setOpenIds(allOpen ? new Set() : new Set(a.findings.map((f) => f.id)))}
                className={`${lineBtn} shrink-0 max-lg:h-10 max-md:flex-1`}>{allOpen ? 'Collapse all' : 'Expand all'}</button>
            </div>
          </div>
          {a.areas.map((g) => (
            <AreaSection key={g.id} group={g} openIds={openIds} toggle={toggle} statuses={statuses} setStatus={setStatus} isNew={a.isNew} />
          ))}
          <PassedChecks passed={a.passed} open={passedOpen} setOpen={setPassedOpen} />
        </div>
      </div>
    </>
  )
}
