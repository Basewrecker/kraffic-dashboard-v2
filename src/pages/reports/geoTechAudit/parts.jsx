import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, Copy } from 'lucide-react'
import ActionMenu from '../../../components/audit/ActionMenu'
import Sheet, { SheetItem } from '../../../components/ui/Sheet'
import { FINDING_STATUSES, PRIORITY, plural } from '../../../data/geoTechAudit'

// Shared pieces of the GEO Tech Audit page and its PDF view.
export const t2 = 'text-stone-600'
export const t3 = 'text-stone-500'
export const cardTitle = 'text-[15px] leading-5 font-semibold text-stone-900'
export const h3 = 'text-[14px] leading-5 font-semibold text-stone-900'
export const inkBtn = 'inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-ink px-3.5 text-small font-medium text-on-ink outline-none transition-colors duration-150 hover:bg-ink-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:opacity-60'
export const lineBtn = 'inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-small font-medium text-stone-700 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60'

// Comment anchors (for the comments layer on design/comments, wired in later): every element people may comment on
// carries data-comment-anchor="<stable id>". Ids: summary:priority · summary:area:<area> · summary:fix-first:<finding>
// · since:new|fixed|open · area:<area> · finding:<id> · finding:<id>:found · finding:<id>:why · finding:<id>:fix:<n>
// · finding:<id>:fix:<n>:code · finding:<id>:page:<pageKey> (+ :count) · finding:<id>:table:<row>:<col> ·
// passed:<id>. The header has an empty [data-comments-slot="header"] for the count button.
export const anchor = (id) => ({ 'data-comment-anchor': id })

// High · Medium · Low: Fact Check's status tokens (red / t2 / t3 text) with a 6px dot of the same tone; a hairline
// pill, no fill
// verify: the builder's "High (verify)": confirm by hand before acting
export function PriorityPill({ priority, verify = false, className = '' }) {
  const p = PRIORITY[priority]
  return (
    <span title={verify ? 'Confirm this one by hand: the crawl can’t be sure' : undefined}
      className={`inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-2 text-[12px] leading-4 font-medium ${p.text} ${className}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.dot }} aria-hidden />
      {p.label}{verify && <span className="font-normal text-stone-500">· verify</span>}
      <span className="sr-only"> priority</span>
    </span>
  )
}

// a count as the table shows it: "1,240 ms", "3 crawlers", "2 H1 tags"
export const fmtCount = (n, spec) => (n == null || !spec ? '' : spec.unit === 'ms' ? `${n.toLocaleString('en-US')} ms` : plural(n, spec.unit))
export const fmtCountShort = (n, spec) => (n == null || !spec ? '—' : spec.unit === 'ms' ? `${n.toLocaleString('en-US')} ms` : n.toLocaleString('en-US'))

// The finding's status (Open · Fixed · Ignored) as quiet text; on the row's hover or focus (group/row) it shows as a
// dropdown. Desktop: a menu under it; phones: a bottom sheet (always shows its chevron: no hover there).
export function StatusMenu({ value, onChange, title }) {
  const [sheet, setSheet] = useState(false)
  const label = FINDING_STATUSES.find((s) => s.id === value)?.label ?? 'To fix'
  const tone = value === 'fixed' ? 'text-[var(--rep-up-fg)]' : value === 'ignored' ? t3 : value === 'review' ? 'text-stone-800' : t2
  const trigger = `inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md border border-transparent px-2 text-[13px] leading-[18px] outline-none transition-colors duration-150 group-hover/row:border-line group-hover/row:bg-raised group-focus-within/row:border-line hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus max-md:border-line ${tone}`
  const inner = <>{value === 'fixed' && <Check size={14} aria-hidden />}{label}<ChevronDown size={14} className="text-stone-500 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-focus-within/row:opacity-100 max-md:opacity-100" aria-hidden /></>
  return (
    <span className="inline-flex" onClick={(e) => e.stopPropagation()}>
      <span className="hidden md:inline-flex">
        <ActionMenu label={`Status of “${title}”: ${label}`} heading="Status" className={trigger}
          items={FINDING_STATUSES.map((s) => ({ label: s.id === 'fixed' ? 'Fixed (re-run to confirm)' : s.label, checked: s.id === value, onClick: () => onChange(s.id) }))}>
          {inner}
        </ActionMenu>
      </span>
      <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-label={`Status of “${title}”: ${label}`} className={`${trigger} md:hidden`}>{inner}</button>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Status">
        {FINDING_STATUSES.map((s) => (
          <SheetItem key={s.id} active={s.id === value} onClick={() => onChange(s.id)} meta={s.id === value ? <Check size={16} className="text-ink" aria-hidden /> : null}>{s.label}</SheetItem>
        ))}
      </Sheet>
    </span>
  )
}

// a fix snippet: language label + Copy, the code in mono; long lines scroll inside the box, never the page
export function CodeBlock({ code, anchorId, print = false }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1500); return () => clearTimeout(t) }, [copied])
  const copy = () => { navigator.clipboard?.writeText(code.text).catch(() => {}); setCopied(true) }
  return (
    <div {...anchor(anchorId)} className="mt-2 min-w-0 overflow-hidden rounded-lg border border-line bg-tint">
      <div className="flex h-9 items-center justify-between gap-3 border-b border-line pl-3 pr-1">
        <span className={`text-[12px] leading-4 font-medium ${t3}`}>{code.lang}</span>
        {!print && (
          <button type="button" onClick={copy} aria-label={copied ? 'Copied' : `Copy the ${code.lang} snippet`}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] leading-4 font-medium text-stone-600 outline-none transition-colors duration-150 hover:bg-surface hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">
            {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}{copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
      <pre className={`px-3 py-2.5 font-mono text-[12.5px] leading-5 text-stone-900 ${print ? 'whitespace-pre-wrap break-words' : 'overflow-x-auto'}`}><code>{code.text}</code></pre>
    </div>
  )
}

// the affected pages: page title + path, the count (the finding's own measure), Open. Phones: stacked rows.
// limit: rows shown before "Show all n pages" (null: all, as in the PDF)
export function PagesTable({ finding: f, limit = 5, print = false }) {
  const [all, setAll] = useState(false)
  const rows = all || limit == null ? f.pages : f.pages.slice(0, limit)
  const spec = f.countSpec
  // written out in full (Tailwind only builds classes it finds in the source): screen from md, print always
  const cols = spec
    ? (print ? 'grid-cols-[minmax(0,1fr)_minmax(88px,auto)_32px]' : 'md:grid-cols-[minmax(0,1fr)_minmax(88px,auto)_32px]')
    : (print ? 'grid-cols-[minmax(0,1fr)_32px]' : 'md:grid-cols-[minmax(0,1fr)_32px]')
  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-line">
      <div className={`h-9 items-center gap-4 border-b border-line bg-tint px-3 text-[13px] leading-[18px] font-medium ${t3} ${print ? 'grid' : 'hidden md:grid'} ${cols}`}>
        <span>Page</span>{spec && <span className="text-right">{spec.label}</span>}<span className="sr-only">Open</span>
      </div>
      <ul className="divide-y divide-[var(--div)]">
        {rows.map((p) => (
          <li key={p.key} {...anchor(`finding:${f.id}:page:${p.key}`)}
            className={`grid min-h-12 grid-cols-[minmax(0,1fr)_32px] items-center gap-x-4 px-3 py-2 ${cols}`}>
            <span className="min-w-0">
              <span className="block truncate text-[14px] leading-5 text-stone-900">{p.title ?? p.path}</span>
              {p.title && <span className={`block truncate text-[13px] leading-[18px] ${t3}`}>{p.path}</span>}
              {spec && !print && <span {...anchor(`finding:${f.id}:page:${p.key}:count`)} className={`block text-[13px] leading-[18px] tabular-nums ${t2} md:hidden`}>{fmtCount(p.count, spec)}</span>}
            </span>
            {spec && <span {...anchor(`finding:${f.id}:page:${p.key}:count`)} className={`text-right text-[14px] leading-5 text-stone-900 tabular-nums ${print ? 'block' : 'hidden md:block'}`}>{fmtCountShort(p.count, spec)}</span>}
            {print ? <span /> : (
              <a href={p.url} target="_blank" rel="noopener noreferrer" title={`Open ${p.path}`}
                className="grid h-8 w-8 place-items-center justify-self-end rounded-md text-stone-500 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">
                <ArrowUpRight size={15} aria-hidden /><span className="sr-only">Open {p.path} (opens in a new tab)</span>
              </a>
            )}
          </li>
        ))}
      </ul>
      {!all && limit != null && f.pages.length > limit && (
        <button type="button" onClick={() => setAll(true)}
          className="flex h-10 w-full items-center border-t border-line px-3 text-left text-[13px] leading-[18px] font-medium text-stone-700 outline-none transition-colors duration-150 hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
          Show all {f.pages.length} pages
        </button>
      )}
    </div>
  )
}

// numbered "How to fix" steps: Fact Check's numbered circles; a step can carry a snippet
export function FixSteps({ finding: f, print = false }) {
  return (
    <ol className="mt-2 flex flex-col gap-3">
      {f.steps.map((s, i) => (
        <li key={i} {...anchor(`finding:${f.id}:fix:${i + 1}`)} className="flex min-w-0 gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-ink text-[12px] font-semibold text-ink tabular-nums" aria-hidden>{i + 1}</span>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-[14px] leading-[22px] text-stone-900"><RichText text={s.text} /></p>
            {s.code && <CodeBlock code={s.code} anchorId={`finding:${f.id}:fix:${i + 1}:code`} print={print} />}
          </div>
        </li>
      ))}
    </ol>
  )
}

// "11 pages" / "Site-wide" (a site-level check with no page list)
export const affectedLabel = (f) => (f.siteWide ? 'Site-wide' : plural(f.pages.length, 'page'))

// the builder's text marks code with backticks (`<title>`, `og:image`): those parts in mono on the tint
export function RichText({ text }) {
  return String(text ?? '').split(/(`[^`]+`)/g).map((part, i) => (part.length > 2 && part.startsWith('`') && part.endsWith('`')
    ? <code key={i} className="rounded bg-tint px-1 py-px font-mono text-[0.88em] text-stone-900">{part.slice(1, -1)}</code>
    : <span key={i}>{part}</span>))
}

// the builder's own table (redirect chains, images, Core Web Vitals scores): a plain bordered table; URLs in mono
export function ReportTable({ finding: f }) {
  const t = f.table
  return (
    <div className="mt-2 overflow-x-auto rounded-lg border border-line">
      <table className="w-full border-collapse text-left text-[13px] leading-[18px]">
        <thead><tr className="bg-tint">{t.headers.map((h) => <th key={h} scope="col" className={`h-9 px-3 font-medium ${t3}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-[var(--div)] border-t border-line">
          {t.rows.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => {
              const s = String(cell ?? '')
              return <td key={c} {...anchor(`finding:${f.id}:table:${r}:${c}`)} className="px-3 py-2 align-top text-stone-900">{/^https?:\/\/|^\//.test(s.trim()) ? <span className="break-all font-mono text-[12px]">{s}</span> : <RichText text={s} />}</td>
            })}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
