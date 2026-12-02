import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import ErrorBoundary from '../ui/ErrorBoundary'
import FeatureOff from '../ui/FeatureOff'
import ConfirmPopover from '../prompts/ConfirmPopover'
import { useToast } from '../dashboard/overlays'
import { setParams, useParams } from './parts'
import Summary from './Summary'
import { AreaSection, JumpMenu, PassedChecks, Toc, findingDomId } from './Findings'
import { EmptyAudit, RunningAudit } from './States'
import { inkBtn, lineBtn, t2, t3 } from './geoParts'
import { geoAuditSite, getGeoAudit } from '../../data/audit'
import { account } from '../../data/mock'
import { productName } from '../../store/workspace'
import { linkClick } from '../../router'
import { WhatChangedButton, WhatChangedPanel } from '../../whatChanged/WhatChanged'
import { auditChanges } from '../../whatChanged/audit'

// /audit (also /geo-audit) — "GEO Audit": whether AI engines can read, trust and quote the site.
// States by URL (the mock pattern): ?audit=empty | running | report (default) · &first=1 a first audit (no "Since
// last audit") · &open=<finding id> opens a finding and scrolls to it · &at=<n> holds the running state at n pages.
// Download PDF opens the print view (/audit/pdf, components/audit/AuditPdf.jsx). Data: data/audit.js.
// Status changes (Open · Fixed · Ignored) live in this page's state (the app saves them per finding).
const STATES = ['empty', 'running', 'report']

export default function AuditPage() {
  useEffect(() => { document.title = `GEO Audit · ${productName()}` }, [])
  const q = useParams()
  const state = STATES.includes(q.get('audit')) ? q.get('audit') : 'report'
  const first = q.get('first') === '1'
  const a = useMemo(() => getGeoAudit(first), [first])
  const site = geoAuditSite
  const [toastNode, toast] = useToast({ position: 'center' })
  const off = !account.features.siteAudit
  const changes = auditChanges(first)

  const run = () => setParams({ audit: 'running', at: null, open: null, rerun: state === 'report' ? '1' : null }, { push: true })
  const done = useCallback(() => { setParams({ audit: null, at: null, rerun: null }); toast('Audit finished') }, [toast])
  const at = q.get('at') != null ? Math.max(0, Math.min(11, Number(q.get('at')) || 0)) : null

  return (
    <>
      <Header site={site} a={a} state={off ? 'off' : state} onRun={run} changes={changes} first={first} />
      {off ? <FeatureOff name="GEO Audit" what={`It checks whether AI engines can read, trust and quote ${site.domain}, and what to fix first.`} />
        : state === 'empty' ? <EmptyAudit site={site} />
          : state === 'running' ? <RunningAudit site={site} at={at} onDone={done} previousDate={q.get('rerun') ? a.date : null} />
            : (
              <ErrorBoundary resetKey={first ? 'first' : 'report'} name="GEO Audit">
                <Report a={a} q={q} toast={toast} />
              </ErrorBoundary>
            )}
      {!off && state === 'report' && <WhatChangedPanel config={changes} />}
      {toastNode}
    </>
  )
}

// title + one-line subtitle, the meta line; Re-run · Download PDF · What changed (report), Run audit (empty)
function Header({ site, a, state, onRun, changes, first }) {
  const [confirm, setConfirm] = useState(null)
  const report = state === 'report'
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-h1">GEO Audit</h1>
        <p className="mt-1 text-body text-stone-600">Whether AI engines can read, trust and quote {site.name}’s site</p>
        {report && <p className={`mt-1 text-[13px] leading-[18px] tabular-nums ${t3}`}>Audited {a.date} · {a.pagesSampled} pages sampled · {site.domain}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap lg:pt-1">
        {/* comments layer (design/comments): its count button goes here */}
        <span data-comments-slot="header" className="contents" />
        {state === 'empty' && <button type="button" onClick={onRun} className={`${inkBtn} max-lg:h-10 max-lg:flex-1`}><RefreshCw size={14} aria-hidden />Run audit</button>}
        {report && (
          <>
            <button type="button" onClick={(e) => setConfirm(e.currentTarget)} aria-haspopup="dialog" className={`${lineBtn} max-lg:h-10 max-lg:flex-1`}><RefreshCw size={14} aria-hidden />Re-run</button>
            <a href={`/audit/pdf${first ? '?first=1' : ''}`} onClick={linkClick(`/audit/pdf${first ? '?first=1' : ''}`)} className={`${lineBtn} max-lg:h-10 max-lg:flex-1`}><Download size={14} aria-hidden />Download PDF</a>
            <WhatChangedButton config={changes} size="md" className="max-lg:h-10 max-lg:w-full max-lg:justify-center" />
          </>
        )}
      </div>
      {confirm && (
        <ConfirmPopover anchor={confirm} title="Re-run the audit?" confirmLabel="Re-run"
          body={`It checks ${a.pagesSampled} pages again and takes about 6 minutes. This report stays until the new one is ready.`}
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
  // ?open=<id> (a link, What changed): open it and scroll to it once the page has drawn
  const opened = useRef(null)
  const openParam = q.get('open')
  useEffect(() => {
    if (!openParam || opened.current === openParam) return
    opened.current = openParam
    setOpenIds((prev) => new Set(prev).add(openParam))
    const t = setTimeout(() => document.getElementById(findingDomId(openParam))?.scrollIntoView({ block: 'start' }), 60)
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
              <p className={`text-[13px] leading-[18px] ${t2}`}>Grouped by area, highest priority first. Open one to see the pages and the fix.</p>
            </div>
            <div className="flex items-center gap-2">
              <JumpMenu areas={a.areas} go={go} passedCount={a.passed.length} />
              <button type="button" onClick={() => setOpenIds(allOpen ? new Set() : new Set(a.findings.map((f) => f.id)))}
                className={`${lineBtn} max-lg:h-10 max-md:flex-1 shrink-0`}>{allOpen ? 'Collapse all' : 'Expand all'}</button>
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
