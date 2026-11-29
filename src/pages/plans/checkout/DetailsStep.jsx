import { useEffect, useRef, useState } from 'react'
import { FileDown, Mail } from 'lucide-react'
import Select from '../../../components/ui/Select'
import Logo from '../../../components/ui/Logo'
import { addMonths, money, period, shortDate } from '../../../billing/format.js'
import { WORKSPACE, priceOf } from '../../../billing/state.js'
import { Pending } from '../../../billing/ui.jsx'
import { Field, Heading, fieldCls } from './parts'

// Step 2 · Billing details (billing round 2): the form on the left, a live invoice beside it that fills in as they
// type (seller, invoice number to come, bill-to, the line, the total, the date due). Fields prefilled from the account
// say so until they're edited.
export const COUNTRIES = [['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'], ['DE', 'Germany'], ['FR', 'France'], ['IN', 'India'], ['NL', 'Netherlands']]
export const ACCOUNT = { name: 'Maya Chen', company: 'Dermasuri Skincare Inc.', email: WORKSPACE.owner, country: 'US', tax: '' }
const countryName = (c) => COUNTRIES.find(([k]) => k === c)?.[1] ?? c

// a line of the bill-to (round 3): it follows the field live. Each edit briefly highlights the line; a value that
// arrives whole (a country picked, a field pasted or retyped) types itself in, left to right (clip-path, one step per
// character). A quiet placeholder bar while empty. Reduced motion: the value, no highlight
function Fill({ v, w = 'w-32', strong = false }) {
  const was = useRef(v)
  const [edit, setEdit] = useState({ n: 0, typed: false })
  useEffect(() => {
    const a = was.current ?? '', b = v ?? ''
    was.current = v
    if (a === b) return
    const oneKey = Math.abs(a.length - b.length) === 1 && (a.startsWith(b) || b.startsWith(a))
    setEdit((e) => ({ n: e.n + 1, typed: !oneKey }))
  }, [v])
  if (!v) return <span aria-hidden className={`my-[5px] block h-2.5 rounded-full bg-tint ${w}`} />
  return (
    <span className={`block truncate ${strong ? 'font-semibold text-stone-900' : 'text-stone-600'}`}>
      <span key={edit.n} className={`inline-block max-w-full truncate align-top ${edit.n ? 'ck3-hl' : ''} ${edit.typed ? 'ck3-type' : ''}`} style={edit.typed ? { '--ck3-n': Math.max(4, Math.min(24, v.length)) } : undefined}>{v}</span>
    </span>
  )
}

function Invoice({ v, plan, change, current }) {
  const price = priceOf(plan.id)
  const issued = change.startsOn
  // an upgrade's invoice is the prorated difference for the rest of this period (owner, 2026-11-29); else the month
  const amount = change.prorated ? change.dueToday : price
  const ends = addMonths(change.startsOn, 1)
  return (
    <section aria-label="Invoice preview" className="relative overflow-hidden rounded-[20px] border border-line bg-[var(--color-surface-raised)] shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-4 px-6 pb-5 pt-6 md:px-7">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <div className="min-w-0">
            <p className="text-[15px] leading-5 font-semibold text-stone-900">{WORKSPACE.product}</p>
            <p className="text-[12px] leading-4 text-stone-500">{WORKSPACE.legalName}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[20px] leading-6 font-semibold tracking-[-0.015em] text-stone-900">Invoice</p>
          <p className="mt-0.5 text-[12px] leading-4 text-stone-500 tabular-nums">INV-<span className="tracking-[0.12em]">••••</span> · numbered when paid</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-4 border-y border-[var(--div)] bg-[var(--ck-paper)] px-6 py-4 text-[12px] leading-4 md:px-7">
        <div><dt className="text-stone-500">Issued</dt><dd className="mt-1 text-[13px] leading-[18px] font-medium text-stone-900 tabular-nums">{shortDate(issued, '2000-01-01')}</dd></div>
        <div><dt className="text-stone-500">Due</dt><dd className="mt-1 text-[13px] leading-[18px] font-medium text-stone-900 tabular-nums">{change.deferred ? shortDate(issued, '2000-01-01') : 'On receipt'}</dd></div>
        <div className="text-right"><dt className="text-stone-500">Amount</dt><dd className="mt-1 text-[13px] leading-[18px] font-semibold text-stone-900 tabular-nums">{money(amount)}</dd></div>
      </dl>
      <div className="grid grid-cols-2 gap-6 px-6 py-5 text-[13px] leading-5 md:px-7">
        <div className="min-w-0">
          <p className="text-[12px] leading-4 text-stone-500">Bill to</p>
          <div className="mt-1.5">
            <Fill v={v.name} w="w-28" strong />
            <Fill v={v.company} w="w-40" />
            <Fill v={v.email} w="w-36" />
            <Fill v={countryName(v.country)} w="w-24" />
            {v.tax && <Fill v={`Tax ID ${v.tax}`} />}
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-[12px] leading-4 text-stone-500">From</p>
          <div className="mt-1.5 text-stone-600">
            <span className="block font-semibold text-stone-900">{WORKSPACE.legalName}</span>
            <span className="block truncate">{WORKSPACE.support}</span>
          </div>
        </div>
      </div>
      <div className="px-6 md:px-7">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 border-b border-line pb-2 text-[12px] leading-4 text-stone-500"><span>Description</span><span>Amount</span></div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-3.5 text-[13px] leading-5">
          <div className="min-w-0">
            <p key={plan.id} className="ck-type font-medium text-stone-900">{change.prorated ? <>{plan.name}, prorated</> : <>{plan.name} plan, monthly</>}</p>
            <p className="text-[12px] leading-4 text-stone-500 tabular-nums">{period(issued, ends, '2000-01-01')}{change.prorated && current ? <> · the difference from {current.name} for the rest of this month</> : ' · Qty 1'}</p>
          </div>
          <span className="font-medium text-stone-900 tabular-nums">{money(amount)}</span>
        </div>
        {change.prorated && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 border-t border-[var(--div)] py-3 text-[13px] leading-5 text-stone-500">
            <span className="min-w-0">Then {plan.name} plan, monthly, from {shortDate(ends)}</span>
            <span className="tabular-nums">{money(price)}/mo</span>
          </div>
        )}
        <div className="flex flex-col gap-1.5 border-t border-line py-3.5 text-[13px] leading-5">
          <div className="flex justify-between text-stone-600"><span>Subtotal</span><span className="tabular-nums">{money(amount)}</span></div>
          {/* no tax line until decision 7 */}
          <div className="flex justify-between text-stone-600"><span>Total</span><span className="tabular-nums">{money(amount)}</span></div>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-line bg-[var(--ck-paper)] px-6 py-4 md:px-7">
        <span className="text-[14px] leading-5 font-semibold text-stone-900">Amount due</span>
        <Pending as="span" n="decision 7" className="text-[24px] leading-7 font-bold tracking-[-0.02em] text-stone-900 tabular-nums">{money(amount)} <span className="text-[12px] font-medium tracking-normal text-stone-500">USD</span></Pending>
      </div>
      <p className="px-6 py-3 text-[12px] leading-4 text-stone-500 md:px-7">Questions about this invoice? Email {WORKSPACE.support}.</p>
    </section>
  )
}

// where the invoice goes once paid: the receipt to the email typed above (it follows the field), and the PDF in Billing
function WhereItGoes({ email }) {
  return (
    <section aria-label="Where it goes" className="enter mt-4 rounded-[20px] border border-line bg-surface px-6 py-5 md:px-7" style={{ '--i': 3 }}>
      <h2 className="text-[14px] leading-5 font-semibold text-stone-900">Where it goes</h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 text-[13px] leading-[18px] sm:grid-cols-2">
        <li className="flex min-w-0 items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-tint text-stone-700"><Mail size={17} strokeWidth={1.75} aria-hidden /></span>
          <span className="min-w-0 flex-1"><span className="block text-stone-600">Receipt by email to</span><Fill v={email} w="w-36" strong /></span>
        </li>
        <li className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-tint text-stone-700"><FileDown size={17} strokeWidth={1.75} aria-hidden /></span>
          <span className="min-w-0"><span className="block text-stone-600">Download PDF any time</span><span className="block font-semibold text-stone-900">from Billing</span></span>
        </li>
      </ul>
    </section>
  )
}

// the invoices already sent (a subscriber): the details above apply from the next one
function Recent({ invoices }) {
  if (!invoices?.length) return null
  return (
    <section aria-label="Recent invoices" className="enter rounded-[20px] border border-line bg-surface px-6 py-5 md:px-7" style={{ '--i': 3 }}>
      <h2 className="text-[14px] leading-5 font-semibold text-stone-900">Recent invoices</h2><p className="text-[12px] leading-4 text-stone-500">Sent to {WORKSPACE.owner}. The details above apply from this invoice on.</p>
      <ul className="mt-3 text-[13px] leading-5">
        {invoices.slice(0, 3).map((i) => (
          <li key={i.number} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-t border-[var(--div)] py-2.5 first:border-t-0 tabular-nums">
            <span className="min-w-0 truncate text-stone-600"><span className="font-medium text-stone-900">{i.number}</span> · {shortDate(i.date)}</span>
            <span className="font-medium text-stone-900">{money(i.amount)}</span>
            <span className="rounded-full bg-tint px-2 text-[12px] leading-5 text-stone-600">{i.status}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function DetailsStep({ v, set, errors, readOnly, plan, change, invoices, current }) {
  const from = (k) => v[k] && v[k] === ACCOUNT[k]
  return (
    <>
      <div className="min-w-0">
        <Heading sub="These go on your invoices. Edit anything that should read differently.">Billing details</Heading>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
          <form className="enter flex flex-col gap-5 rounded-[20px] border border-line bg-surface p-6 md:p-7" style={{ '--i': 1 }} onSubmit={(e) => e.preventDefault()} aria-label="Billing details">
            <Field id="ck-name" label="Billing name" account={from('name')} error={errors.name}><input id="ck-name" autoComplete="name" disabled={readOnly} value={v.name} onChange={(e) => set({ name: e.target.value })} className={fieldCls(errors.name)} /></Field>
            <Field id="ck-company" label="Company" optional account={from('company')}><input id="ck-company" autoComplete="organization" disabled={readOnly} value={v.company} onChange={(e) => set({ company: e.target.value })} className={fieldCls()} /></Field>
            <Field id="ck-email" label="Email for receipts" account={from('email')} error={errors.email}><input id="ck-email" type="email" autoComplete="email" disabled={readOnly} value={v.email} onChange={(e) => set({ email: e.target.value })} className={fieldCls(errors.email)} /></Field>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Field id="ck-country" label="Country"><Select label="Country" value={v.country} onChange={(c) => set({ country: c })} options={COUNTRIES} size="md" className="flex w-full [&_button]:!h-11 [&_button]:!rounded-xl" disabled={readOnly} /></Field>
              <Pending as="div" n="decision 7"><Field id="ck-tax" label="VAT or tax ID" optional><input id="ck-tax" disabled={readOnly} value={v.tax} onChange={(e) => set({ tax: e.target.value })} placeholder="GB123456789" className={fieldCls()} /></Field></Pending>
            </div>
            <p className="text-[12px] leading-4 text-stone-500 text-pretty">Changes here apply to this invoice and the ones after it. Past invoices stay as they were.</p>
          </form>
          <Recent invoices={invoices} />
          </div>
          <div className="min-w-0"><div className="enter" style={{ '--i': 2 }}><Invoice v={v} plan={plan} change={change} current={current} /></div><WhereItGoes email={v.email} /></div>
        </div>
      </div>
    </>
  )
}
