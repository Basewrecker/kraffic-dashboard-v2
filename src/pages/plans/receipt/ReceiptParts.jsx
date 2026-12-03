import { Ban, Check, CreditCard, FileText, Landmark, Mail, Undo2, X } from 'lucide-react'
import Logo from '../../../components/ui/Logo'
import { NetworkLogo } from '../../../billing/CardArt'
import { minus } from '../../../billing/receipt.js'
import { T, TierMark } from '../BillingParts'

// The receipt's pieces (owner, 2026-12-03), shared by the Billing drawer (BillingInvoices.jsx) and the PDF page
// (ReceiptPdf.jsx), so both read the same. Each takes the receipt billing/receipt.js builds; none works anything out.
// Type: the Billing page's tokens (BillingParts T): the amount is the one big number (40/44 semibold), labels are
// muted 13/18, values 14/20, every number tabular.
export const SEC = 'text-[13px] leading-[18px] font-medium text-stone-500' // a section's label (T.head)

// the seller: the workspace's own logo and name (Auden AI on the Auden host; a white-label workspace shows its own)
export const Seller = ({ name, size = 24 }) => (
  <span className="flex min-w-0 items-center gap-2.5">
    <Logo size={size} />
    <span className="truncate text-[15px] leading-[22px] font-semibold tracking-[-0.01em] text-stone-900">{name}</span>
  </span>
)

// the amount, big; what happened to it, muted, under it
export function Hero({ r, action = null, className = '' }) {
  const h = r.hero
  const tone = h.tone === 'red' ? 'text-negative' : h.tone === 'muted' ? 'text-stone-500' : 'text-stone-900'
  return (
    <section aria-label={h.label} data-receipt-hero={r.status} className={className}>
      <p className={T.cap}>{h.label}</p>
      <p className={`mt-1 text-kpi font-semibold tabular-nums ${tone} ${h.struck ? 'line-through decoration-stone-400' : ''}`}>{h.amount}</p>
      <p className="mt-2 text-[14px] leading-5 text-stone-600 tabular-nums text-pretty">{h.sub}</p>
      {h.note && <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums text-pretty">{h.note}</p>}
      {action && <div className="mt-4">{action}</div>}
    </section>
  )
}

// From / Billed to: two columns; a party with no lines isn't drawn, a line we don't have isn't either
function Party({ label, lines }) {
  if (!lines.length) return null
  return (
    <div className="min-w-0">
      <h3 className={SEC}>{label}</h3>
      <div className="mt-2 flex flex-col gap-0.5">
        {lines.map((l) => (
          <p key={l.text} className={l.strong ? 'text-[14px] leading-5 font-semibold text-stone-900' : `text-[13px] leading-5 text-stone-600 tabular-nums ${l.pre ? 'whitespace-pre-line' : ''} ${l.email ? 'break-all' : ''}`}>{l.text}</p>
        ))}
      </div>
    </div>
  )
}
export const Parties = ({ r, className = '' }) => (r.from.length || r.to.length ? (
  <section data-receipt-parties className={`grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 ${className}`}>
    <Party label="From" lines={r.from} />
    <Party label="Billed to" lines={r.to} />
  </section>
) : null)

// the line items, then the totals under the amount column
const COLS = 'grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(5.5rem,auto)] gap-x-4'
export function Items({ r, className = '' }) {
  return (
    <section data-receipt-items className={className}>
      <div role="table" aria-label="Line items">
        <div role="row" className={`${COLS} border-b border-line pb-2.5 ${SEC}`}>
          <span role="columnheader">Description</span><span role="columnheader" className="text-right">Qty</span><span role="columnheader" className="text-right">Amount</span>
        </div>
        {r.items.map((it) => {
          const credit = it.kind === 'credit'
          return (
            <div key={it.key} role="row" data-receipt-line={it.kind} className={`${COLS} items-start border-b border-[var(--div)] py-3.5 text-[14px] leading-5 tabular-nums ${credit ? 'text-stone-500' : 'text-stone-900'}`}>
              <span role="cell" className="min-w-0">
                <span className="flex min-w-0 items-center gap-2">
                  {!credit && <TierMark planId={it.plan} />}
                  <span className={`min-w-0 ${credit ? '' : 'font-medium'}`}>{it.name}{credit && it.period ? `, ${it.period}` : ''}</span>
                </span>
                {!credit && it.period && <span className="mt-0.5 block text-[13px] leading-[18px] text-stone-500">{it.period}</span>}
              </span>
              <span role="cell" className="text-right">{it.qty}</span>
              <span role="cell" className={`text-right ${credit ? '' : 'font-medium'}`}>{minus(it.amount)}</span>
            </div>
          )
        })}
      </div>
      <dl data-receipt-totals className="ml-auto mt-3 grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-6 sm:w-[300px]">
        {r.totals.map((t) => (
          <div key={t.key} data-total={t.key} className={`col-span-2 grid grid-cols-subgrid py-1.5 text-[14px] leading-5 tabular-nums ${t.key === 'due' ? 'mt-1.5 border-t border-line pt-3' : ''}`}>
            <dt className={t.strong ? 'font-semibold text-stone-900' : 'text-stone-600'}>{t.label}</dt>
            <dd className={`text-right ${t.strong ? 'font-semibold text-stone-900' : t.muted ? 'text-stone-500' : 'text-stone-900'}`}>{t.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// a payment method with its brand's logo ("Visa ending 4242"); a bank account has the bank mark
export function MethodMark({ method, text }) {
  if (!method) return <span>{text}</span>
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span aria-hidden className="grid h-5 w-8 shrink-0 place-items-center rounded border border-line bg-surface text-stone-600">
        {method.kind === 'bank' ? <Landmark size={12} /> : <NetworkLogo brand={method.brand} h={8} />}
      </span>
      <span className="min-w-0 tabular-nums">{text}</span>
    </span>
  )
}
// Payment: the method, when, and the receipt number. cols: side by side on the PDF's wide page
export function Payment({ r, cols = false, className = '' }) {
  return (
    <section data-receipt-payment className={className}>
      <h3 className={SEC}>Payment</h3>
      <dl className={cols ? 'mt-2 grid grid-cols-3 gap-x-8 gap-y-4' : 'mt-1 flex flex-col'}>
        {r.payment.map((p) => (
          <div key={p.key} className={cols ? 'min-w-0' : 'flex items-center justify-between gap-6 border-b border-[var(--div)] py-2.5 last:border-b-0'}>
            <dt className="text-[13px] leading-[18px] text-stone-600">{p.label}</dt>
            <dd className={`text-[14px] leading-5 font-medium text-stone-900 tabular-nums ${cols ? 'mt-1' : 'text-right'}`}>{p.key === 'method' ? <MethodMark method={p.method} text={p.value} /> : p.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// The invoice's activity (the GEO Tech Audit timeline's pattern: a line with a marker per event, oldest first; what
// happened, then when under it)
const ICON = { created: FileText, attempted: CreditCard, processing: Landmark, paid: Check, emailed: Mail, refunded: Undo2, failed: X, void: Ban }
const MARK = { neutral: 'bg-surface text-stone-600 ring-1 ring-line', good: 'bg-[var(--rep-up-fg)] text-[var(--color-surface)]', bad: 'bg-negative text-[var(--color-surface)]' }
export function Timeline({ r, className = '' }) {
  if (!r.events.length) return null
  return (
    <section aria-labelledby="receipt-activity" data-receipt-activity className={className}>
      <h3 id="receipt-activity" className={SEC}>Activity</h3>
      <ol className="relative mt-3 flex flex-col gap-5 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-px before:bg-[var(--color-line-strong)]">
        {r.events.map((e) => {
          const Icon = ICON[e.type] ?? FileText
          return (
            <li key={e.type} data-event={e.type} className="relative flex gap-3">
              <span aria-hidden className={`relative z-[1] grid h-6 w-6 shrink-0 place-items-center rounded-full ${MARK[e.tone] ?? MARK.neutral}`}><Icon size={12} strokeWidth={2.25} /></span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[13.5px] leading-5 text-stone-700 tabular-nums">{e.text}{e.bold && <b className="break-words font-semibold text-stone-900">{e.bold}</b>}</p>
                <p className="mt-0.5 text-[12px] leading-4 text-stone-500 tabular-nums">{e.at}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
