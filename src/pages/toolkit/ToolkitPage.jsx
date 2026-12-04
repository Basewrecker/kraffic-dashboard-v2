import { useEffect, useState } from 'react'
import { Gauge, Globe, PenLine, Plug, Sparkles, TrendingUp } from 'lucide-react'
import Card from '../../components/dashboard/Card'
import { useToast } from '../../components/dashboard/overlays'
import { useParams } from '../../components/audit/parts'
import { useIsMobile } from '../../hooks/useMedia'
import HeaderBell from '../../notifications/NotificationsBell'
import FilterPills from '../../components/ui/FilterPills'
import { account } from '../../data/mock'
import { navigate } from '../../router'
import { SECTIONS, resultText, showN, toolkitView } from './toolkit'

// /more-tools — "Toolkit": what needs attention first, then every live tool as one table row with its latest result.
// ?mock=new (new project) | healthy (nothing needs attention) | broken (a connection that stopped working, a result
// that didn't load); default = the full demo project.
// The table follows the bold / regular formula of Sentiment, Trends and Fact Check (owner, 2026-12-04): a number is
// bold and its label regular and muted; the tool's name is medium; everything else (what it does, when, status words,
// the column headers) is regular and muted. Each icon is the tool's own sidebar icon.
const t2 = 'text-stone-600'
const t3 = 'text-stone-500'
const ICONS = { plug: Plug, globe: Globe, gauge: Gauge, 'pen-line': PenLine, 'trending-up': TrendingUp, sparkles: Sparkles }
const inkBtn = 'inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg bg-ink px-3 text-[13px] font-medium text-on-ink outline-none transition-colors duration-150 hover:bg-ink-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2'
const lineBtn = 'inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-stone-700 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus'
// a row's action: the small secondary button, the same width on every row
const rowBtn = `${lineBtn} w-[92px] px-0`
const CAT_KEY = `kraffic:toolkit:category:${account.domain}`
const readCat = () => { try { return localStorage.getItem(CAT_KEY) ?? 'all' } catch { return 'all' } }

const Tile = ({ icon }) => { const Icon = ICONS[icon]; return <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-tint text-ink" aria-hidden><Icon size={16} /></span> }

export default function ToolkitPage() {
  useEffect(() => { document.title = 'Toolkit · Auden AI' }, [])
  const q = useParams()
  const view = toolkitView(q.get('mock') ?? 'full')
  const [toastNode, toast] = useToast({ position: 'center' })
  // open a tool's page (Connect and Reconnect go to where the connection is made: toolkit.js)
  const open = (t) => (t.href ? navigate(t.href) : toast(`${t.name} isn’t designed in the mock yet`))
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-[28px] lg:leading-9">Toolkit</h1>
          <p className={`mt-1 text-[13px] leading-[18px] ${t2} lg:text-[14px] lg:leading-5`}>Tools that help AI engines find and trust {account.name}.</p>
        </div>
        {/* no page controls: the bell alone, top right */}
        <HeaderBell hairline={false} />
      </div>
      {view.attention.length > 0 && <Attention rows={view.attention} open={open} />}
      <AllTools tools={view.tools} open={open} />
      {toastNode}
    </>
  )
}

// ---- Needs attention: up to 3 rows — not connected → new findings → never run
function Attention({ rows, open }) {
  return (
    <Card className="px-5 pt-5 pb-2 max-md:px-4">
      <h2 className="text-[15px] leading-5 font-semibold text-stone-900">Needs attention</h2>
      <ul className="mt-2 divide-y divide-[var(--div)]">
        {rows.map((r) => (
          <li key={r.tool.id} className="grid min-h-12 grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 py-2 max-md:grid-cols-[32px_minmax(0,1fr)] max-md:items-start">
            <Tile icon={r.tool.icon} />
            <p className="text-[14px] leading-5 text-stone-900 max-md:pt-1.5">{r.sentence}</p>
            <button type="button" onClick={() => open(r.tool)} className={`${r.button === 'Connect' || r.button === 'Reconnect' ? inkBtn : lineBtn} max-md:col-start-2 max-md:justify-self-start`}>{r.button}</button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// A row's latest result. Numbers: each bold with its muted label, side by side with a gap (a second line when the
// column is too narrow for both); never a middle-dot string. A status word: muted, after a small dot (grey; red only
// for a broken connection). Still loading: two small skeleton bars the size of a result, never words.
function Result({ result }) {
  if (result.loading) {
    return (
      <span className="inline-flex items-center gap-4 align-middle" data-tk-loading role="status" aria-label="Loading">
        <span className="h-3 w-[88px] animate-pulse rounded bg-tint motion-reduce:animate-none" />
        <span className="h-3 w-[56px] animate-pulse rounded bg-tint motion-reduce:animate-none" />
      </span>
    )
  }
  if (result.status) {
    return (
      <span className={`inline-flex items-center gap-2 ${t3}`} data-tk-status={result.dot}>
        <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${result.dot === 'broken' ? 'bg-negative' : 'bg-stone-400'}`} />
        {result.status}
      </span>
    )
  }
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-0.5" data-tk-parts>
      {result.parts.map((p) => (
        <span key={p.label} className="whitespace-nowrap">
          <span className="font-semibold text-stone-900">{showN(p.n)}</span> <span className={t3}>{p.label}</span>
        </span>
      ))}
    </span>
  )
}

// the row opens on a click anywhere; the button is the one keyboard stop and says what it opens
function Action({ t, open }) {
  return <button type="button" onClick={(e) => { e.stopPropagation(); open(t) }} aria-label={`${t.action} ${t.name}: ${resultText(t.result)}`} className={rowBtn}>{t.action}</button>
}

// ---- All tools: category chips (saved per project) + one row per tool
function AllTools({ tools, open }) {
  const mobile = useIsMobile()
  const [cat, setCat] = useState(readCat)
  const pick = (c) => { setCat(c); try { localStorage.setItem(CAT_KEY, c) } catch { /* private mode */ } }
  const rows = tools.filter((t) => cat === 'all' || t.section === cat)
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3 max-md:px-4">
        <h2 className="text-[15px] leading-5 font-semibold text-stone-900">All tools</h2>
        {/* the shared filter pills row (as the app, #223): All with its count, the categories as plain text */}
        <div className="no-scrollbar overflow-x-auto max-md:-mx-4 max-md:w-[calc(100%+32px)] max-md:px-4">
          <FilterPills label="Category" value={cat} onChange={pick} options={[{ value: 'all', label: 'All', count: tools.length }, ...SECTIONS.map((s) => ({ value: s, label: s }))]} />
        </div>
      </div>
      {mobile ? (
        <ul className="divide-y divide-[var(--div)] border-t border-[var(--div)]">
          {rows.map((t) => (
            <li key={t.id} onClick={() => open(t)} data-tk-row={t.id} className="flex flex-col gap-2 px-4 py-3 active:bg-tint">
              <span className="flex items-center gap-3">
                <Tile icon={t.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] leading-5 font-medium text-stone-900">{t.name}</span>
                  {t.when && <span className={`block text-[13px] leading-[18px] tabular-nums ${t3}`}>{t.when}</span>}
                </span>
                <Action t={t} open={open} />
              </span>
              <span className="pl-11 text-[14px] leading-5 tabular-nums"><Result result={t.result} /></span>
            </li>
          ))}
        </ul>
      ) : (
        <table className="w-full table-fixed">
          <thead>
            <tr className={`h-9 border-y border-[var(--div)] bg-tint text-left text-[13px] leading-5 font-normal ${t3}`}>
              <th className="w-[64px] pl-5 pr-3 font-normal"><span className="sr-only">Icon</span></th>
              <th scope="col" className="w-[190px] px-3 font-normal">Tool</th>
              <th scope="col" className="px-3 font-normal">What it does</th>
              <th scope="col" className="w-[250px] px-3 font-normal">Latest result</th>
              <th scope="col" className="w-[120px] px-3 font-normal">When</th>
              <th scope="col" className="w-[124px] pl-3 pr-5 font-normal"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} onClick={() => open(t)} data-tk-row={t.id}
                className="h-14 cursor-pointer border-b border-[var(--div)] transition-colors duration-150 last:border-0 hover:bg-tint">
                <td className="pl-5 pr-3"><Tile icon={t.icon} /></td>
                <td className="truncate px-3 text-[14px] leading-5 font-medium text-stone-900">{t.name}</td>
                <td className={`truncate px-3 text-[13px] leading-[18px] font-normal ${t3}`} title={t.desc}>{t.desc}</td>
                <td className="px-3 text-[14px] leading-5 tabular-nums"><Result result={t.result} /></td>
                <td className={`truncate px-3 text-[13px] leading-[18px] tabular-nums ${t3}`}>{t.when ?? ''}</td>
                <td className="pl-3 pr-5 text-right"><Action t={t} open={open} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}
