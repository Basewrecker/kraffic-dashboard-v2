import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Eye, Loader2, MoreHorizontal } from 'lucide-react'
import Sheet, { SheetItem } from '../../components/ui/Sheet'
import Segmented from '../../components/dashboard/Segmented'
import DrawerShell, { SectionTitle, useDrawer } from '../../components/audit/DrawerShell'
import { navigate } from '../../router'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { NetworkLogo } from '../../billing/CardArt'
import { fullDate, money, monthName, period, shortDate } from '../../billing/format.js'
import { WORKSPACE } from '../../billing/state.js'
import { paidTotal } from '../../billing/usage.js'
import { Btn, InlineError, TextLink } from '../../billing/ui.jsx'
import { INK, MUTED, ReceiptLines, ReceiptTotal, receiptRows } from './checkout/Receipt'
import { Count, HEAD_ROW, InvPill, PlanChip, ROW, T, planName, useBillToast } from './BillingParts'

// The Billing page's Invoices tab. Round 7 (owner, 2026-11-30):
//   header   "Invoices"; "Paid since Jun" as a muted label over its amount ($20,333.33); the filter (All / Paid /
//            Upcoming, and Failed or Processing while there is one) in the app's segmented control; "Download all"
//            (a ZIP; a stub here)
//   table    Invoice · Date · For (the plan as a chip in its tier colour, then the period) · Status · Amount, flush on
//            the page, columns spread evenly. The next invoice is the first row: its invoice cell says "Next invoice",
//            "Upcoming" is said once, by its status. No pin
//   a row    hover or keyboard focus shows "View" and "Download PDF" (mouse only; on touch screens they sit in a "⋯"
//            menu at the row's end and nothing covers the row's text: owner, 2026-12-01, so tablets keep the For column); the row opens a drawer on the right with the
//            receipt in the checkout's style (line items, the proration credit, the total, what it was paid with, the
//            invoice number), ← / → to the newer and older invoice, Download PDF. Esc closes
// The drawer is the app's (audit/DrawerShell: scrim, slide, focus trap, Esc and click-outside close, focus back to the
// row; the page behind doesn't move) at ?inv=<number>|upcoming. "Download PDF" and "Download all" are stubs.
// Previews: ?invoices=none|many|error · ?dl=fail
export const describe = (inv) => (inv.kind === 'proration' ? 'Proration' : planName(inv.plan))

// touch screens only (no hover): the row's View and Download behind a "⋯" at its end, as a bottom sheet
function RowMenu({ inv, next, onFail }) {
  const [open, setOpen] = useState(false)
  const fail = new URLSearchParams(window.location.search).get('dl') === 'fail'
  const items = [{ label: 'View invoice', icon: Eye, run: () => openDrawer('inv', inv.number) }]
  if (!next) items.push({ label: 'Download PDF', icon: Download, run: () => { if (fail) setTimeout(onFail, 800) } })
  return (
    <>
      <button type="button" data-row-menu onClick={() => setOpen(true)} aria-label={`More for ${next ? 'the next invoice' : `invoice ${inv.number}`}`} aria-haspopup="dialog"
        className="relative z-[1] hidden size-8 shrink-0 place-items-center rounded-lg text-stone-600 outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus touch:grid">
        <MoreHorizontal size={18} aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={next ? 'Next invoice' : inv.number}>
        {items.map((it) => <SheetItem key={it.label} icon={it.icon} onClick={it.run}>{it.label}</SheetItem>)}
      </Sheet>
    </>
  )
}

export function DownloadBtn({ inv, onFail, words = false, look = 'row' }) {
  const [busy, setBusy] = useState(false)
  const fail = new URLSearchParams(window.location.search).get('dl') === 'fail'
  const run = () => { setBusy(true); setTimeout(() => { setBusy(false); if (fail) onFail?.() }, 800) }
  if (look === 'btn') return <Btn look="ink" busy={busy} busyLabel="Preparing…" onClick={run}><Download size={14} aria-hidden />Download PDF</Btn>
  // in a row: shown on the row's hover and keyboard focus, always on touch screens; it stays while it works
  return (
    <button type="button" data-dl aria-label={`Download invoice ${inv.number} (PDF)`} disabled={busy} onClick={run}
      className={`relative z-[1] inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 text-[13px] leading-[18px] font-medium text-stone-900 outline-none transition-[opacity,border-color] duration-150 hover:border-[var(--color-line-strong)] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-focus group-hover/inv:opacity-100 group-focus-within/inv:opacity-100 touch:opacity-100 ${busy ? 'opacity-100' : 'opacity-0'}`}>
      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Download size={14} aria-hidden />}{words && 'Download PDF'}
    </button>
  )
}
// what an invoice was (or will be) paid with: the card of its payment in the activity, else the card on file
const methodOf = (b, inv) => inv.method ?? (b.activity ?? []).find((a) => a.number === inv.number && a.card)?.card ?? b.card
function Method({ b, inv }) {
  const m = methodOf(b, inv)
  if (!m) return <span>Card on file</span> // everyone sees the card's brand and digits (owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it)
  return (
    <span className="inline-flex items-center gap-2">
      {m.kind !== 'bank' && <span className="grid h-5 w-8 place-items-center rounded border border-line bg-surface"><NetworkLogo brand={m.brand} h={8} /></span>}
      <span className="tabular-nums">{m.brand} <span aria-hidden className="text-stone-400">••••</span> {m.last4}</span>
    </span>
  )
}

// ---------------------------------------------------------------- the receipt drawer
function Receipt({ b, inv }) {
  const credit = inv.lines.find((l) => l.kind === 'credit')
  const upcoming = inv.status === 'Upcoming'
  const label = upcoming ? `Due ${shortDate(inv.date)}` : inv.status === 'Paid' ? `Paid ${shortDate(inv.date)}` : inv.status === 'Failed' ? 'Not paid' : inv.status === 'Processing' ? 'Processing' : inv.status
  const d = b.details ?? {}
  const dt = `text-[14px] leading-5 ${MUTED}`
  const dd = `text-right text-[14px] leading-5 ${INK} tabular-nums`
  return (
    <>
      <div className="mt-6 rounded-2xl bg-[var(--cx-panel)] p-6 md:p-8" data-receipt>
        <div className="flex items-center justify-between gap-3"><PlanChip planId={inv.plan} />{inv.kind === 'proration' && <span className={`text-[13px] leading-[18px] ${MUTED}`}>Upgrade, prorated</span>}</div>
        <ReceiptLines rows={receiptRows({ lines: inv.lines, planName: planName(inv.plan), creditName: credit ? planName(credit.plan) : null, from: inv.from, to: inv.to })} />
        <ReceiptTotal label={label}><span className={inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''}>{money(inv.amount)}</span></ReceiptTotal>
        <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2.5 border-t border-[var(--cx-panel-line)] pt-4">
          <dt className={dt}>{upcoming ? 'Will be charged to' : inv.status === 'Failed' ? 'Declined' : 'Paid with'}</dt><dd className={`${dd} flex justify-end`}><Method b={b} inv={inv} /></dd>
          {!upcoming && <><dt className={dt}>Invoice number</dt><dd className={dd}>{inv.number}</dd></>}
          {inv.status === 'Paid' && <><dt className={dt}>Receipt sent to</dt><dd className={`${dd} break-all`}>{d.email ?? WORKSPACE.owner}</dd></>}
          {inv.status === 'Processing' && <><dt className={dt}>Expected to clear</dt><dd className={dd}>{shortDate(inv.clears)}</dd></>}
        </dl>
        {upcoming && <p className={`mt-4 text-[13px] leading-[18px] ${MUTED} text-pretty`}>The amount can change if your plan does.</p>}
        {inv.status === 'Refunded' && <p className={`mt-4 text-[13px] leading-[18px] ${MUTED}`}>Returned to the card it was paid with.</p>}
        {inv.status === 'Void' && <p className={`mt-4 text-[13px] leading-[18px] ${MUTED}`}>Cancelled. Nothing was collected.</p>}
      </div>
      <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        <div>
          <SectionTitle>Billed to</SectionTitle>
          <p className="mt-2 text-[14px] leading-[22px] text-stone-900">{d.company}</p>
          <p className="whitespace-pre-line text-[13px] leading-5 text-stone-600">{d.address}</p>
          <p className="text-[13px] leading-5 text-stone-600 tabular-nums">Tax ID {d.taxId}</p>
        </div>
        <div>
          <SectionTitle>From</SectionTitle>
          <p className="mt-2 text-[14px] leading-[22px] text-stone-900">{WORKSPACE.legalName}</p>
          <p className="text-[13px] leading-5 text-stone-600">{WORKSPACE.support}</p>
        </div>
      </div>
    </>
  )
}
const NavBtn = ({ icon: Icon, label, to }) => (
  <button type="button" aria-label={label} title={label} disabled={!to} onClick={() => setParams({ inv: to })} data-inv-nav={label.split(' ')[0].toLowerCase()}
    className="grid size-8 place-items-center rounded-lg border border-line bg-surface text-stone-700 outline-none transition-colors duration-150 hover:border-[var(--color-line-strong)] hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-40 disabled:hover:border-line">
    <Icon size={15} aria-hidden />
  </button>
)
export function InvoiceDrawer({ b }) {
  // the id itself is the drawer's item (a string stays the same between renders; the sample builds new invoice objects each time)
  const ids = [...(b.upcoming && (b.invoices ?? []).length ? ['upcoming'] : []), ...(b.invoices ?? []).map((i) => i.number)]
  const drawer = useDrawer('inv', (id) => (ids.includes(id) ? id : null))
  const [failed, setFailed] = useState(false)
  const at = ids.indexOf(drawer.item)
  const newer = at > 0 ? ids[at - 1] : null
  const older = at >= 0 && at < ids.length - 1 ? ids[at + 1] : null
  // ← / → step through the invoices while the drawer is open
  useEffect(() => {
    if (!drawer.open) return undefined
    const key = (e) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      if (e.key === 'ArrowLeft' && newer) { e.preventDefault(); setParams({ inv: newer }) }
      if (e.key === 'ArrowRight' && older) { e.preventDefault(); setParams({ inv: older }) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [drawer.open, newer, older])
  if (!drawer.item) return null
  const inv = drawer.item === 'upcoming' ? b.upcoming : b.invoices.find((i) => i.number === drawer.item)
  if (!inv) return null
  const upcoming = inv.status === 'Upcoming'
  return (
    <DrawerShell drawer={drawer} title={upcoming ? 'Next invoice' : inv.status === 'Paid' ? 'Receipt' : 'Invoice'}
      meta={<><span title={fullDate(inv.date)}>{upcoming ? 'Due ' : ''}{shortDate(inv.date)}</span><InvPill status={inv.status} /></>}
      footer={(
        <>
          <span className="flex items-center gap-1.5">
            <NavBtn icon={ChevronLeft} label="Newer invoice (←)" to={newer} />
            <NavBtn icon={ChevronRight} label="Older invoice (→)" to={older} />
            {failed && <InlineError className="ml-2" onRetry={() => setFailed(false)}>Couldn’t download the invoice.</InlineError>}
          </span>
          {upcoming ? <span>No PDF yet. It’s issued on {shortDate(inv.date)}.</span> : <DownloadBtn inv={inv} look="btn" onFail={() => setFailed(true)} />}
        </>
      )}>
      <div key={drawer.item} className="bill-fade"><Receipt b={b} inv={inv} /></div>
    </DrawerShell>
  )
}

// ---------------------------------------------------------------- the table
const COLS = 'md:grid-cols-[minmax(6.5rem,1fr)_minmax(4.5rem,0.9fr)_minmax(15rem,2fr)_minmax(6.75rem,1fr)_minmax(6.5rem,auto)]'
export function InvoiceTable({ b, off, heading = 'Invoices' }) {
  const params = useParams()
  const toast = useBillToast()
  const [filter, setFilter] = useState('all')
  const [all, setAll] = useState(false)
  const [failed, setFailed] = useState(params.get('dl') === 'fail' ? b.invoices[1]?.number ?? b.invoices[0]?.number : null)
  const [paying, setPaying] = useState(false)
  const [zipping, setZipping] = useState(false)
  const err = params.get('invoices') === 'error'
  const pay = () => { setPaying(true); setTimeout(() => navigate(`/plans/pay?kind=invoice&plan=${b.plan.id}&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  const invoices = b.invoices ?? []
  const up = invoices.length && b.upcoming ? [{ ...b.upcoming, number: 'upcoming' }] : []
  const has = (s) => invoices.some((i) => i.status === s)
  const list = filter === 'upcoming' ? up : filter === 'all' ? [...up, ...invoices] : invoices.filter((i) => i.status.toLowerCase() === filter)
  const rows = all ? list : list.slice(0, 9)
  const paid = paidTotal(invoices)
  const oldest = [...invoices].reverse().find((i) => i.status === 'Paid')
  const options = [{ value: 'all', label: 'All' }, { value: 'paid', label: 'Paid' }, ...(up.length ? [{ value: 'upcoming', label: 'Upcoming' }] : []),
    ...(has('Processing') ? [{ value: 'processing', label: 'Processing' }] : []), ...(has('Failed') ? [{ value: 'failed', label: 'Failed' }] : [])]
  const zip = () => { setZipping(true); setTimeout(() => { setZipping(false); toast(`Download started: ${invoices.length} invoices in one ZIP`) }, 900) }
  return (
    <section aria-labelledby="bill-inv">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h2 id="bill-inv" className={T.title}>{heading}</h2>
          {!err && oldest && (
            <p className="mt-4 flex flex-col gap-1" data-paid-total>
              <span className={T.cap}>Paid since {monthName(oldest.date).slice(0, 3)}</span>
              <Count value={paid} format={money} className={T.kpi} />
            </p>
          )}
        </div>
        {!err && invoices.length > 0 && (
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div className="no-scrollbar max-w-full overflow-x-auto"><Segmented size="sm" label="Show" value={filter} onChange={(v) => { setFilter(v); setAll(false) }} options={options} /></div>
            <Btn look="line" size="sm" busy={zipping} busyLabel="Preparing…" onClick={zip} data-zip><Download size={14} aria-hidden />Download all<span className="font-normal text-stone-500">ZIP</span></Btn>
          </div>
        )}
      </div>
      {err ? <InlineError className="mt-4" onRetry={() => setParams({ invoices: null })}>Invoices couldn’t be loaded.</InlineError>
        : !invoices.length ? (
          <div className="mt-5 rounded-xl border border-dashed border-[var(--color-line-strong)] px-5 py-8">
            <p className={T.col}>No invoices yet</p>
            {b.status !== 'ended' && <p className={T.sub}>Your first invoice shows here after your first payment.</p>}
          </div>
        ) : (
          <div role="table" aria-label={heading} className="mt-6">
            <div role="row" className={`${HEAD_ROW} px-3 ${COLS}`}>
              <span role="columnheader">Invoice</span><span role="columnheader">Date</span><span role="columnheader">For</span>
              <span role="columnheader">Status</span><span role="columnheader" className="text-right">Amount</span>
            </div>
            <div className="max-md:border-t max-md:border-line">
              {rows.length === 0 && <p className={`border-b border-line px-3 py-8 text-center ${T.label}`}>Nothing here.</p>}
              {rows.map((inv, i) => {
                const next = inv.status === 'Upcoming'
                const struck = inv.status === 'Void' || inv.status === 'Refunded' ? 'line-through decoration-stone-400' : ''
                const lastRow = i === rows.length - 1
                return (
                  <div key={inv.number} role="row" data-inv={inv.number} className={`${ROW} !block group/inv ${lastRow ? '!border-line' : ''}`}>
                    <div className={`grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-3 py-2 max-md:px-1 ${COLS}`}>
                      <span role="cell" className="min-w-0">
                        {/* the row's one button: its hit area is the whole row (View and Download sit above it) */}
                        <button type="button" onClick={() => openDrawer('inv', inv.number)} aria-label={next ? `Next invoice, ${shortDate(inv.date)}, ${money(inv.amount)}. Open` : `Invoice ${inv.number}, ${shortDate(inv.date)}, ${money(inv.amount)}, ${inv.status.toLowerCase()}. Open`}
                          className={`whitespace-nowrap rounded text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus ${next ? `${T.cell} text-stone-600` : `${T.name} tabular-nums`}`}>
                          {next ? 'Next invoice' : inv.number}
                        </button>
                        <span className={`mt-0.5 block truncate ${T.label} tabular-nums md:hidden`}>{shortDate(inv.date)}, {describe(inv)}</span>
                      </span>
                      <span role="cell" className={`hidden whitespace-nowrap ${T.cell} md:block`}>{shortDate(inv.date)}</span>
                      <span role="cell" className="relative hidden min-w-0 items-center gap-2.5 md:flex">
                        <PlanChip planId={inv.plan} />
                        <span className={`min-w-0 truncate ${T.label} tabular-nums`}>{period(inv.from, inv.to)}</span>
                        {inv.kind === 'proration' && <span className="shrink-0 rounded border border-line px-1.5 text-[12px] leading-[18px] text-stone-600 max-lg:hidden">Proration</span>}
                        {/* on hover: over the cell's free end, on the row's own tint */}
                        <span className="absolute inset-y-0 right-0 flex items-center gap-1.5 pl-3">
                          {inv.status === 'Failed' ? <span className="relative z-[1]"><Btn look="line" size="sm" off={off} disabled={b.seller === 'paused'} busy={paying} busyLabel="…" onClick={pay}>Pay now</Btn></span> : (
                            <span className="flex items-center gap-1.5 rounded-lg bg-tint opacity-0 transition-opacity duration-150 group-hover/inv:opacity-100 group-focus-within/inv:opacity-100 touch:hidden" data-row-actions>
                              <button type="button" tabIndex={-1} onClick={() => openDrawer('inv', inv.number)} className="relative z-[1] inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 text-[13px] leading-[18px] font-medium text-stone-900 outline-none transition-[border-color] duration-150 hover:border-[var(--color-line-strong)]"><Eye size={14} aria-hidden />View</button>
                              {!next && <DownloadBtn inv={inv} words onFail={() => setFailed(inv.number)} />}
                            </span>
                          )}
                        </span>
                      </span>
                      <span role="cell" className="hidden items-center md:flex"><InvPill status={inv.status} /></span>
                      <span role="cell" className="flex items-center justify-end gap-2">
                        <span className="flex flex-col items-end gap-1 md:block md:text-right">
                          <span className={`${T.cell} font-semibold ${struck}`}>{money(inv.amount)}</span>
                          <span className="md:hidden"><InvPill status={inv.status} /></span>
                        </span>
                        {inv.status !== 'Failed' && <RowMenu inv={inv} next={next} onFail={() => setFailed(inv.number)} />}
                      </span>
                    </div>
                    {failed === inv.number && <InlineError className="relative z-[1] px-3 pb-3 max-md:px-1" onRetry={() => setFailed(null)}>Couldn’t download the invoice.</InlineError>}
                  </div>
                )
              })}
            </div>
            {list.length > 9 && <div className="px-3 py-3 max-md:px-1"><TextLink aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</TextLink></div>}
          </div>
        )}
    </section>
  )
}
