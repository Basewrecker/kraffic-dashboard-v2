import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Bell, Download, Layers, List, RefreshCw } from 'lucide-react'
import ErrorBoundary from '../../../components/ui/ErrorBoundary'
import BetaTag from '../../../components/ui/BetaTag'
import ConfirmPopover from '../../../components/prompts/ConfirmPopover'
import { Seg } from '../../../components/ui/motion'
import { useToast } from '../../../components/dashboard/overlays'
import { setParams, useParams } from '../../../components/audit/parts'
import { UnreadPill, useNotificationsEntry } from '../../../notifications/Notifications'
import { AreaSection, JumpMenu, PassedChecks, findingDomId } from './Findings'
import { AiSummary, AreaNav, AreaTable, FixFirst, Hero } from './Overview'
import ReviewStack from './Review'
import { EmptyStarter, NextSteps } from './Starter'
import { RunningAudit } from './States'
import { PAGE_PATH } from './Pdf'
import { inkBtn, lineBtn, t2, t3 } from './parts'
import { geoTechAuditRun, getGeoTechAudit, initialReview, reviewOrder, reviewProgress, reviewReducer } from '../../../data/geoTechAudit'
import { productName } from '../../../store/workspace'
import { linkClick } from '../../../router'

// /reports/technical-geo-audit — "GEO Tech Audit" (owner, 2026-12-02; sidebar: Optimize, after Site Audit, Beta). The
// app's page is components/mock/pages/reports/TechnicalGeoAuditPage.jsx over lib/technical-geo-audit.js; this is the
// redesign (round 2), on the same report shape plus the EXT fields in data/geoTechAudit.js.
// States by URL: ?audit=empty | running | report (default) · &first=1 a first audit · &open=<finding id> opens one and
// scrolls to it · &at=<n> holds the running state · &passed=1 opens Passed checks · &view=stack the review deck.
// Status changes (finding and page), owners and "ignore in future audits" live in this page's state (the app saves
// them); every status change can be undone from its toast.
const STATES = ['empty', 'running', 'report']

export default function GeoTechAuditPage() {
  const q = useParams()
  const state = STATES.includes(q.get('audit')) ? q.get('audit') : 'report'
  const first = q.get('first') === '1'
  const a = useMemo(() => getGeoTechAudit(first), [first])
  useEffect(() => { document.title = `GEO Tech Audit · ${productName()}` }, [])
  const [toastNode, toast] = useToast({ position: 'center' })
  const [confirm, setConfirm] = useState(null)

  const run = () => setParams({ audit: 'running', at: null, open: null, view: null, rerun: state === 'report' ? '1' : null }, { push: true })
  const done = useCallback(() => { setParams({ audit: null, at: null, rerun: null }); toast('GEO Tech Audit finished') }, [toast])
  const at = q.get('at') != null ? Math.max(0, Math.min(geoTechAuditRun.pagesPlanned, Number(q.get('at')) || 0)) : null
  const pdf = `${PAGE_PATH}/pdf${first ? '?first=1' : ''}`
  const askRerun = (el) => setConfirm(el)

  return (
    <>
      <Header a={a} state={state} onRun={run} onRerun={askRerun} pdf={pdf} />
      {state === 'empty' ? <EmptyStarter site={a.site} />
        : state === 'running' ? <RunningAudit site={a.site} at={at} onDone={done} previousDate={q.get('rerun') ? a.date : null} />
          : (
            <ErrorBoundary resetKey={first ? 'first' : 'report'} name="GEO Tech Audit">
              <Report a={a} q={q} toast={toast} first={first} pdf={pdf} onRerun={askRerun} />
            </ErrorBoundary>
          )}
      {confirm && (
        <ConfirmPopover anchor={confirm} title="Re-run the GEO Tech Audit?" confirmLabel="Re-run"
          body={`It reads ${a.pagesSampled} pages again and takes about ${geoTechAuditRun.minutes} minutes. This report stays until the new one is ready.`}
          onConfirm={() => { setConfirm(null); run() }} onCancel={() => setConfirm(null)} />
      )}
      {toastNode}
    </>
  )
}

// the notification card's bell, at the header's right end after a hairline (the app's NotificationsBell)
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
function Header({ a, state, onRun, onRerun, pdf }) {
  const report = state === 'report'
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
            <button type="button" onClick={(e) => onRerun(e.currentTarget)} aria-haspopup="dialog" className={`${lineBtn} max-lg:h-10 max-lg:flex-1`}><RefreshCw size={14} aria-hidden />Re-run</button>
            <a href={pdf} onClick={linkClick(pdf)} className={`${lineBtn} max-lg:h-10 max-lg:flex-1`}><Download size={14} aria-hidden />Download PDF</a>
          </>
        )}
        <span className="max-lg:absolute max-lg:right-0 max-lg:top-0"><HeaderBell /></span>
      </div>
    </div>
  )
}

const STATUS_WORD = { fixed: 'Marked fixed', ignored: 'Ignored', open: 'Reopened' }

function Report({ a, q, toast, first, pdf, onRerun }) {
  const [review, dispatch] = useReducer(reviewReducer, undefined, initialReview)
  const statuses = review.statuses
  const [owners, setOwners] = useState(() => Object.fromEntries(a.findings.map((f) => [f.id, f.owner])))
  const [future, setFutureMap] = useState({})
  const [openIds, setOpenIds] = useState(() => new Set(q.get('open') ? [q.get('open')] : []))
  const [passedOpen, setPassedOpen] = useState(q.get('passed') === '1')
  const view = q.get('view') === 'stack' ? 'stack' : 'list'
  const setView = (v) => setParams({ view: v === 'stack' ? 'stack' : null })
  // the first-load motion runs once: the class comes off after it
  const [firstLoad, setFirstLoad] = useState(true)
  useEffect(() => { const t = setTimeout(() => setFirstLoad(false), 2600); return () => clearTimeout(t) }, [])

  const findingStatus = (id) => statuses[id] ?? 'open'
  const setStatus = (key, s, f, page) => {
    dispatch({ type: 'set', key, status: s })
    const what = page ? (page.title ?? page.path) : f?.title
    toast(`${STATUS_WORD[s]}${what ? ` · ${what}` : ''}`, { action: { label: 'Undo', onClick: () => dispatch({ type: 'undo' }) }, duration: 5000 })
  }
  const toggle = (id) => setOpenIds((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })
  const allOpen = a.findings.every((f) => openIds.has(f.id))
  const go = (domId, findingId) => {
    if (view === 'stack' && domId.startsWith('finding-')) setView('list')
    if (findingId) setOpenIds((prev) => new Set(prev).add(findingId))
    if (domId === 'passed') setPassedOpen(true)
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(domId)?.scrollIntoView({ block: 'start' })))
  }
  const opened = useRef(null)
  const openParam = q.get('open')
  useEffect(() => {
    if (!openParam || opened.current === openParam) return
    setOpenIds((prev) => new Set(prev).add(openParam))
    const t = setTimeout(() => { opened.current = openParam; document.getElementById(findingDomId(openParam))?.scrollIntoView({ block: 'start' }) }, 160)
    return () => clearTimeout(t)
  }, [openParam])
  // review mode: the card in front (the side nav follows its area) and the card an area jump brings forward
  const [stackCur, setStackCur] = useState(null)
  const [pinned, setPinned] = useState(null)
  const goArea = (domId) => {
    if (view !== 'stack' || !domId.startsWith('area-')) return go(domId)
    const area = domId.slice(5)
    const next = reviewOrder(a.findings).find((f) => f.area === area && (statuses[f.id] ?? 'open') === 'open')
    if (next) { setPinned(next.id); requestAnimationFrame(() => document.getElementById('findings')?.scrollIntoView({ block: 'start' })) }
    else toast(`Nothing left to review in ${a.areas.find((g) => g.id === area)?.short ?? 'this area'}`)
  }
  const progress = reviewProgress(a.findings, statuses)
  const toReview = progress.total - progress.reviewed

  // the floating toolbar shows while the findings are on screen
  const region = useRef(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '-30% 0px -30% 0px' })
    if (region.current) io.observe(region.current)
    return () => io.disconnect()
  }, [])

  return (
    // pb-24: room under the last content for the floating toolbar, so it never covers anything
    <div className={`flex flex-col gap-8 pb-24 ${firstLoad ? 'gta-first' : ''}`}>
      <AiSummary a={a} first={firstLoad} />
      <Hero a={a} statuses={statuses} first={firstLoad} />
      <FixFirst a={a} statuses={statuses} go={go} />
      <AreaTable a={a} statuses={statuses} go={go} />

      <div ref={region} className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block"><AreaNav a={a} statuses={statuses} go={goArea} stackArea={view === 'stack' ? stackCur?.area ?? null : null} /></aside>
        <div className="flex min-w-0 flex-col gap-8">
          <div id="findings" className="flex scroll-mt-20 flex-col gap-3 md:flex-row md:items-end md:justify-between lg:scroll-mt-6">
            <div>
              <h2 className="text-[18px] leading-[26px] font-semibold text-stone-900">Findings</h2>
              <p className={`text-[14px] leading-5 ${t2}`}>{view === 'stack' ? 'One at a time, High first.' : 'By area, numbered as in the PDF.'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <JumpMenu areas={a.areas} go={goArea} passedCount={a.passed.length} />
              {view === 'list' && <button type="button" onClick={() => setOpenIds(allOpen ? new Set() : new Set(a.findings.map((f) => f.id)))} className={`${lineBtn} shrink-0 max-lg:h-10 max-md:flex-1`}>{allOpen ? 'Collapse all' : 'Expand all'}</button>}
              {view === 'list' && toReview > 0 && <button type="button" onClick={() => setView('stack')} className={`${inkBtn} shrink-0 max-lg:h-10 max-md:flex-1`}><Layers size={14} aria-hidden />Review findings</button>}
            </div>
          </div>
          {view === 'stack' ? (
            <ReviewStack a={a} statuses={statuses} setStatus={(id, s, f) => setStatus(id, s, f)} future={future} setFuture={(id, on) => setFutureMap((m) => ({ ...m, [id]: on }))}
              onDone={() => setView('list')} domain={a.site.domain} pinned={pinned} onCurrent={setStackCur} />
          ) : a.areas.map((g) => (
            <AreaSection key={g.id} group={g} openIds={openIds} toggle={toggle} statusOf={findingStatus} setStatus={(id, s, f) => setStatus(id, s, f)}
              pageStatus={(key) => statuses[key] ?? 'open'} setPageStatus={(key, s, p) => setStatus(key, s, null, p)}
              owners={owners} setOwner={(id, o) => setOwners((m) => ({ ...m, [id]: o }))} isNew={a.isNew} domain={a.site.domain} />
          ))}
          {view === 'list' && <PassedChecks passed={a.passed} checksRun={a.checksRun} open={passedOpen} setOpen={setPassedOpen} />}
        </div>
      </div>

      {/* Next steps: not in review mode (you're already reviewing) */}
      {view === 'list' && <NextSteps toReview={toReview} onReview={() => { setView('stack'); go('findings') }} pdfHref={pdf} onPdf={linkClick(pdf)} onRerun={(e) => onRerun(e.currentTarget)} />}

      {/* the floating toolbar: Stacked / List */}
      <div className={`pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center transition-[opacity,transform] duration-200 ${inView ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-line bg-raised py-1.5 pl-3 pr-1.5 shadow-[0_8px_24px_rgb(0_0_0_/_0.12)]" {...{ 'data-floating-toolbar': '' }}>
          <span className={`text-[13px] leading-[18px] tabular-nums ${t2}`}><b className="font-semibold text-stone-900">{toReview}</b> open</span>
          <Seg label="View" value={view} onChange={setView} size="sm" options={[{ value: 'stack', label: <span className="inline-flex items-center gap-1.5"><Layers size={13} aria-hidden />Stacked</span> }, { value: 'list', label: <span className="inline-flex items-center gap-1.5"><List size={13} aria-hidden />List</span> }]} />
        </div>
      </div>
    </div>
  )
}

