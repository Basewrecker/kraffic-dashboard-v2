import { Check, Lock, Mail } from 'lucide-react'
import RollNumber from '../../../plan/RollNumber'
import { money, shortDate, signedMoney } from '../../../billing/format.js'
import { WORKSPACE, priceOf } from '../../../billing/state.js'
import { Pending, StatusPill } from '../../../billing/ui.jsx'
import { FlipEngines } from './parts'

// The order summary (billing round 2): a raised surface beside every step. The plan, what it costs against today's,
// "Due today" in display size, the step's button, then the renewal. It stays put; its values roll.
// compact: the phone sheet's body (no frame, no button)
export default function Summary({ plan, current, change, primary, paid = false, wasPrice = null, renews, compact = false }) {
  const price = priceOf(plan.id)
  const due = change.dueToday ?? price
  const vs = current && (change.kind === 'upgrade' || change.kind === 'downgrade')
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] leading-[18px] text-stone-500">{paid ? 'Your plan' : 'Order summary'}</p>
          <p data-ck-sum-name className="mt-1 text-[20px] leading-7 font-semibold tracking-[-0.015em] text-stone-900">{plan.name}</p>
        </div>
        {paid && <StatusPill className="mo-fade mt-0.5"><Check size={12} strokeWidth={2.5} aria-hidden />Paid</StatusPill>}
      </div>
      <p className="mt-1 whitespace-nowrap text-[13px] leading-[18px] text-stone-500 tabular-nums"><b className="font-semibold text-stone-700"><RollNumber value={plan.prompts} /></b> prompts · <b className="font-semibold text-stone-700"><RollNumber value={plan.competitors} /></b> competitors · <b className="font-semibold text-stone-700"><RollNumber value={plan.logins} /></b> logins</p>
      <p className="mt-2.5 text-[13px] leading-[18px] text-stone-500"><FlipEngines engines={plan.engines} size={14} label={<><b className="font-semibold text-stone-700"><RollNumber value={plan.engines.length} /></b> engines</>} /></p>
      <dl className="mt-5 flex flex-col gap-2.5 border-t border-line pt-4 text-[14px] leading-5">
        <div className="flex justify-between gap-3"><dt className="text-stone-600">{plan.name}, monthly</dt><dd className="text-stone-900 tabular-nums"><RollNumber value={price} format={money} /></dd></div>
        {vs && <div className="flex justify-between gap-3"><dt className="text-stone-600">vs {current.name}</dt><dd className="tabular-nums text-stone-600"><b className="font-semibold text-stone-900"><RollNumber value={change.deltas.price} format={signedMoney} /></b>/mo</dd></div>}
        <div className="flex justify-between gap-3"><dt className="text-stone-600">Starts</dt><dd className="font-medium text-stone-900 tabular-nums">{change.deferred ? shortDate(change.startsOn) : 'Today'}</dd></div>
        {/* no tax line unless the invoice has one (pending decision 7) */}
      </dl>
      <div className="mt-4 border-t border-line pt-4">
        <p className="text-[14px] leading-5 text-stone-600">{paid ? 'Paid today' : 'Due today'}</p>
        <Pending as="p" n="decision 6" className="mt-1 flex items-baseline gap-2.5 whitespace-nowrap">
          <span data-ck-due className={`${compact ? 'text-[40px] leading-[44px] tracking-[-0.04em] font-bold' : 'text-display'} tabular-nums text-stone-900`}><RollNumber value={due} format={money} /></span>
          {wasPrice != null && <span className="text-[15px] leading-5 text-stone-500 line-through tabular-nums">{money(wasPrice)}</span>}
        </Pending>
        {wasPrice != null && <p className="mt-1.5 text-[13px] leading-[18px] text-stone-600">The price changed since you opened this page.</p>}
        {/* owner, 2026-11-29: an upgrade charges only the prorated difference today; a downgrade starts at the renewal */}
        {change.deferred
          ? <p className="mt-1.5 text-[13px] leading-[18px] text-stone-600">Starts <b className="font-semibold text-stone-900">{shortDate(change.startsOn)}</b> · no charge today. Then <b className="font-semibold text-stone-900 tabular-nums">{money(price)}</b> per month.</p>
          : change.prorated
            ? <p className="mt-1.5 text-[13px] leading-[18px] text-stone-600 text-pretty">Prorated for the rest of this month · Renews <b className="font-semibold text-stone-900">{shortDate(renews)}</b> at <b className="font-semibold text-stone-900 tabular-nums">{money(price)}</b></p>
            : null}
      </div>
      {primary && <div className="mt-6">{primary}</div>}
      {paid
        ? (
          // where the receipt went (the Details step's "Where it goes", now done)
          <div className="mo-fade mt-5 flex items-start gap-3 rounded-2xl bg-[var(--ck-paper)] px-4 py-3.5" style={{ '--d': '600ms' }}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-tint text-stone-700"><Mail size={17} strokeWidth={1.75} aria-hidden /></span>
            <span className="min-w-0 text-[13px] leading-[18px]">
              <span className="block text-stone-600">Receipt for <b className="font-semibold text-stone-900 tabular-nums">{money(due)}</b> sent to</span>
              <span className="block truncate font-medium text-stone-900">{WORKSPACE.owner}</span>
              <button type="button" className="mt-1.5 rounded text-[13px] font-medium text-ink underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-focus">Download receipt</button>
            </span>
          </div>
        )
        : !compact && <p className="mt-3 text-center text-[13px] leading-[18px] text-stone-500 tabular-nums">{change.prorated || change.deferred ? 'Cancel anytime from Billing' : <>Renews <b className="font-semibold text-stone-700">{shortDate(renews)}</b> at {money(price)} · cancel anytime</>}</p>}
    </>
  )
  if (compact) return <section aria-label="Order summary">{body}</section>
  return (
    <>
      <section data-ck-sum-card aria-label="Order summary" className="rounded-[20px] border border-line bg-[var(--color-surface-raised)] p-6 shadow-[var(--shadow-raised)]">{body}</section>
      {/* the payment step names the provider ("Payments by Stripe", owner 2026-11-29); this line stays short */}
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[12px] leading-4 text-stone-500">
        <span className="inline-flex items-center gap-1"><Lock size={12} aria-hidden />Secure payment</span><span aria-hidden>·</span><span>Cancel anytime</span><span aria-hidden>·</span>
        <a href={`mailto:${WORKSPACE.support}`} className="rounded text-stone-600 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus">Support</a>
      </p>
    </>
  )
}
