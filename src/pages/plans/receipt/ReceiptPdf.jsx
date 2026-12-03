import { useEffect } from 'react'
import { ArrowLeft, Printer } from 'lucide-react'
import Segmented from '../../../components/dashboard/Segmented'
import { navigate } from '../../../router'
import { setParams, useParams } from '../../../components/audit/parts'
import { billingState, WORKSPACE } from '../../../billing/state.js'
import { longDate } from '../../../billing/format.js'
import { receiptOf } from '../../../billing/receipt.js'
import { Btn } from '../../../billing/ui.jsx'
import { InvPill, planName } from '../BillingParts'
import { Hero, Items, Parties, Payment, Seller } from './ReceiptParts'

// The receipt's PDF (owner, 2026-12-03: "the same layout on an A4/Letter page with the workspace logo, from/to, line
// items, totals, payment and footer (questions → support email, page x/y)"). /plans/pdf?inv=<number>&paper=a4|letter:
// the page the downloaded file is made from, drawn here as a sheet of paper so it can be reviewed and printed. The
// same pieces and the same receipt object as the drawer (receipt/ReceiptParts.jsx, billing/receipt.js); the activity
// timeline stays in the app. Paper is always light, whatever the app's theme. One page: "Page 1 of 1" (the app's PDF
// numbers its pages when an invoice has more lines than fit).
const PAPER = { a4: { w: '210mm', h: '297mm', css: 'A4' }, letter: { w: '8.5in', h: '11in', css: 'letter' } }
export default function ReceiptPdf() {
  const q = useParams()
  const b = billingState()
  const paper = q.get('paper') === 'letter' ? 'letter' : 'a4'
  const id = q.get('inv')
  const inv = id === 'upcoming' ? null : (b.invoices ?? []).find((i) => i.number === id) // the next invoice has no PDF yet
  // paper is light: the sheet keeps the light theme while it is on screen
  useEffect(() => {
    const html = document.documentElement
    const prev = html.getAttribute('data-theme')
    html.setAttribute('data-theme', 'light')
    return () => { if (prev) html.setAttribute('data-theme', prev); else html.removeAttribute('data-theme') }
  }, [])
  const back = () => { const p = new URLSearchParams(window.location.search); p.delete('paper'); navigate(`/plans?${p}`) }
  const r = inv ? receiptOf(b, inv, { workspace: WORKSPACE, planName }) : null
  const size = PAPER[paper]
  return (
    <div className="min-h-dvh bg-tint px-4 pb-16 pt-4 print:bg-transparent print:p-0" data-receipt-pdf-page>
      <style>{`@media print { @page { size: ${size.css}; margin: 0; } }`}</style>
      <div className="mx-auto flex max-w-full flex-wrap items-center justify-between gap-3 print:hidden" style={{ width: size.w }}>
        <Btn look="quiet" size="sm" onClick={back}><ArrowLeft size={14} aria-hidden />Invoices</Btn>
        <span className="flex items-center gap-2">
          <Segmented size="sm" label="Paper size" value={paper} onChange={(v) => setParams({ paper: v === 'a4' ? null : v })} options={[{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }]} />
          <Btn look="line" size="sm" disabled={!r} onClick={() => window.print()}><Printer size={14} aria-hidden />Print</Btn>
        </span>
      </div>
      {!r ? <p className="mx-auto mt-16 max-w-sm text-center text-[14px] leading-5 text-stone-600">There’s no PDF for this invoice.</p> : (
        <div className="mt-4 overflow-x-auto print:mt-0 print:overflow-visible">
          <article className="print-sheet mx-auto flex flex-col bg-[#FFFFFF] shadow-[0_1px_2px_rgb(23_20_18/0.06),0_24px_60px_-32px_rgb(23_20_18/0.25)]" data-receipt-pdf={r.status} data-paper={paper}
            style={{ width: size.w, minHeight: size.h, padding: '16mm 16mm 12mm' }}>
            <header className="flex items-start justify-between gap-8">
              <Seller name={WORKSPACE.product} size={32} />
              <div className="text-right">
                <h1 className="flex items-center justify-end gap-3 text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900">{r.title}<InvPill status={r.status} /></h1>
                <p className="mt-1 text-[13px] leading-[18px] text-stone-600 tabular-nums">{r.number} · Issued {longDate(inv.date)}</p>
              </div>
            </header>
            <Hero r={r} className="mt-[14mm]" />
            <Parties r={r} className="mt-[12mm] border-t border-line pt-[8mm]" />
            <Items r={r} className="mt-[12mm]" />
            <Payment r={r} cols className="mt-[12mm] border-t border-line pt-[8mm]" />
            <footer className="mt-auto flex items-end justify-between gap-8 border-t border-line pt-[5mm] text-[12px] leading-4 text-stone-500 tabular-nums" data-receipt-pdf-foot>
              <p className="text-pretty">Questions? Email <span className="font-medium text-stone-900">{WORKSPACE.support}</span>{WORKSPACE.legalName ? <><br />{WORKSPACE.legalName}</> : null}</p>
              <p className="shrink-0 text-right">{r.number}<br />Page 1 of 1</p>
            </footer>
          </article>
        </div>
      )}
    </div>
  )
}
