import { useState } from 'react'
import { Download, Loader2, Pin } from 'lucide-react'
import FilterPills from '../../components/ui/FilterPills'
import DrawerShell, { Dot, SectionTitle, useDrawer } from '../../components/audit/DrawerShell'
import { navigate } from '../../router'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { PLANS } from '../../plan/catalog.js'
import { fullDate, money, monthName, period, shortDate } from '../../billing/format.js'
import { WORKSPACE } from '../../billing/state.js'
import { paidTotal } from '../../billing/usage.js'
import { Btn, InlineError, TextLink } from '../../billing/ui.jsx'
import { head } from '../insights/parts'
import { INK, MUTED, ReceiptLines, ReceiptTotal, receiptRows } from './checkout/Receipt'
import { CARD, Count, InvPill, T, planName } from './BillingParts'

// The Billing page's Invoices tab (Billing page rebuild, owner 2026-11-29): no chart. One table:
//   pinned     "Upcoming · Dec 27 · $6,000": the next invoice, always first, on the raised fill with a pin
//   then       INV-0007 · Nov 29 · $2,333.33 · "Proration", and the history under it, newest first
//   status     a pill: Paid green, Failed red, Upcoming neutral (BillingParts InvPill)
//   a row      hover (or keyboard focus) shows "Download PDF"; the row opens a drawer on the right with the invoice
//              as a receipt, in the checkout summary's style (checkout/Receipt.jsx)
//   filter     All / Paid / Upcoming (and Failed while there is one)
//   total      "Paid since Jun · $20,333.33", under the title
// The drawer is the app's (audit/DrawerShell: scrim, focus trap, Esc and click-outside close, focus back to the row)
// at ?inv=<number>|upcoming. "Download PDF" is a stub: it spins and stops (?dl=fail shows the failure).
// Previews: ?invoices=none|many|error · ?dl=fail
export const describe = (inv) => (inv.kind === 'proration' ? 'Proration' : planName(inv.plan))
const limitsWords = (p) => [p.prompts != null && `${p.prompts} prompts`, p.competitors != null && `${p.competitors} competitors`, p.logins != null && `${p.logins} logins`].filter(Boolean).join(' · ')

function DownloadBtn({ inv, onFail, words = false, look = 'row' }) {
  const [busy, setBusy] = useState(false)
  const fail = new URLSearchParams(window.location.search).get('dl') === 'fail'
  const run = () => { setBusy(true); setTimeout(() => { setBusy(false); if (fail) onFail?.() }, 800) }
  if (look === 'btn') return <Btn look="ink" busy={busy} busyLabel="Preparing…" onClick={run}><Download size={14} aria-hidden />Download PDF</Btn>
  // in a row: shown on the row's hover and keyboard focus, always on touch screens; it stays while it works
  return (
    <button type="button" aria-label={`Download invoice ${inv.number} (PDF)`} disabled={busy} onClick={run}
      className={`relative z-[1] inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 text-[13px] leading-[18px] font-medium text-stone-900 outline-none transition-[opacity,border-color] duration-150 hover:border-[var(--color-line-strong)] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-focus group-hover/inv:opacity-100 group-focus-within/inv:opacity-100 touch:opacity-100 ${busy ? 'opacity-100' : 'opacity-0'}`}>
      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Download size={14} aria-hidden />}{words && 'Download PDF'}
    </button>
  )
}

// ---------------------------------------------------------------- the receipt drawer
function Receipt({ b, inv }) {
  const plan = PLANS.find((p) => p.id === inv.plan)
  const credit = inv.lines.find((l) => l.kind === 'credit')
  const upcoming = inv.status === 'Upcoming'
  const label = upcoming ? `Due ${shortDate(inv.date)}` : inv.status === 'Paid' ? `Paid ${shortDate(inv.date)}` : inv.status === 'Failed' ? 'Not paid' : inv.status
  const member = b.who === 'member'
  const cardLine = member || !b.card ? 'Card on file' : `${b.card.brand} ·· ${b.card.last4}`
  const d = b.details ?? {}
  return (
    <>
      <div className="mt-6 rounded-2xl bg-[var(--cx-panel)] p-6 md:p-8" data-receipt>
        <h3 className={`text-[17px] leading-6 font-semibold ${INK}`}>{plan?.name ?? planName(inv.plan)}</h3>
        {plan && <p className={`mt-1 text-[14px] leading-5 ${MUTED} tabular-nums`}>{limitsWords(plan)}</p>}
        <ReceiptLines rows={receiptRows({ lines: inv.lines, planName: planName(inv.plan), creditName: credit ? planName(credit.plan) : null, from: inv.from, to: inv.to })} />
        <ReceiptTotal label={label}><span className={inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''}>{money(inv.amount)}</span></ReceiptTotal>
        <p className={`mt-2 text-[14px] leading-5 ${MUTED} tabular-nums text-pretty`}>
          {upcoming ? <>Charged to {cardLine} on {shortDate(inv.date)}. The amount can change if your plan does.</>
            : inv.status === 'Paid' ? <>{cardLine} · receipt sent to {d.email ?? WORKSPACE.owner}</>
              : inv.status === 'Failed' ? <>{cardLine} was declined on {shortDate(inv.date)}.</>
                : inv.status === 'Refunded' ? <>Returned to {cardLine}.</> : <>Cancelled. Nothing was collected.</>}
        </p>
      </div>
      <SectionTitle>Billed to</SectionTitle>
      <p className="mt-2 text-[14px] leading-[22px] text-stone-900">{d.company}</p>
      <p className="text-[13px] leading-5 text-stone-600 text-pretty">{d.address}</p>
      <p className="text-[13px] leading-5 text-stone-600 tabular-nums">Tax ID {d.taxId}</p>
      <SectionTitle>From</SectionTitle>
      <p className="mt-2 text-[14px] leading-[22px] text-stone-900">{WORKSPACE.legalName}</p>
      <p className="text-[13px] leading-5 text-stone-600">{WORKSPACE.support}</p>
    </>
  )
}
export function InvoiceDrawer({ b }) {
  // the id itself is the drawer's item (a string stays the same between renders; the sample builds new invoice objects each time)
  const drawer = useDrawer('inv', (id) => (id === 'upcoming' ? (b.upcoming ? id : null) : (b.invoices ?? []).some((i) => i.number === id) ? id : null))
  const [failed, setFailed] = useState(false)
  if (!drawer.item) return null
  const inv = drawer.item === 'upcoming' ? b.upcoming : b.invoices.find((i) => i.number === drawer.item)
  if (!inv) return null
  const upcoming = inv.status === 'Upcoming'
  return (
    <DrawerShell drawer={drawer} title={upcoming ? 'Upcoming invoice' : inv.number}
      meta={<><span>{fullDate(inv.date)}</span><Dot /><span>{describe(inv)}{inv.kind === 'proration' ? ` · upgrade to ${planName(inv.plan)}` : ` · ${period(inv.from, inv.to)}`}</span><Dot /><InvPill status={inv.status} /></>}
      footer={upcoming ? <span>No PDF yet: it’s issued on {shortDate(inv.date)}.</span> : (
        <>
          {failed ? <InlineError onRetry={() => setFailed(false)}>Couldn’t download the invoice.</InlineError> : <span>PDF, with your billing details</span>}
          <DownloadBtn inv={inv} look="btn" onFail={() => setFailed(true)} />
        </>
      )}>
      <Receipt b={b} inv={inv} />
    </DrawerShell>
  )
}

// ---------------------------------------------------------------- the table
const COLS = 'md:grid-cols-[7.5rem_6.5rem_minmax(0,1fr)_7rem_9.5rem_7rem]'
export function InvoiceTable({ b, off, heading = 'Invoices' }) {
  const params = useParams()
  const [filter, setFilter] = useState('all')
  const [all, setAll] = useState(false)
  const [failed, setFailed] = useState(params.get('dl') === 'fail' ? b.invoices[1]?.number ?? b.invoices[0]?.number : null)
  const [paying, setPaying] = useState(false)
  const err = params.get('invoices') === 'error'
  const pay = () => { setPaying(true); setTimeout(() => navigate(`/plans/pay?kind=invoice&plan=${b.plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  const invoices = b.invoices ?? []
  const up = invoices.length && b.upcoming ? [{ ...b.upcoming, number: 'upcoming' }] : []
  const count = (s) => invoices.filter((i) => i.status === s).length
  const list = filter === 'upcoming' ? up : filter === 'all' ? [...up, ...invoices] : invoices.filter((i) => i.status.toLowerCase() === filter)
  const rows = all ? list : list.slice(0, 9)
  const paid = paidTotal(invoices)
  const oldest = [...invoices].reverse().find((i) => i.status === 'Paid')
  const options = [{ value: 'all', label: 'All', count: invoices.length + up.length }, { value: 'paid', label: 'Paid', count: count('Paid') }, ...(up.length ? [{ value: 'upcoming', label: 'Upcoming', count: up.length }] : []),
    ...(count('Failed') ? [{ value: 'failed', label: 'Failed', count: count('Failed'), dot: 'var(--negative)' }] : [])]
  return (
    <section aria-labelledby="bill-inv" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5 max-md:px-4">
        <div className="min-w-0">
          <h2 id="bill-inv" className={T.title}>{heading}</h2>
          {!err && oldest && <p className={`${T.titleSub} tabular-nums`} data-paid-total>Paid since {monthName(oldest.date).slice(0, 3)} · <Count value={paid} format={money} className="font-semibold text-stone-900" /></p>}
        </div>
        {!err && invoices.length > 0 && <div className="no-scrollbar max-w-full overflow-x-auto"><FilterPills label="Show" value={filter} onChange={(v) => { setFilter(v); setAll(false) }} options={options} /></div>}
      </div>
      {err ? <InlineError className="px-5 pb-5 max-md:px-4" onRetry={() => setParams({ invoices: null })}>Invoices couldn’t be loaded.</InlineError>
        : !invoices.length ? (
          <div className="mx-5 mb-5 rounded-xl border border-dashed border-[var(--color-line-strong)] px-5 py-8 max-md:mx-4">
            <p className={T.title}>No invoices yet</p>
            {b.status !== 'ended' && <p className={T.titleSub}>Your first invoice shows here after your first payment.</p>}
          </div>
        ) : (
          <div role="table" aria-label={heading}>
            <div role="row" className={`${head} ${COLS}`}>
              <span role="columnheader">Invoice</span><span role="columnheader">Date</span><span role="columnheader">For</span>
              <span role="columnheader">Status</span><span role="columnheader"><span className="sr-only">Download</span></span><span role="columnheader" className="text-right">Amount</span>
            </div>
            <div className="divide-y divide-[var(--div)] max-md:border-t max-md:border-[var(--div)]">
              {rows.length === 0 && <p className={`px-5 py-8 text-center ${T.label}`}>Nothing here.</p>}
              {rows.map((inv, i) => {
                const pinned = inv.status === 'Upcoming'
                const struck = inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''
                const lastRow = i === rows.length - 1 && list.length <= rows.length
                return (
                  <div key={inv.number} role="row" data-inv={inv.number} className={`group/inv relative transition-colors duration-150 hover:bg-tint focus-within:bg-tint ${pinned ? 'bg-[var(--bill-head)]' : ''} ${lastRow ? 'rounded-b-[15px]' : ''}`}>
                    <div className={`grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-2 max-md:px-4 ${COLS}`}>
                      <span role="cell" className="min-w-0">
                        {/* the row's one button: its hit area is the whole row (the download button sits above it) */}
                        <button type="button" onClick={() => openDrawer('inv', inv.number)} aria-label={pinned ? `Upcoming invoice, ${shortDate(inv.date)}, ${money(inv.amount)}. Open` : `Invoice ${inv.number}, ${shortDate(inv.date)}, ${money(inv.amount)}, ${inv.status.toLowerCase()}. Open`}
                          className={`flex items-center gap-1.5 rounded text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus ${T.name} tabular-nums`}>
                          {pinned ? <><Pin size={13} className="shrink-0 text-stone-500" aria-hidden />Upcoming</> : inv.number}
                        </button>
                        <span className={`mt-0.5 block truncate ${T.label} tabular-nums md:hidden`}>{shortDate(inv.date)} · {describe(inv)}</span>
                      </span>
                      <span role="cell" className={`hidden ${T.cell} md:block`}>{shortDate(inv.date)}</span>
                      <span role="cell" className={`hidden min-w-0 truncate ${T.label} tabular-nums md:block`}><span className="text-stone-900">{describe(inv)}</span>{inv.kind === 'proration' ? <> · upgrade to {planName(inv.plan)}</> : <> · {period(inv.from, inv.to)}</>}</span>
                      <span role="cell" className="hidden items-center md:flex"><InvPill status={inv.status} /></span>
                      <span role="cell" className="hidden justify-end md:flex">
                        {inv.status === 'Failed' ? <span className="relative z-[1]"><Btn look="line" size="sm" off={off} disabled={b.seller === 'paused'} busy={paying} busyLabel="…" onClick={pay}>Pay now</Btn></span>
                          : pinned ? null : <DownloadBtn inv={inv} words onFail={() => setFailed(inv.number)} />}
                      </span>
                      <span role="cell" className="flex flex-col items-end gap-1 md:block md:text-right">
                        <span className={`${T.cell} font-semibold ${struck}`}>{money(inv.amount)}</span>
                        <span className="md:hidden"><InvPill status={inv.status} /></span>
                      </span>
                    </div>
                    {failed === inv.number && <InlineError className="relative z-[1] px-5 pb-3 max-md:px-4" onRetry={() => setFailed(null)}>Couldn’t download the invoice.</InlineError>}
                  </div>
                )
              })}
            </div>
            {list.length > 9 && <div className="border-t border-[var(--div)] px-5 py-3 max-md:px-4"><TextLink aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</TextLink></div>}
          </div>
        )}
    </section>
  )
}
