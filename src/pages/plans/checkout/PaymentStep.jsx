import { useRef, useState } from 'react'
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react'
import CardArt, { BrandMark, brandOf } from '../../../billing/CardArt'
import { money, shortDate } from '../../../billing/format.js'
import { priceOf } from '../../../billing/state.js'
import { Pending } from '../../../billing/ui.jsx'
import Logo from '../../../components/ui/Logo'
import SiteLogo from '../../../components/ui/SiteLogo'
import { Field, Heading, digits, fieldCls } from './parts'

// Step 3 · Payment (billing round 2). The wallets as proper buttons, "or pay by card", then the card picture as the
// hero beside the card fields: it leans toward the pointer, the brand arrives once the number tells us, the last 4 and
// the expiry fill in, the name types in live, and it turns over for the security code. Under it, "What happens next".
// A subscriber's downgrade charges nothing today: the card on file is shown instead of the fields.

const AppleMark = () => <svg aria-hidden viewBox="0 0 16 18" width="17" height="19" className="-mt-0.5 fill-current"><path d="M13.2 9.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8-.7 0-1.7-.8-2.7-.7C4.8 4.9 3.5 5.7 2.8 7c-1.5 2.6-.4 6.4 1 8.5.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.7.7s1.8-1 2.5-2c.8-1.2 1.1-2.3 1.1-2.4 0 0-2.2-.8-2.2-3.6zM11.2 3.4C11.8 2.7 12.1 1.8 12 .9c-.8 0-1.8.5-2.4 1.2-.5.6-1 1.5-.9 2.4.9.1 1.8-.4 2.5-1.1z" /></svg>
// Google's "G", in its own four colours (brand tokens, index.css)
const GMark = () => (
  <svg aria-hidden viewBox="0 0 48 48" width="19" height="19">
    <path fill="var(--gpay-blue)" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11c-.5 2.5-1.9 4.7-4.1 6.1v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15.2z" />
    <path fill="var(--gpay-green)" d="M24 44c5.5 0 10.2-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.1 39.5 16 44 24 44z" />
    <path fill="var(--gpay-yellow)" d="M12.6 27.6c-.4-1.2-.6-2.4-.6-3.6s.2-2.5.6-3.6v-5.3H5.8C4.6 17.6 4 20.7 4 24s.6 6.4 1.8 8.9l6.8-5.3z" />
    <path fill="var(--gpay-red)" d="M24 12c3 0 5.7 1 7.8 3l5.8-5.8C34.2 6 29.5 4 24 4 16 4 9.1 8.5 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12z" />
  </svg>
)

// "What happens next": today → the renewal → cancel anytime, drawn left to right (top to bottom on phones)
function Next({ plan, current, change, renews }) {
  const price = priceOf(plan.id)
  const items = change.deferred
    ? [['Today', <>Nothing charged. You keep <b className="font-semibold text-stone-900">{current.name}</b> until then.</>],
      [shortDate(change.startsOn), <><b className="font-semibold text-stone-900">{plan.name}</b> starts and <b className="font-semibold text-stone-900 tabular-nums">{money(price)}</b> is charged.</>],
      ['Anytime', <>Cancel or change plans from Billing.</>]]
    : [['Today', <><b className="font-semibold text-stone-900 tabular-nums">{money(change.dueToday)}</b> charged{change.prorated ? ', prorated for the rest of this month' : ''}. {current && change.kind === 'upgrade' ? <>Access upgraded instantly.</> : <>Your plan starts right away.</>}</>],
      // no 7-day reminder exists in the app (round 3 check): the app only promises a reminder "before each charge"
      [shortDate(renews), <>Renews at <b className="font-semibold text-stone-900 tabular-nums">{money(price)}</b>. We email you before each renewal.</>],
      ['Anytime', <>Cancel from Billing. No calls, no forms.</>]]
  return (
    <section aria-label="What happens next" className="enter mt-8 rounded-[20px] border border-line bg-surface p-6 md:p-7" style={{ '--i': 4 }}>
      <h2 className="text-[16px] leading-6 font-semibold text-stone-900">What happens next</h2>
      <ol className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-0">
        {items.map(([when, what], k) => (
          <li key={k} className="relative flex gap-3 md:flex-col md:gap-0 md:pr-6">
            {/* the dot and the line to the next one */}
            <span className="relative flex shrink-0 flex-col items-center md:flex-row md:items-center">
              <span className={`relative z-[1] grid h-3.5 w-3.5 place-items-center rounded-full ${k === 0 ? 'bg-ink' : 'border-2 border-[var(--color-line-strong)] bg-surface'}`} />
              {k < items.length - 1 && <span aria-hidden className="ck-line-x absolute left-[6px] top-3.5 h-[calc(100%+20px)] w-[2px] bg-[var(--color-line)] md:static md:ml-2 md:h-[2px] md:w-auto md:flex-1" style={{ '--d': `${300 + k * 160}ms` }} />}
            </span>
            <span className="min-w-0 md:mt-3">
              <span className="block text-[13px] leading-[18px] font-semibold text-stone-900 tabular-nums">{when}</span>
              <span className="mt-1 block text-[14px] leading-5 text-stone-600 text-pretty">{what}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

// "We accept" (round 3): the card networks the form takes, the wallets when they're offered here, and who processes
// the payment (owner, 2026-11-29: "Payments by Stripe", which overrides the old "clients never see Stripe" note)
const Tile = ({ children, label }) => <li title={label} aria-label={label} className="grid h-9 min-w-[52px] place-items-center rounded-lg border border-line bg-[var(--color-surface-raised)] px-2.5">{children}</li>
function Accepts({ wallets }) {
  return (
    <div className="enter mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" style={{ '--i': 4 }}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] leading-[18px] text-stone-500">We accept</span>
        <ul className="flex flex-wrap items-center gap-1.5">
          <Tile label="Visa"><BrandMark brand="visa" light={false} /></Tile>
          <Tile label="Mastercard"><BrandMark brand="mastercard" light={false} /></Tile>
          <Tile label="American Express"><BrandMark brand="amex" light={false} /></Tile>
          {wallets && <Tile label="Apple Pay"><span className="inline-flex items-center gap-0.5 text-[14px] font-semibold text-stone-900"><AppleMark />Pay</span></Tile>}
          {wallets && <Tile label="Google Pay"><span className="inline-flex items-center gap-1 text-[14px] font-semibold text-stone-900"><GMark />Pay</span></Tile>}
        </ul>
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] leading-4 text-stone-500"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Lock size={12} aria-hidden />Encrypted, never stored on our servers</span><span className="inline-flex items-center gap-1.5 whitespace-nowrap">Payments by <SiteLogo domain="stripe.com" name="Stripe" className="h-4 w-4 rounded-[4px]" initialClass="text-[8px]" /><b className="font-semibold text-stone-700">Stripe</b></span></p>
    </div>
  )
}

export default function PaymentStep({ plan, current, change, renews, card, setCard, errors, decline, bank, onTryAnother, onApprove, onWallet, wallet, readOnly, numberRef, onCardFile, onFile = false }) {
  const stage = useRef(null)
  const [focus, setFocus] = useState(null)
  const n = digits(card.number)
  const brand = brandOf(n)
  const f = (z) => ({ onFocus: () => setFocus(z), onBlur: () => setFocus((x) => (x === z ? null : x)) })
  return (
    <>
      <div className="min-w-0">
        <Heading sub={change.deferred ? <>Nothing is charged today. {onFile ? 'Your card on file' : 'The card below'} pays for {plan.name} from <b className="font-semibold text-stone-900">{shortDate(change.startsOn)}</b>.</> : change.prorated ? <>You’re charged <b className="font-semibold text-stone-900 tabular-nums">{money(change.dueToday)}</b> today, prorated for the rest of this month, then <span className="tabular-nums">{money(priceOf(plan.id))}</span> each month from {shortDate(renews)}.</> : <>You’re charged <b className="font-semibold text-stone-900 tabular-nums">{money(change.dueToday)}</b> today, then <span className="tabular-nums">{money(priceOf(plan.id))}</span> each month until you cancel.</>}>Payment</Heading>

        {!onFile && !change.deferred && (
          <>
            {/* the wallets: proper buttons, outlined so the page keeps one black primary (Pay). Card only in v1 */}
            <Pending as="div" n="card only in v1" className="enter grid grid-cols-1 gap-3 sm:grid-cols-2" style={{ '--i': 1 }}>
              {[['apple', 'Apple Pay', <AppleMark key="a" />], ['google', 'Google Pay', <GMark key="g" />]].map(([id, name, mark]) => (
                <button key={id} type="button" disabled={readOnly || Boolean(wallet)} onClick={() => onWallet(id)} aria-label={`Pay with ${name}`} aria-busy={wallet === id || undefined}
                  className="lift inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-raised)] text-[17px] leading-5 font-semibold tracking-[-0.01em] text-stone-900 outline-none transition-[border-color,transform] duration-200 enabled:hover:border-ink focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-60">
                  {wallet === id ? <><span aria-hidden className="ck-spin h-4 w-4 rounded-full border-2 border-[var(--color-line-strong)] border-t-[var(--ink)]" /><span className="text-[14px] font-medium">Confirming in {name}…</span></> : <>{mark}<span>Pay</span></>}
                </button>
              ))}
            </Pending>
            <div className="enter my-6 flex items-center gap-4 text-[13px] leading-[18px] text-stone-500" style={{ '--i': 2 }}><span className="h-px flex-1 bg-line" />or pay by card<span className="h-px flex-1 bg-line" /></div>
          </>
        )}

        {onFile ? (
          <div className="enter flex flex-col items-center gap-6 rounded-[20px] border border-line bg-[var(--ck-stage)] p-8 md:flex-row md:items-center md:gap-12 md:p-12" style={{ '--i': 1 }}>
            <CardArt size="xl" tilt last4="4242" brand="visa" exp="04/28" name="Maya Chen" seller={<Logo size={30} />} className="md:!max-w-[480px]" />
            <div className="min-w-0">
              <p className="text-[13px] leading-[18px] text-stone-500">Card on file</p>
              <p className="mt-1 flex items-center gap-2 text-[18px] leading-6 font-semibold text-stone-900"><BrandMark brand="visa" light={false} />ending <span className="tabular-nums">4242</span></p>
              <p className="mt-1 text-[14px] leading-5 text-stone-600 tabular-nums">Expires 04/28</p>
              <button type="button" onClick={onCardFile} className="mt-4 rounded text-[13px] font-medium text-ink underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-focus">Use another card</button>
              {/* what changes on the renewal date, so the switch is confirmed knowingly */}
              {current && (
                <dl className="mt-6 grid grid-cols-[auto_auto] gap-x-6 gap-y-2 border-t border-line pt-4 text-[13px] leading-[18px] tabular-nums">
                  <dt className="col-span-2 mb-1 text-stone-500">On {shortDate(change.startsOn)}</dt>
                  {[['Prompts', 'prompts'], ['Competitors', 'competitors'], ['Logins', 'logins']].map(([l, k]) => (
                    <div key={k} className="contents"><dt className="text-stone-600">{l}</dt><dd className="text-stone-600">{current[k]} → <b className="font-semibold text-stone-900">{plan[k]}</b></dd></div>
                  ))}
                  {change.removed.length > 0 && <div className="contents"><dt className="text-stone-600">AI engines</dt><dd className="text-stone-600">Drops <b className="font-semibold text-stone-900">{change.removed.map((e) => e.label).join(', ')}</b></dd></div>}
                </dl>
              )}
            </div>
          </div>
        ) : (
          <div ref={stage} className="enter grid grid-cols-1 items-center gap-8 rounded-[20px] border border-line bg-[var(--ck-stage)] p-6 md:p-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] xl:gap-7" style={{ '--i': 3 }}>
            {/* the card: the hero */}
            <div className="flex justify-center">
              <CardArt size="xl" tilt stage={stage} number={card.number} name={card.name} exp={card.exp} cvc={card.cvc} flipped={focus === 'cvc'} focus={focus === 'cvc' ? null : focus} seller={<Logo size={30} />} />
            </div>
            {/* the provider's card fields in the app, drawn to match our inputs */}
            <div className="flex flex-col gap-4">
              <Field id="ck-num" label="Card number" error={errors.number}>
                <div className="relative">
                  <input ref={numberRef} id="ck-num" inputMode="numeric" autoComplete="cc-number" disabled={readOnly} placeholder="1234 1234 1234 1234" value={card.number} {...f('number')}
                    onChange={(e) => setCard({ number: digits(e.target.value).slice(0, 16).replace(/(.{4})/g, '$1 ').trim() })} className={`${fieldCls(errors.number || decline)} pr-14 tabular-nums tracking-[0.02em]`} />
                  <span key={brand ?? 'none'} className="card-brand-in absolute right-3.5 top-1/2 -translate-y-1/2"><BrandMark brand={brand} light={false} /></span>
                </div>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field id="ck-exp" label="Expiry" error={errors.exp}><input id="ck-exp" inputMode="numeric" autoComplete="cc-exp" disabled={readOnly} placeholder="MM / YY" value={card.exp} {...f('exp')} onChange={(e) => { const d = digits(e.target.value).slice(0, 4); setCard({ exp: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }) }} className={`${fieldCls(errors.exp)} tabular-nums`} /></Field>
                <Field id="ck-cvc" label="Security code" error={errors.cvc}><input id="ck-cvc" inputMode="numeric" autoComplete="cc-csc" disabled={readOnly} placeholder="CVC" value={card.cvc} {...f('cvc')} onChange={(e) => setCard({ cvc: digits(e.target.value).slice(0, 4) })} className={`${fieldCls(errors.cvc)} tabular-nums`} /></Field>
              </div>
              <Field id="ck-cname" label="Name on card" error={errors.cname}><input id="ck-cname" autoComplete="cc-name" disabled={readOnly} value={card.name} {...f('name')} onChange={(e) => setCard({ name: e.target.value })} className={fieldCls(errors.cname)} /></Field>
              <label className="flex items-start gap-2.5 text-[13px] leading-[18px] text-stone-700">
                <input type="checkbox" checked readOnly disabled className="mt-0.5 h-4 w-4 accent-[var(--ink)]" />
                <span><span className="font-medium text-stone-900">Save card for renewals</span><span className="block text-[12px] leading-4 text-stone-500">Needed for a subscription: we charge this card each month until you cancel.</span></span>
              </label>
            </div>
          </div>
        )}

        {/* declined: the reason and a way out, right under the card */}
        {decline && (
          <div role="alert" className="ck-reveal mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-[14px] leading-5 text-negative"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden /><span>{decline} <span className="text-stone-600">Nothing was charged.</span></span></p>
            <button type="button" onClick={onTryAnother} className="h-9 shrink-0 rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-stone-900 outline-none transition-colors duration-150 hover:border-[var(--color-line-strong)] hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus">Try another card</button>
          </div>
        )}
        {bank && (
          <div role="status" className="ck-reveal mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-[14px] leading-5 text-stone-700"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-stone-600" aria-hidden />Your bank needs to approve this payment. A window from your bank opens to confirm it.</p>
            <button type="button" onClick={onApprove} className="h-9 shrink-0 rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-stone-900 outline-none transition-colors duration-150 hover:border-[var(--color-line-strong)] hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus">Approve with my bank</button>
          </div>
        )}

        <Accepts wallets={!onFile && !change.deferred} />
        <Next plan={plan} current={current} change={change} renews={renews} />
      </div>
    </>
  )
}
