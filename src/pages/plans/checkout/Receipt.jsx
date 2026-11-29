import { money, period } from '../../../billing/format.js'

// The receipt's shared pieces (owner, 2026-11-29: the checkout summary reads as a receipt; the Billing tab's invoice
// drawer shows a paid invoice in the same style). Two text colours only (ink, one muted grey), every amount on the
// same right edge:
//   ReceiptLines   label left, amount right, 15px, 12px apart; a credit is muted and carries a true minus
//   ReceiptTotal   the one divider, then the label (15px medium) and the amount (32px semibold): the only big number
//   receiptRows    the provider's lines as rows: "Authority · Nov 29 – Dec 27" and "Unused time on Growth"
export const INK = 'text-stone-900'
export const MUTED = 'text-stone-500'
export const signed = (n) => (n < 0 ? `−${money(-n)}` : money(n))

// lines: [{ kind: 'plan' | 'credit', amount }] · planName: the plan charged · creditName: the plan the credit is for
export const receiptRows = ({ lines, planName, creditName, from, to }) => lines.map((l) => ({
  key: l.kind, muted: l.kind === 'credit', amount: l.amount,
  label: l.kind === 'credit' ? `Unused time on ${creditName}` : `${planName} · ${period(from, to)}`,
}))

export const ReceiptLines = ({ rows, className = 'mt-6' }) => rows.length > 0 && (
  <ul className={`space-y-3 ${className}`}>
    {rows.map((r) => (
      <li key={r.key} className={`flex items-baseline justify-between gap-4 text-[15px] leading-6 ${r.muted ? MUTED : INK}`}>
        <span className="min-w-0">{r.label}</span>
        <span className="shrink-0 tabular-nums">{signed(r.amount)}</span>
      </li>
    ))}
  </ul>
)

export const ReceiptTotal = ({ label, lined = true, children }) => (
  <p className={`flex items-baseline justify-between gap-4 ${lined ? 'mt-4 border-t border-[var(--cx-panel-line)] pt-4' : 'mt-6'}`}>
    <span className={`text-[15px] leading-6 font-medium ${INK}`}>{label}</span>
    <span className={`text-[32px] leading-10 font-semibold tracking-[-0.02em] ${INK} tabular-nums`}>{children}</span>
  </p>
)
