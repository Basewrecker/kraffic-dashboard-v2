import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import Card from '../../../components/dashboard/Card'
import { AREAS, geoTechAuditRun as geoAuditRun, plural } from '../../../data/geoTechAudit'
import { t2, t3 } from './parts'

// Before the first audit: what it checks (the five areas), how long it takes, where the results go. The only action is
// the header's Run GEO Tech Audit.
export function EmptyAudit({ site }) {
  return (
    <Card className="p-6 max-md:p-4">
      <h2 className="text-[15px] leading-5 font-semibold text-stone-900">No GEO Tech Audit for {site.name} yet</h2>
      <p className={`mt-1 max-w-[72ch] text-[14px] leading-[22px] ${t2}`}>
        It reads the homepage, the sitemap and {geoAuditRun.pagesPlanned - 1} more pages of {site.domain}, and checks five areas:
      </p>
      <ul className="mt-4 max-w-[760px] divide-y divide-[var(--div)] border-y border-[var(--div)]">
        {AREAS.map((a) => (
          <li key={a.id} className="grid gap-x-6 py-2.5 md:grid-cols-[260px_minmax(0,1fr)]">
            <span className="text-[14px] leading-5 font-medium text-stone-900">{a.heading}</span>
            <span className={`text-[13px] leading-5 ${t2}`}>{a.about}</span>
          </li>
        ))}
      </ul>
      <p className={`mt-4 text-[13px] leading-[18px] ${t3}`}>Takes about {geoAuditRun.minutes} minutes · Results stay on this page and download as a PDF.</p>
    </Card>
  )
}

// While the audit runs: pages checked so far, the one being checked, and a bar. ?at=<n> holds it at n pages (for the
// screenshots); otherwise it moves a page every 0.7s and lands on the report (onDone).
export function RunningAudit({ site, at, onDone, previousDate }) {
  const total = geoAuditRun.pagesPlanned
  const [n, setN] = useState(at ?? 0)
  useEffect(() => {
    if (at != null) { setN(at); return }
    if (n >= total) { const t = setTimeout(onDone, 500); return () => clearTimeout(t) }
    const t = setTimeout(() => setN((x) => x + 1), 700)
    return () => clearTimeout(t)
  }, [n, at, total, onDone])
  const pages = geoAuditRun.order
  const left = Math.max(1, Math.round(((total - n) / total) * geoAuditRun.minutes))
  return (
    <Card className="p-6 max-md:p-4" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[15px] leading-5 font-semibold text-stone-900">Auditing {site.domain}</h2>
        <p className={`text-[13px] leading-[18px] tabular-nums ${t2}`}>{n} of {total} pages checked{n < total && ` · about ${plural(left, 'minute')} left`}</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--data-track)]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={n} aria-label="Pages checked">
        <div className="h-full rounded-full bg-ink transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${(n / total) * 100}%` }} />
      </div>
      <ul className="mt-4 divide-y divide-[var(--div)] border-y border-[var(--div)]">
        {pages.slice(0, Math.min(n + 1, total)).map((url, i) => {
          const done = i < n
          const path = new URL(url).pathname
          return (
            <li key={url} className="flex h-10 items-center gap-3">
              {done ? <Check size={15} className="shrink-0 text-ink" aria-hidden /> : <span className="grid h-[15px] w-[15px] shrink-0 place-items-center" aria-hidden><span className="h-2 w-2 rounded-full border border-stone-500" /></span>}
              <span className={`min-w-0 flex-1 truncate text-[14px] leading-5 ${done ? 'text-stone-900' : t2}`}>{path}</span>
              <span className={`shrink-0 text-[13px] leading-[18px] ${t3}`}>{done ? 'Checked' : 'Checking…'}</span>
            </li>
          )
        })}
      </ul>
      <p className={`mt-4 text-[13px] leading-[18px] ${t3}`}>
        You can leave this page; the report appears here when it’s done.{previousDate && ` The ${previousDate} report stays until then.`}
      </p>
    </Card>
  )
}
