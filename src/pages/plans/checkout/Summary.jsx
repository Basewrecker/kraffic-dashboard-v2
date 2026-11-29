import { Lock } from 'lucide-react'
import RollNumber from '../../../plan/RollNumber'
import { money, period, shortDate } from '../../../billing/format.js'
import { LinkBtn } from './parts'

// The checkout's summary as a receipt (owner, 2026-11-29). One grid, top to bottom:
//   1 header      "Authority" (17px semibold) + a muted "Change"; under it "300 prompts · 10 competitors · 5 logins"
//   2 line items  label left, amount right, 15px, 12px apart: "Authority · Nov 29 – Dec 27  $5,600" and, muted,
//                 "Unused time on Growth  −$3,120". The figures are the payment provider's upcoming-invoice preview
//                 (`preview`, billing/state.js invoicePreview), never worked out in the browser
//   3 total       the one divider, then "Due today" (15px medium) and the amount (32px semibold): the only big number
//   4 one muted line, full width: "Then $6,000/mo from Dec 27"
//   5 the button (52px), then a two-line centred footer: renewal terms / lock + "Secured by Stripe · Terms · Privacy"
// Two text colours only (ink, one muted grey), every amount on the same right edge, an 8px spacing grid.
// Downgrade: no line items, "Due today $0", "Visibility starts Dec 27 at $2,000/mo", "Schedule change".
// First subscription: one line item, no credit row.
// Phones: the header, the lines and the "Then" line as a strip on top; the total and the button in the bottom bar.

const INK = 'text-stone-900'
const MUTED = 'text-stone-500'

const Head = ({ plan, onChange }) => (
  <>
    <div className="flex items-baseline justify-between gap-4">
      <h2 className={`text-[17px] leading-6 font-semibold ${INK}`}>{plan.name}</h2>
      {onChange && <LinkBtn muted onClick={onChange}>Change</LinkBtn>}
    </div>
    <p className={`mt-1 text-[14px] leading-5 ${MUTED} tabular-nums`}>
      {[plan.prompts != null && `${plan.prompts} prompts`, plan.competitors != null && `${plan.competitors} competitors`, plan.logins != null && `${plan.logins} logins`].filter(Boolean).join(' · ')}
    </p>
  </>
)

const signed = (n) => (n < 0 ? `−${money(-n)}` : money(n))
const Lines = ({ plan, current, preview }) => preview.lines.length > 0 && (
  <ul className="mt-6 space-y-3">
    {preview.lines.map((l) => (
      <li key={l.kind} className={`flex items-baseline justify-between gap-4 text-[15px] leading-6 ${l.kind === 'credit' ? MUTED : INK}`}>
        <span className="min-w-0">{l.kind === 'credit' ? `Unused time on ${current?.name}` : `${plan.name} · ${period(preview.start, preview.end)}`}</span>
        <span className="shrink-0 tabular-nums">{signed(l.amount)}</span>
      </li>
    ))}
  </ul>
)

const thenLine = ({ plan, change, price, renews, preview }) => change.deferred
  ? `${plan.name} starts ${shortDate(renews)} at ${money(price)}/mo`
  : `Then ${money(price)}/mo from ${shortDate(change.prorated ? renews : preview.end)}`

export default function Summary({ plan, current, change, price, due, wasPrice = null, renews, preview, onChange, action = null }) {
  return (
    <section aria-label="Order summary" data-cx-summary className="rounded-2xl bg-[var(--cx-panel)] p-8">
      <Head plan={plan} onChange={onChange} />
      <Lines plan={plan} current={current} preview={preview} />
      <div className={preview.lines.length ? 'mt-4 border-t border-[var(--cx-panel-line)] pt-4' : 'mt-6'}>
        <p className="flex items-baseline justify-between gap-4">
          <span className={`text-[15px] leading-6 font-medium ${INK}`}>Due today</span>
          <span className={`text-[32px] leading-10 font-semibold tracking-[-0.02em] ${INK} tabular-nums`}><RollNumber value={due} format={money} /></span>
        </p>
        <p className={`mt-2 whitespace-nowrap text-[14px] leading-5 ${MUTED} tabular-nums`}>{thenLine({ plan, change, price, renews, preview })}</p>
        {wasPrice != null && <p className={`mt-2 text-[14px] leading-5 ${MUTED}`}>The price changed from {money(wasPrice)} since you opened this page.</p>}
      </div>
      {action}
    </section>
  )
}

// phones: the plan and the receipt lines as a strip on top of the form (the total sits in the bottom bar)
export function MobileHead({ plan, current, change, price, renews, preview, onChange }) {
  return (
    <section aria-label="Your plan" className="rounded-2xl bg-[var(--cx-panel)] px-5 py-5">
      <Head plan={plan} onChange={onChange} />
      <Lines plan={plan} current={current} preview={preview} />
      <p className={`mt-4 text-[14px] leading-5 ${MUTED} tabular-nums`}>{thenLine({ plan, change, price, renews, preview })}</p>
    </section>
  )
}

// phones: the summary collapsed to a bar at the bottom: the amount due today and the button
export function MobileBar({ due, button }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
      <div className="flex items-center gap-4">
        <div className="min-w-0 shrink-0">
          <p className={`text-[14px] leading-5 ${MUTED}`}>Due today</p>
          <p className={`text-[20px] leading-7 font-semibold tracking-[-0.02em] ${INK} tabular-nums`}><RollNumber value={due} format={money} /></p>
        </div>
        <div className="min-w-0 flex-1">{button}</div>
      </div>
    </div>
  )
}

// under the button: two small centred lines, the renewal terms and the provider with Terms / Privacy
const link = `rounded ${MUTED} underline decoration-transparent underline-offset-2 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-focus`
export function Footer() {
  return (
    <div className={`mt-3 space-y-1 text-center text-[13px] leading-[18px] ${MUTED}`}>
      <p className="whitespace-nowrap">Renews monthly. Cancel anytime from Billing.</p>
      <p className="flex items-center justify-center gap-1.5">
        <Lock size={12} aria-hidden />
        <span>Secured by Stripe · <a href="#terms" className={link}>Terms</a> · <a href="#privacy" className={link}>Privacy</a></span>
      </p>
    </div>
  )
}
