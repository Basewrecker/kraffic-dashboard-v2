import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Printer } from 'lucide-react'
import SiteLogo from '../../../components/ui/SiteLogo'
import Summary from './Summary'

import { FixSteps, PagesTable, PriorityPill, ReportTable, RichText, affectedLabel, anchor, h3, inkBtn, t2, t3 } from './parts'
import { useParams } from '../../../components/audit/parts'
import { AREA, getGeoTechAudit, plural } from '../../../data/geoTechAudit'
import { agency } from '../../../store/workspace'
import { linkClick } from '../../../router'
import { scaled, uiScale } from '@/lib/ui-scale'

// /reports/technical-geo-audit/pdf — the GEO Tech Audit as a printable document: the report's structure (summary,
// since last audit, findings by area, passed checks) with every finding open, on A4 sheets branded with the
// workspace's own logo and name (the agency's, from the workspace; never the product's mark). Light only (it's paper).
// On screen: a toolbar (back, Print or save as PDF) over the sheets; printing drops the toolbar and puts one sheet per
// page. ?first=1: the first audit. The blocks are measured once (after the fonts load) and packed onto pages; a
// heading stays with what follows it. The print's file name comes from the tab title: "GEO Tech Audit — <brand>".
export const PAGE_PATH = '/reports/technical-geo-audit'
const A4 = { w: 794, h: 1123 } // px at 96 dpi
const PAD = 48
const FOOT = 36
const GAP = 16

export default function GeoTechAuditPdf() {
  const q = useParams()
  const first = q.get('first') === '1'
  const a = useMemo(() => getGeoTechAudit(first), [first])
  const site = a.site
  const ws = agency
  useEffect(() => { document.title = `GEO Tech Audit — ${site.name}` }, [site.name])
  // paper is light: the page switches to the light theme while it's open
  useEffect(() => {
    const html = document.documentElement
    const was = html.getAttribute('data-theme')
    html.setAttribute('data-theme', 'light')
    return () => { if (was) html.setAttribute('data-theme', was); else html.removeAttribute('data-theme') }
  }, [])

  const blocks = useMemo(() => buildBlocks(a, site, ws), [a, site, ws])
  const measure = useRef(null)
  const [pages, setPages] = useState(null)
  useLayoutEffect(() => {
    let live = true
    const pack = () => {
      if (!live || !measure.current) return
      const hs = [...measure.current.children].map((el) => el.getBoundingClientRect().height)
      const room = (A4.h - PAD * 2 - FOOT) * uiScale()
      const gap = GAP * uiScale()
      const out = [[]]
      let used = 0
      blocks.forEach((b, i) => {
        // a heading moves with what follows it (a chain: Findings → the area → its first finding's head)
        let need = hs[i]
        for (let j = i; blocks[j]?.keepWithNext && hs[j + 1] != null; j++) need += gap + hs[j + 1]
        if (used && used + gap + need > room) { out.push([]); used = 0 }
        out.at(-1).push(i)
        used = (used ? used + gap : 0) + hs[i]
      })
      setPages(out)
    }
    ;(document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(pack))
    return () => { live = false }
  }, [blocks])

  const sheet = { width: scaled(A4.w), height: scaled(A4.h), padding: `${scaled(PAD)} ${scaled(PAD)} 0` }
  const footer = (n, of) => (
    <div className={`absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-line text-[12px] leading-4 ${t3}`} style={{ height: scaled(FOOT), margin: `0 ${scaled(PAD)} ${scaled(PAD / 2)}` }}>
      <span>{ws.name} · GEO Tech Audit · {site.name}</span>
      <span className="tabular-nums">Page {n} of {of}</span>
    </div>
  )

  return (
    <div className="pdf-view min-h-screen bg-page text-stone-900">
      <style>{`@page { size: A4; margin: 0 } @media print { .pdf-view { background: var(--color-surface) } .pdf-sheet { margin: 0 !important; border: 0 !important; box-shadow: none !important; break-after: page; } .pdf-bar { display: none !important } }`}</style>
      <div className="pdf-bar sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-6">
        <a href={`${PAGE_PATH}${first ? '?first=1' : ''}`} onClick={linkClick(`${PAGE_PATH}${first ? '?first=1' : ''}`)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[14px] leading-5 font-medium text-stone-700 outline-none hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">
          <ArrowLeft size={16} aria-hidden />GEO Tech Audit
        </a>
        <span className={`hidden text-[13px] leading-[18px] tabular-nums md:block ${t2}`}>{pages ? plural(pages.length, 'page') : 'Laying out…'} · A4</span>
        <button type="button" onClick={() => window.print()} className={inkBtn}><Printer size={14} aria-hidden />Print or save as PDF</button>
      </div>

      {/* the measuring column: same width as a sheet's content, off screen */}
      <div ref={measure} aria-hidden className="pointer-events-none invisible absolute left-0 top-0" style={{ width: scaled(A4.w - PAD * 2) }}>
        {blocks.map((b) => <div key={b.key}>{b.node}</div>)}
      </div>

      <div className="flex flex-col items-center gap-6 overflow-x-auto px-4 py-8">
        {pages?.map((list, pi) => (
          <section key={pi} className="pdf-sheet relative shrink-0 overflow-hidden rounded-sm border border-line bg-surface" style={sheet} aria-label={`Page ${pi + 1}`}>
            <div className="flex flex-col" style={{ gap: scaled(GAP) }}>
              {list.map((i) => <div key={blocks[i].key}>{blocks[i].node}</div>)}
            </div>
            {footer(pi + 1, pages.length)}
          </section>
        ))}
      </div>
    </div>
  )
}

// the document, as blocks that can't be split across a page
function buildBlocks(a, site, ws) {
  const blocks = []
  const add = (key, node, keepWithNext = false) => blocks.push({ key, node, keepWithNext })
  add('cover', (
    <div>
      <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
        <span className="flex items-center gap-2.5">
          <SiteLogo domain={ws.domain} name={ws.name} className="h-8 w-8 rounded-lg" />
          <span className="text-[15px] leading-5 font-semibold text-stone-900">{ws.name}</span>
        </span>
        <span className={`text-[13px] leading-[18px] tabular-nums ${t3}`}>Prepared for {site.name}</span>
      </div>
      <h1 className="mt-8 text-h1 text-stone-900">GEO Tech Audit</h1>
      <p className="mt-1 text-body text-stone-600">Crawlability, site structure, on-page metadata, social sharing and performance for {site.name}</p>
      <p className={`mt-1 text-[13px] leading-[18px] tabular-nums ${t3}`}>Audited {a.date} · {a.pagesSampled} pages sampled · {site.domain}</p>
    </div>
  ))
  add('summary', <Summary a={a} statuses={{}} go={() => {}} print />)
  add('findings-h', (
    <div className="pt-2">
      <h2 className="text-title text-stone-900">Findings</h2>
      <p className={`text-[13px] leading-[18px] ${t2}`}>By area, numbered as on the page.</p>
    </div>
  ), true)
  for (const g of a.areas) {
    add(`area-${g.id}`, (
      <div {...anchor(`area:${g.id}`)} className="border-t border-[var(--color-line-strong)] pt-4">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[16px] leading-6 font-semibold text-stone-900">{g.heading}</h2>
          <span className={`text-[13px] leading-[18px] tabular-nums ${t3}`}>{g.findings.length ? plural(g.findings.length, 'finding') : 'No findings'}</span>
        </div>
        <p className={`text-[13px] leading-[18px] ${t2}`}>{g.about}</p>
      </div>
    ), true)
    // a finding in parts that can fall on different sheets: its head with What we found (kept with the next part),
    // the tables, Why it matters, How to fix; indented under the number
    const part = (node) => <div className="pl-9">{node}</div>
    for (const f of g.findings) {
      add(`f-${f.id}`, (
        <div {...anchor(`finding:${f.id}`)} className="border-t border-line pt-4">
          <div className="flex items-start gap-3">
            <span className={`w-6 shrink-0 pt-px text-[13px] leading-5 tabular-nums ${t3}`}>{f.n}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[15px] leading-[22px] font-semibold text-stone-900">{f.title}</h3>
                <PriorityPill priority={f.priority} verify={f.verify} />
              </div>
              <p className={`text-[13px] leading-[18px] ${t3}`}>{AREA[f.area].short} · {affectedLabel(f)}{a.isNew(f.id) ? ' · New' : ''}</p>
              <h4 className={`mt-3 ${h3}`}>What we found</h4>
              {f.found.map((x, i) => <p key={i} {...anchor(`finding:${f.id}:found`)} className="mt-1 text-[14px] leading-[22px] text-stone-700"><RichText text={x} /></p>)}
            </div>
          </div>
        </div>
      ), true)
      if (f.table) add(`f-${f.id}-table`, part(<><h4 className={h3}>Details</h4><ReportTable finding={f} /></>))
      if (f.pages.length) add(`f-${f.id}-pages`, part(<><h4 className={h3}>{f.pages.every((x) => !x.sampled) ? 'Addresses' : 'Affected pages'} · {f.pages.length}</h4><PagesTable finding={f} limit={null} print /></>))
      add(`f-${f.id}-why`, part(<><h4 className={h3}>Why it matters</h4><p {...anchor(`finding:${f.id}:why`)} className="mt-1 text-[14px] leading-[22px] text-stone-700"><RichText text={f.why} /></p></>))
      add(`f-${f.id}-fix`, part(<><h4 className={h3}>How to fix</h4><FixSteps finding={f} print /></>))
    }
  }
  add('passed', (
    <div className="border-t border-[var(--color-line-strong)] pt-4">
      <h2 className="text-[16px] leading-6 font-semibold text-stone-900">Passed checks</h2>
      <p className={`text-[13px] leading-[18px] ${t2}`}>{plural(a.passed.length, 'check')} with nothing to fix</p>
      <ul className="mt-2 divide-y divide-[var(--div)] border-y border-[var(--div)]">
        {a.passed.map((p) => (
          <li key={p.id} {...anchor(`passed:${p.id}`)} className="grid grid-cols-[16px_minmax(0,1fr)_160px] gap-x-3 py-2">
            <Check size={14} className="mt-0.5 text-ink" aria-hidden />
            <span className="min-w-0"><span className="block text-[13px] leading-[18px] text-stone-900">{p.title}</span><span className={`block text-[12px] leading-4 ${t2}`}>{p.detail}</span></span>
            <span className={`text-[12px] leading-[18px] ${t3}`}>{AREA[p.area].short}</span>
          </li>
        ))}
      </ul>
    </div>
  ))
  return blocks
}
