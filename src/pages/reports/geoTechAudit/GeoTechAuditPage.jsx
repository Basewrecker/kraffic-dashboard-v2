import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import ErrorBoundary from '../../../components/ui/ErrorBoundary'
import ConfirmPopover from '../../../components/prompts/ConfirmPopover'
import { useToast } from '../../../components/dashboard/overlays'
import { openDrawer, setParams, useParams } from '../../../components/audit/parts'
import { AreaSection, PassedChecks } from './Findings'
import Board from './Board'
import FindingPanel from './Panel'
import { Header, Toolbar } from './Top'
import ReviewStack from './Review'
import { EmptyStarter, NextSteps } from './Starter'
import { RunningAudit } from './States'
import { PAGE_PATH } from './Pdf'
import {
  STATUS_LABEL, areaChips, boardColumns, filterFindings, geoTechAuditRerun, geoTechAuditRun, getGeoTechAudit, groupByArea, manualStatus,
  orderFindings, reauditMoves, reviewProgress, statusOf,
} from '../../../data/geoTechAudit'
import { productName } from '../../../store/workspace'
import { linkClick } from '../../../router'

// /reports/technical-geo-audit — "GEO Tech Audit" (owner, 2026-12-02; sidebar: Optimize, after Site Audit, Beta).
// Round 3 (owner, 2026-12-02): Fact Check's header with the AI summary as its headline and a row of big stats; a
// toolbar (Board · List · Review, Filter, Ordering, the area chips); the findings as a board (To fix · In progress ·
// For review · Fixed), a card opens the finding's panel with its activity. List = round 2's sections; Review = the deck.
// States by URL: ?audit=empty | running | report (default) · &first=1 a first audit (only To fix has cards) ·
// &view=board | list | review · &finding=<id> opens a card's panel · &columns=empty shows every column's empty state ·
// &at=<n> holds the running state. The team's changes (status, assignee, comments) live in this page's state; the app
// saves them with the finding and keeps them across audits.
const STATES = ['empty', 'running', 'report']
const VIEWS = ['board', 'list', 'review']
const YOU = 'u1' // the signed-in member (Team page: Alex Morgan)
const NO_FILTERS = { areas: new Set(), priorities: new Set(), assignees: new Set(), onlyNew: false }

// the team's changes, with undo: statuses (findings and "finding|page" keys), assignees, added events
const initial = () => ({ statuses: {}, owners: {}, events: {}, past: [] })
function reducer(st, act) {
  const snap = { statuses: st.statuses, owners: st.owners, events: st.events }
  const addEvent = (events, id, e) => ({ ...events, [id]: [...(events[id] ?? []), e] })
  switch (act.type) {
    case 'status': return { ...st, statuses: { ...st.statuses, [act.key]: act.status }, events: act.event ? addEvent(st.events, act.key, act.event) : st.events, past: [...st.past, snap] }
    case 'owner': return { ...st, owners: { ...st.owners, [act.id]: act.owner }, events: addEvent(st.events, act.id, act.event), past: [...st.past, snap] }
    case 'comment': return { ...st, events: addEvent(st.events, act.id, act.event), past: [...st.past, snap] }
    case 'reaudit': {
      let events = st.events
      for (const [id, e] of Object.entries(act.events)) events = addEvent(events, id, e)
      return { ...st, statuses: { ...st.statuses, ...act.patch }, events, past: [...st.past, snap] }
    }
    case 'reset': return initial()
    case 'undo': { const last = st.past.at(-1); return last ? { ...st, ...last, past: st.past.slice(0, -1) } : st }
    default: return st
  }
}

export default function GeoTechAuditPage() {
  const q = useParams()
  const state = STATES.includes(q.get('audit')) ? q.get('audit') : 'report'
  const first = q.get('first') === '1'
  const a = useMemo(() => getGeoTechAudit(first), [first])
  useEffect(() => { document.title = `GEO Tech Audit · ${productName()}` }, [])
  const [toastNode, toast] = useToast({ position: 'center' })
  const [confirm, setConfirm] = useState(null)
  const [team, dispatch] = useReducer(reducer, undefined, initial)
  useEffect(() => { dispatch({ type: 'reset' }) }, [first])
  const [justConfirmed, setJustConfirmed] = useState(new Set())

  const run = () => setParams({ audit: 'running', at: null, finding: null, rerun: state === 'report' ? '1' : null }, { push: true })
  // the re-audit lands: For review findings it no longer finds move to Fixed (the check pops), the rest go back to To fix
  const done = useCallback(() => {
    if (new URLSearchParams(window.location.search).get('rerun')) {
      const statuses = Object.fromEntries(a.findings.map((f) => [f.id, team.statuses[f.id] ?? f.status]))
      const r = reauditMoves(a.findings, statuses, geoTechAuditRerun.noLongerFound, geoTechAuditRerun.at)
      dispatch({ type: 'reaudit', patch: r.patch, events: r.events })
      setJustConfirmed(new Set(Object.keys(r.patch).filter((id) => r.patch[id] === 'fixed')))
    }
    setParams({ audit: null, at: null, rerun: null })
    toast('GEO Tech Audit finished')
  }, [toast, a, team.statuses])
  const at = q.get('at') != null ? Math.max(0, Math.min(geoTechAuditRun.pagesPlanned, Number(q.get('at')) || 0)) : null
  const pdf = `${PAGE_PATH}/pdf${first ? '?first=1' : ''}`

  return (
    <>
      <Header a={a} state={state} statuses={team.statuses} first={state === 'report'} onRun={run} onRerun={(el) => setConfirm(el)} pdf={pdf} />
      {state === 'empty' ? <EmptyStarter site={a.site} />
        : state === 'running' ? <RunningAudit site={a.site} at={at} onDone={done} previousDate={q.get('rerun') ? a.date : null} />
          : (
            <ErrorBoundary resetKey={first ? 'first' : 'report'} name="GEO Tech Audit">
              <Report key={first ? 'first' : 'report'} a={a} q={q} team={team} dispatch={dispatch} toast={toast} pdf={pdf} justConfirmed={justConfirmed}
                onRerun={(el) => setConfirm(el)} />
            </ErrorBoundary>
          )}
      {confirm && (
        <ConfirmPopover anchor={confirm} title="Re-run the GEO Tech Audit?" confirmLabel="Re-run"
          body={`It reads ${a.pagesSampled} pages again and takes about ${geoTechAuditRun.minutes} minutes. Findings it no longer finds move to Fixed.`}
          onConfirm={() => { setConfirm(null); run() }} onCancel={() => setConfirm(null)} />
      )}
      {toastNode}
    </>
  )
}

function Report({ a, q, team, dispatch, toast, pdf, justConfirmed, onRerun }) {
  const view = VIEWS.includes(q.get('view')) ? q.get('view') : 'board'
  const setView = (v) => setParams({ view: v === 'board' ? null : v })
  const [filters, setFilters] = useState(NO_FILTERS)
  const [ordering, setOrdering] = useState('priority')
  const [openIds, setOpenIds] = useState(() => new Set())
  const [passedOpen, setPassedOpen] = useState(q.get('passed') === '1')
  const [live, setLive] = useState('')
  const [firstLoad, setFirstLoad] = useState(true)
  useEffect(() => { const t = setTimeout(() => setFirstLoad(false), 2400); return () => clearTimeout(t) }, [])

  const statusFor = (f) => team.statuses[f.id] ?? statusOf(f)
  const ownerOf = (f) => (f.id in team.owners ? team.owners[f.id] : f.owner)
  const eventsFor = (f) => [...(f.events ?? []), ...(team.events[f.id] ?? [])]
  const statuses = Object.fromEntries([...a.findings, ...a.resolved].map((f) => [f.id, statusFor(f)]))
  const now = () => new Date().toISOString()
  const undo = { label: 'Undo', onClick: () => dispatch({ type: 'undo' }) }

  const setStatus = (f, to) => {
    const from = statusFor(f), next = manualStatus(to)
    if (from === next) return
    dispatch({ type: 'status', key: f.id, status: next, event: { type: 'status', at: now(), by: YOU, from, to: next } })
    const msg = to === 'fixed' ? `Moved to For review · re-run to confirm` : `Moved to ${STATUS_LABEL[next]}`
    setLive(`${f.title}: ${msg}`)
    toast(`${msg} · ${f.title}`, { action: undo, duration: 5000 })
  }
  const setOwner = (f, o) => {
    dispatch({ type: 'owner', id: f.id, owner: o, event: { type: 'assigned', at: now(), by: YOU, to: o } })
    toast(o ? 'Assigned' : 'Unassigned', { action: undo })
  }
  const addComment = (f, text) => dispatch({ type: 'comment', id: f.id, event: { type: 'comment', at: now(), by: YOU, text } })
  const setPageStatus = (key, s, p) => { dispatch({ type: 'status', key, status: manualStatus(s) }); toast(`${s === 'fixed' ? 'Marked fixed' : s === 'ignored' ? 'Ignored' : 'Reopened'} · ${p?.title ?? p?.path ?? ''}`, { action: undo, duration: 5000 }) }

  // filters and ordering apply to every view; the confirmed fixes (Fixed column) are filtered alike
  const ctx = { assigneeOf: ownerOf, isNew: a.isNew }
  const shownFindings = orderFindings(filterFindings(a.findings, filters, ctx), ordering)
  const shownResolved = filterFindings(a.resolved, filters, ctx)
  const empty = q.get('columns') === 'empty'
  const cols = boardColumns(empty ? [] : [...shownFindings, ...shownResolved], statuses)
  const chips = areaChips(a.findings, a.history, statuses)
  const progress = reviewProgress(a.findings, statuses)
  const toReview = progress.total - progress.reviewed

  return (
    <div className={`flex flex-col gap-6 ${firstLoad ? 'gta-first' : ''}`}>
      <Toolbar view={view} setView={setView} filters={filters} setFilters={setFilters} ordering={ordering} setOrdering={setOrdering} chips={chips} />
      <p className="sr-only" aria-live="polite">{live}</p>

      {view === 'board' && (
        <Board cols={cols} statusFor={statusFor} ownerOf={ownerOf} isNew={a.isNew} justConfirmed={justConfirmed}
          onMove={(id, to) => setStatus([...a.findings, ...a.resolved].find((f) => f.id === id), to)} onOpen={(id) => openDrawer('finding', id)} announce={setLive} />
      )}
      {view === 'list' && (
        <div className="flex flex-col gap-8">
          {groupByArea(shownFindings).filter((g) => g.findings.length).map((g) => (
            <AreaSection key={g.id} group={g} openIds={openIds} toggle={(id) => setOpenIds((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })}
              statusOf={(id) => statuses[id]} setStatus={(id, s, f) => setStatus(f, s)}
              pageStatus={(key) => team.statuses[key] ?? 'todo'} setPageStatus={setPageStatus}
              owners={Object.fromEntries(a.findings.map((f) => [f.id, ownerOf(f)]))} setOwner={(id, o) => setOwner(a.findings.find((f) => f.id === id), o)} isNew={a.isNew} domain={a.site.domain} />
          ))}
          {!shownFindings.length && <p className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-[14px] text-stone-600">No findings match these filters.</p>}
        </div>
      )}
      {view === 'review' && (
        <ReviewStack a={{ ...a, findings: shownFindings }} statuses={statuses} setStatus={(id, s, f) => setStatus(f, s)} future={{}} setFuture={() => {}}
          onDone={() => setView('board')} domain={a.site.domain} />
      )}

      {view !== 'review' && (
        <>
          <PassedChecks passed={a.passed} checksRun={a.checksRun} open={passedOpen} setOpen={setPassedOpen} />
          <NextSteps toReview={toReview} onReview={() => setView('review')} pdfHref={pdf} onPdf={linkClick(pdf)} onRerun={(e) => onRerun(e.currentTarget)} />
        </>
      )}
      <FindingPanel cards={[...a.findings, ...a.resolved]} statusFor={statusFor} ownerOf={ownerOf} setStatus={setStatus} setOwner={setOwner}
        eventsFor={eventsFor} addComment={addComment} isNew={a.isNew} domain={a.site.domain} />
    </div>
  )
}
