import { useRef } from 'react'
import { ArrowRight, Download, Layers, RefreshCw, Sparkles } from 'lucide-react'
import { AREAS, AREA_TIME, geoTechAuditRun } from '../../../data/geoTechAudit'
import { anchor, t2, t3 } from './parts'
import { AreaIcon } from './bits'

// Starter cards. Before the first audit: one per area (what we check, how long) and "What you'll get", a 2 × 3 grid
// you can move through with the arrow keys. After the report: "Next steps", only actions the page has.
function useGridKeys(cols) {
  const ref = useRef(null)
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols(), ArrowUp: -cols() }[e.key]
    if (!step) return
    const items = [...ref.current.querySelectorAll('[data-starter]')]
    const i = items.indexOf(document.activeElement)
    if (i < 0) return
    e.preventDefault()
    items[Math.max(0, Math.min(items.length - 1, i + step))]?.focus()
  }
  return { ref, onKeyDown }
}
const columns = () => (window.matchMedia('(min-width: 1024px)').matches ? 3 : window.matchMedia('(min-width: 640px)').matches ? 2 : 1)

const CHECKS = {
  crawlability: 'Redirects, canonical links, rate limits and the XML sitemap.',
  structure: 'Breadcrumb schema, duplicated navigation, footer profile links.',
  onpage: 'Titles, meta descriptions, headings, alt text and FAQ schema.',
  social: 'Open Graph images and social card tags.',
  performance: 'Core Web Vitals and images loaded up front.',
}
const card = 'gta-rise flex min-h-[148px] flex-col rounded-2xl border border-line bg-surface p-5 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus max-md:p-4'

export function EmptyStarter({ site }) {
  const keys = useGridKeys(columns)
  return (
    <section aria-label="What the audit checks">
      <p className={`max-w-[72ch] text-[15px] leading-[22px] ${t2}`}>It reads the homepage, the sitemap and {geoTechAuditRun.pagesPlanned - 1} more pages of {site.domain}, and checks five areas.</p>
      <ul ref={keys.ref} onKeyDown={keys.onKeyDown} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {AREAS.map((a, i) => (
          <li key={a.id}>
            <div tabIndex={0} data-starter {...anchor(`starter:${a.id}`)} className={`${card} h-full`} style={{ '--i': i }}>
              <AreaIcon id={a.id} size={36} />
              <p className="mt-4 text-[15px] leading-5 font-semibold text-stone-900">{a.heading}</p>
              <p className={`mt-1 text-[13px] leading-[18px] ${t2}`}>{CHECKS[a.id]}</p>
              <p className={`mt-auto pt-3 text-[12px] leading-4 tabular-nums ${t3}`}>About {AREA_TIME[a.id]}</p>
            </div>
          </li>
        ))}
        <li>
          <div tabIndex={0} data-starter {...anchor('starter:what-you-get')} className={`${card} h-full bg-tint`} style={{ '--i': AREAS.length }}>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface text-stone-700" aria-hidden><Sparkles size={18} /></span>
            <p className="mt-4 text-[15px] leading-5 font-semibold text-stone-900">What you’ll get</p>
            <p className={`mt-1 text-[13px] leading-[18px] ${t2}`}>A health score, findings by priority with the pages and the fix, and a PDF to share.</p>
            <p className={`mt-auto pt-3 text-[12px] leading-4 tabular-nums ${t3}`}>About {geoTechAuditRun.minutes} minutes in all</p>
          </div>
        </li>
      </ul>
    </section>
  )
}

// after the report: actions that exist on this page only
export function NextSteps({ onReview, pdfHref, onPdf, onRerun, toReview }) {
  const keys = useGridKeys(columns)
  const items = [
    { id: 'review', icon: Layers, title: 'Review findings', text: toReview ? `Go through the ${toReview} open findings one card at a time.` : 'Every finding has been reviewed.', onClick: onReview },
    { id: 'pdf', icon: Download, title: 'Download PDF', text: 'The same report on A4 pages, branded for your workspace.', href: pdfHref, onClick: onPdf },
    { id: 'rerun', icon: RefreshCw, title: 'Re-run the audit', text: 'Check the pages again once fixes are live.', onClick: onRerun },
  ]
  return (
    <section aria-labelledby="next-h">
      <h2 id="next-h" className="text-[18px] leading-[26px] font-semibold text-stone-900">Next steps</h2>
      <ul ref={keys.ref} onKeyDown={keys.onKeyDown} className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => {
          const inner = (
            <>
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-tint text-stone-700" aria-hidden><it.icon size={18} /></span>
              <span className="mt-4 text-[15px] leading-5 font-semibold text-stone-900">{it.title}</span>
              <span className={`mt-1 text-[13px] leading-[18px] ${t2}`}>{it.text}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] leading-[18px] font-medium text-stone-700 group-hover:text-stone-900">Open<ArrowRight size={13} aria-hidden /></span>
            </>
          )
          const cls = `${card} group h-full hover:border-[var(--color-line-strong)]`
          return (
            <li key={it.id} {...anchor(`next:${it.id}`)}>
              {it.href ? <a href={it.href} onClick={it.onClick} data-starter className={cls}>{inner}</a> : <button type="button" onClick={it.onClick} data-starter className={`${cls} w-full`}>{inner}</button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
