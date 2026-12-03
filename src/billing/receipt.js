// The receipt (owner, 2026-12-03: "Make it read like a real, premium receipt"): one invoice shaped for the Billing
// drawer and for its PDF, so both say the same thing. Pure: no React, tested (receipt.test.js).
//
//   receiptOf(b, inv) → {
//     id, number      'upcoming' or the invoice's number · the number shown (null for the next invoice: it has none yet)
//     title           'Receipt' (paid, refunded) · 'Next invoice' · 'Invoice' (anything not paid: it is not a receipt yet)
//     status          the invoice's status (the pill)
//     hero            { label, amount, tone: 'ink' | 'red' | 'muted', struck, sub, note, pay }
//     from, to        the seller's and the customer's lines [{ text, strong?, pre? }]: only the lines there are
//     items           [{ key, kind: 'plan' | 'credit', plan, name, period, qty, amount }]
//     totals          [{ key, label, value, muted?, strong? }]  subtotal, tax (or "No tax"), total, paid, (refunded,) due
//     payment         [{ key, label, value, method? }]  how and when, and the receipt number once it is paid
//     events          the invoice's own history, oldest first [{ type, at, text, bold?, tone }]: only what happened
//     pdf             false while there is no document to download (the next invoice)
//     email           the label of the send-by-email action, or null
//   }
// SAMPLES the app must replace with the payment provider's own: the time of day of each event (timeOf), the receipt
// number (receiptNumber), tax (the mock has none: "No tax"), the seller's address and tax ID (state.js WORKSPACE).
import { longDate, longPeriod, money } from './format.js'

const cents = (n) => Math.round(n * 100) / 100
export const minus = (n) => (n < 0 ? `−${money(-n)}` : money(n))
const seq = (inv) => Number(String(inv.number ?? '').replace(/\D/g, '')) || 0
// SAMPLE: a time of day for the invoice's events (the mock's invoices carry a day only), the same every time
export function timeOf(inv, plusMinutes = 0) {
  const m = 9 * 60 + ((seq(inv) * 7 + 14) % 50) + plusMinutes
  const h = Math.floor(m / 60) % 24
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export const stamp = (iso, time) => (time ? `${longDate(iso)}, ${time}` : longDate(iso))
// SAMPLE: the receipt's own number (the provider gives one per successful payment)
export const receiptNumber = (inv) => { const n = seq(inv); return `${2100 + n * 37}-${String(4000 + n * 613).slice(-4)}` }
export const methodText = (m) => (m ? `${m.brand} ending ${m.last4}` : 'Card on file')
// what an invoice was (or will be) paid with: its own method, else the card of its payment in the activity, else the card on file
export const methodOf = (b, inv) => inv.method ?? (b.activity ?? []).find((a) => a.number === inv.number && a.card)?.card ?? b.card ?? null

// a party's lines: only the ones we have (never a placeholder)
export function partyLines({ name, address, taxId, email }) {
  const lines = []
  if (name) lines.push({ text: name, strong: true })
  if (address) lines.push({ text: address, pre: true })
  if (taxId) lines.push({ text: `Tax ID ${taxId}` })
  if (email) lines.push({ text: email, email: true })
  return lines
}

export function receiptOf(b, inv, { workspace, planName }) {
  const s = inv.status
  const upcoming = s === 'Upcoming'
  const paid = s === 'Paid'
  const refunded = s === 'Refunded'
  const m = methodOf(b, inv)
  const method = methodText(m)
  const total = cents(inv.lines.reduce((sum, l) => sum + l.amount, 0))
  const tax = inv.tax ?? 0
  const grand = cents(total + tax)
  const d = b.details ?? {}
  const email = d.email ?? workspace.owner ?? null
  const t0 = timeOf(inv), t1 = timeOf(inv, 1)
  const refundedOn = inv.refundedOn ?? b.endedOn ?? null

  const hero = paid ? { label: 'Amount paid', tone: 'ink', sub: `Paid ${longDate(inv.date)} · ${method}` }
    : upcoming ? { label: 'Amount due', tone: 'ink', sub: `Due ${longDate(inv.date)} · ${method}`, note: 'The amount can change if your plan does.' }
      : s === 'Failed' ? { label: 'Amount due', tone: 'red', sub: `${method} was declined on ${longDate(inv.date)}.`, note: b.retryOn ? `We’ll try again on ${longDate(b.retryOn)}.` : null, pay: true }
        : s === 'Processing' ? { label: 'Payment processing', tone: 'ink', sub: `${method} · Expected to clear ${longDate(inv.clears)}`, note: 'Your plan changes once the payment clears.' }
          : refunded ? { label: 'Amount refunded', tone: 'muted', sub: `${refundedOn ? `Refunded ${longDate(refundedOn)}` : 'Refunded'} · Returned to ${method}` }
            : { label: 'Amount', tone: 'muted', struck: true, sub: 'Cancelled. Nothing was collected.' }

  const items = inv.lines.map((l) => ({
    key: l.kind, kind: l.kind, plan: l.plan ?? inv.plan, qty: 1, amount: l.amount, period: longPeriod(inv.from, inv.to),
    name: l.kind === 'credit' ? `Unused time on ${planName(l.plan)}` : `${planName(l.plan ?? inv.plan)} plan`,
  }))

  const paidAmount = paid || refunded ? grand : 0
  const due = paid || refunded || s === 'Void' ? 0 : grand
  const totals = [
    { key: 'subtotal', label: 'Subtotal', value: money(total) },
    tax ? { key: 'tax', label: 'Tax', value: money(tax) } : { key: 'tax', label: 'Tax', value: 'No tax', muted: true },
    { key: 'total', label: 'Total', value: money(grand), strong: true },
    { key: 'paid', label: 'Amount paid', value: money(paidAmount) },
    ...(refunded ? [{ key: 'refunded', label: 'Refunded', value: minus(-grand), muted: true }] : []),
    { key: 'due', label: 'Amount due', value: money(due), strong: true },
  ]

  const payment = [{ key: 'method', label: upcoming ? 'Will be charged to' : s === 'Failed' ? 'Declined' : 'Payment method', value: method, method: m }]
  if (paid || refunded) payment.push({ key: 'when', label: 'Paid', value: stamp(inv.date, t0) }, { key: 'receipt', label: 'Receipt number', value: receiptNumber(inv) })
  if (refunded && refundedOn) payment.push({ key: 'refunded', label: 'Refunded', value: longDate(refundedOn) })
  if (upcoming) payment.push({ key: 'when', label: 'Charge date', value: longDate(inv.date) })
  if (s === 'Failed') { payment.push({ key: 'when', label: 'Last attempt', value: stamp(inv.date, t0) }); if (b.retryOn) payment.push({ key: 'retry', label: 'Next attempt', value: longDate(b.retryOn) }) }
  if (s === 'Processing') payment.push({ key: 'when', label: 'Started', value: stamp(inv.date, t0) }, { key: 'clears', label: 'Expected to clear', value: longDate(inv.clears) })

  // the invoice's own history, oldest first: only what has happened (the next invoice has none)
  const events = []
  if (!upcoming) {
    events.push({ type: 'created', at: stamp(inv.date, t0), text: 'Invoice created', tone: 'neutral' })
    if (s === 'Processing') events.push({ type: 'processing', at: stamp(inv.date, t0), text: 'Bank payment started · ', bold: method, tone: 'neutral' })
    else if (s !== 'Void' || m) events.push({ type: 'attempted', at: stamp(inv.date, t0), text: 'Payment attempted · ', bold: method, tone: 'neutral' })
    if (s === 'Failed' || s === 'Void') events.push({ type: 'failed', at: stamp(inv.date, t0), text: 'Payment declined', tone: 'bad' })
    if (paid || refunded) {
      events.push({ type: 'paid', at: stamp(inv.date, t0), text: 'Paid · ', bold: money(grand), tone: 'good' })
      if (email) events.push({ type: 'emailed', at: stamp(inv.date, t1), text: 'Receipt emailed to ', bold: email, tone: 'neutral' })
    }
    if (refunded) events.push({ type: 'refunded', at: longDate(refundedOn), text: 'Refunded · ', bold: `${money(grand)} to ${method}`, tone: 'neutral' })
    if (s === 'Void') events.push({ type: 'void', at: longDate(refundedOn ?? inv.date), text: 'Invoice cancelled', tone: 'neutral' })
  }

  return {
    id: upcoming ? 'upcoming' : inv.number, number: upcoming ? null : inv.number, status: s,
    title: paid || refunded ? 'Receipt' : upcoming ? 'Next invoice' : 'Invoice',
    hero: { amount: money(grand), struck: false, note: null, pay: false, ...hero },
    from: partyLines({ name: workspace.legalName, address: workspace.address, taxId: workspace.taxId, email: workspace.support }),
    to: partyLines({ name: d.company, address: d.address, taxId: d.taxId, email }),
    items, totals, payment, events,
    pdf: !upcoming,
    email: upcoming ? null : paid || refunded ? 'Email receipt' : 'Email invoice',
    sentTo: email,
  }
}
