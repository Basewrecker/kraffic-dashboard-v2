import RollNumber from '../../../plan/RollNumber'
import { money, shortDate } from '../../../billing/format.js'
import { limitsLine } from '../../../billing/change.js'
import { LinkBtn } from './parts'

// The checkout's summary, round 4 + the owner's polish pass: a quiet panel (a step off the page, 16px corners, no
// shadow). On top the plan and what changes in one muted line ("200 → 300 prompts · 5 → 10 competitors") with a plain
// "Change". Then the amount paid today, big (it matches the button), "Prorated for the rest of this month" under it,
// and one quiet row: "Then $6,000/mo from Dec 27". Then the terms, the one black button and the Stripe line (`action`).
// A downgrade: $0 today, "Starts Dec 27 · no charge today". The amounts roll when they change.
// Phones: the panel collapses to a bar at the bottom (MobileBar: the amount + the button) and a short plan strip on top.

const PlanHead = ({ plan, current, onChange }) => (
  <>
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="text-[15px] leading-5 font-medium text-stone-900">{plan.name}</h2>
      {onChange && <LinkBtn muted onClick={onChange}>Change</LinkBtn>}
    </div>
    <p className="mt-1 text-[14px] leading-5 text-stone-500 tabular-nums">{limitsLine(plan, current && current.id !== plan.id ? current : null)}</p>
  </>
)
const thenLine = (change, renews) => `/mo from ${shortDate(change.deferred ? change.startsOn : renews)}`
const Then = ({ change, price, wasPrice, renews }) => (
  <p className="flex items-baseline justify-between gap-4 whitespace-nowrap text-[14px] leading-5">
    <span className="text-stone-500">Then</span>
    <span className="text-stone-600 tabular-nums"><span className="text-stone-900"><RollNumber value={price} format={money} /></span>{wasPrice != null && <span className="ml-1.5 text-stone-400 line-through">{money(wasPrice)}</span>}{thenLine(change, renews)}</span>
  </p>
)
const dueNote = (change) => (change.deferred ? `Starts ${shortDate(change.startsOn)} · no charge today` : change.prorated ? 'Prorated for the rest of this month' : null)

export default function Summary({ plan, current, change, price, due, wasPrice = null, renews, onChange, action = null }) {
  return (
    <section aria-label="Order summary" className="rounded-2xl bg-[var(--cx-panel)] p-8">
      <PlanHead plan={plan} current={current} onChange={onChange} />
      <div className="mt-6 border-t border-[var(--cx-panel-line)] pt-6">
        <p className="text-[15px] leading-5 font-medium text-stone-900">Due today</p>
        <p className="mt-1 text-[40px] leading-[44px] font-semibold tracking-[-0.03em] text-stone-900 tabular-nums"><RollNumber value={due} format={money} /></p>
        {dueNote(change) && <p className="mt-1 text-[14px] leading-5 text-stone-500">{dueNote(change)}</p>}
      </div>
      <div className="mt-5 border-t border-[var(--cx-panel-line)] pt-4">
        <Then change={change} price={price} wasPrice={wasPrice} renews={renews} />
        {wasPrice != null && <p className="mt-2 text-[14px] leading-5 text-stone-600">The price changed since you opened this page.</p>}
      </div>
      {action}
    </section>
  )
}

// phones: the plan as a short strip on top of the form
export function MobileHead({ plan, current, change, price, wasPrice, renews, onChange }) {
  return (
    <section aria-label="Your plan" className="rounded-2xl bg-[var(--cx-panel)] px-5 py-4">
      <PlanHead plan={plan} current={current} onChange={onChange} />
      <div className="mt-3 border-t border-[var(--cx-panel-line)] pt-3"><Then change={change} price={price} wasPrice={wasPrice} renews={renews} /></div>
    </section>
  )
}

// phones: the summary collapsed to a bar at the bottom: the amount due today and the button
export function MobileBar({ due, button }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
      <div className="flex items-center gap-4">
        <div className="min-w-0 shrink-0">
          <p className="text-[14px] leading-5 text-stone-500">Due today</p>
          <p className="text-[20px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 tabular-nums"><RollNumber value={due} format={money} /></p>
        </div>
        <div className="min-w-0 flex-1">{button}</div>
      </div>
    </div>
  )
}

// the terms, above the button (Terms / Privacy links)
export function Terms() {
  return (
    <p className="text-[13px] leading-[18px] text-stone-500 text-pretty">
      Renews monthly until you cancel. Cancel anytime from Billing.{' '}
      <a href="#terms" className="rounded text-stone-600 underline decoration-[var(--color-line-strong)] underline-offset-2 outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">Terms</a>{' · '}
      <a href="#privacy" className="rounded text-stone-600 underline decoration-[var(--color-line-strong)] underline-offset-2 outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus">Privacy</a>
    </p>
  )
}
