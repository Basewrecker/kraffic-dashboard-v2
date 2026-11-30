import { useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { MenuSelect } from '../../../components/ui/MenuSelect'
import { brandOf } from '../../../billing/CardArt'
import { CardMark, LinkBtn, WalletButton, digits, fieldCls, labelCls } from './parts'
import { BankPanel, LinkPanel, MethodTabs } from './PayMethods'

// The checkout's left column, "Pay with" (round 4 + the owner's polish pass). As the payment provider's own Checkout:
// the wallet's official black button when the device has one, "or", the card block (number with the networks' marks:
// the detected one lit, the others dimmed; MM / YY; CVC: the provider's fields, drawn here to look like them),
// Country, then one line: "Receipt to <email> · Edit" left and "+ Add business details" right (company + tax ID open
// under it only when asked for). The billing name and email come from the account.
// A downgrade with a card on file: no fields, the card as one muted line ("Change" opens the card block).
// Payment tabs (owner, 2026-11-30): Card · Bank · Link under the wallet button and "or" (PayMethods.jsx); each tab's
// panel sits where the card block was, and Country, the receipt line and the business details stay under it. A
// downgrade ("Schedule change") shows no tabs.
export const COUNTRIES = [['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'], ['DE', 'Germany'], ['FR', 'France'], ['IN', 'India'], ['NL', 'Netherlands']]

const Err = ({ id, children }) => <p id={id} role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] leading-5 text-negative"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden /><span>{children}</span></p>

// a reveal: height via grid rows (interruptible), the content fades in
function Reveal({ open, children }) {
  return (
    <div className={`cx-reveal grid ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} inert={open ? undefined : ''}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

export default function PayForm({ wallet, walletBusy, onWallet, onFile, cardOnFile, onUseNew, card, setCard, errors, decline, bank, country, setCountry, biz, setBiz, contact, setContact, readOnly, numberRef,
  tabs = false, method = 'card', setMethod, bankAcct, setBankAcct, link, setLink, isNew = false }) {
  const [bizOpen, setBizOpen] = useState(Boolean(biz.company || biz.tax))
  const [editContact, setEditContact] = useState(Boolean(errors.name || errors.email))
  const n = digits(card.number)
  const brand = brandOf(n)
  const cardErr = decline ?? errors.number ?? errors.exp ?? errors.cvc
  const muted = 'text-[14px] leading-5 text-stone-600'
  return (
    <div className="min-w-0">
      <h2 className="text-[15px] leading-5 font-medium text-stone-900">Pay with</h2>

      {onFile ? (
        // the card on file, one muted line
        <p className={`mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 ${muted}`}>
          <CardMark brand={cardOnFile.brand.toLowerCase()} /><span>{cardOnFile.brand} ending <span className="tabular-nums">{cardOnFile.last4}</span> · Expires <span className="tabular-nums">{cardOnFile.exp}</span></span>
          {!readOnly && <><span aria-hidden>·</span><LinkBtn onClick={onUseNew}>Change</LinkBtn></>}
        </p>
      ) : (
        <>
          {wallet && (
            <>
              <div className="mt-4"><WalletButton wallet={wallet} busy={walletBusy} disabled={readOnly} onClick={onWallet} /></div>
              <div className="my-6 flex items-center gap-4 text-[14px] leading-5 text-stone-500"><span aria-hidden className="h-px flex-1 bg-line" />or<span aria-hidden className="h-px flex-1 bg-line" /></div>
            </>
          )}

          {tabs && <div className={wallet ? '' : 'mt-4'}><MethodTabs value={method} onChange={setMethod} disabled={readOnly} /></div>}
          {tabs && method === 'bank' && <div role="tabpanel" id="cx-panel-bank" aria-labelledby="cx-tab-bank" className="cx-panel mt-5"><BankPanel value={bankAcct} set={setBankAcct} errors={errors} isNew={isNew} onCard={() => setMethod('card')} readOnly={readOnly} /></div>}
          {tabs && method === 'link' && <div role="tabpanel" id="cx-panel-link" aria-labelledby="cx-tab-link" className="cx-panel mt-5"><LinkPanel value={link} set={setLink} errors={errors} readOnly={readOnly} /></div>}

          {(!tabs || method === 'card') && <div role={tabs ? 'tabpanel' : undefined} id={tabs ? 'cx-panel-card' : undefined} aria-labelledby={tabs ? 'cx-tab-card' : undefined} className={tabs ? 'cx-panel mt-5' : wallet ? '' : 'mt-4'}>
            <span id="cx-card-label" className={labelCls}>Card information</span>
            <div role="group" aria-labelledby="cx-card-label" className="grid grid-cols-2">
              <div className="relative col-span-2">
                <input ref={numberRef} id="cx-num" aria-label="Card number" aria-invalid={Boolean(decline || errors.number) || undefined} aria-describedby={cardErr ? 'cx-card-err' : undefined}
                  inputMode="numeric" autoComplete="cc-number" disabled={readOnly} placeholder="1234 1234 1234 1234" value={card.number}
                  onChange={(e) => setCard({ number: digits(e.target.value).slice(0, 16).replace(/(.{4})/g, '$1 ').trim() })}
                  className={`${fieldCls(decline || errors.number, 'top')} pr-28 tabular-nums`} />
                {/* the networks the field takes: once the number says which, that one is lit and the others dim */}
                <span className="pointer-events-none absolute right-3.5 top-1/2 z-[3] flex -translate-y-1/2 items-center gap-1">
                  {['visa', 'mastercard', 'amex'].map((x) => <span key={x} className={`cx-brand ${brand && brand !== x ? 'opacity-25 grayscale' : ''}`}><CardMark brand={x} /></span>)}
                </span>
              </div>
              <input id="cx-exp" aria-label="Expiration date (MM / YY)" aria-invalid={Boolean(errors.exp) || undefined} inputMode="numeric" autoComplete="cc-exp" disabled={readOnly} placeholder="MM / YY" value={card.exp}
                onChange={(e) => { const d = digits(e.target.value).slice(0, 4); setCard({ exp: d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d }) }} className={`${fieldCls(errors.exp, 'bl')} tabular-nums`} />
              <input id="cx-cvc" aria-label="Security code (CVC)" aria-invalid={Boolean(errors.cvc) || undefined} inputMode="numeric" autoComplete="cc-csc" disabled={readOnly} placeholder="CVC" value={card.cvc}
                onChange={(e) => setCard({ cvc: digits(e.target.value).slice(0, 4) })} className={`${fieldCls(errors.cvc, 'br')} tabular-nums`} />
            </div>
            {/* declined, or a field left short: inline, right under the card block */}
            {cardErr && <Err id="cx-card-err">{cardErr}{decline && <span className="text-stone-600"> Nothing was charged.</span>}</Err>}
            {bank && <p role="status" className={`mt-2 ${muted}`}>Waiting for your bank. Approve the payment in the window your bank opened.</p>}
          </div>}

          <div className="mt-6">
            <span id="cx-country-label" className={labelCls}>Country or region</span>
            <MenuSelect value={country} onChange={setCountry} groups={[{ items: COUNTRIES.map(([v, l]) => ({ id: v, label: l })) }]} listLabel="Country or region" align="left" portal disabled={readOnly}
              width="w-max min-w-[240px]" className="flex w-full"
              triggerClassName="cx-field inline-flex h-12 w-full items-center justify-between gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[16px] leading-6 text-stone-900 outline-none hover:border-[var(--color-line-strong)] disabled:opacity-60 [&>span]:font-normal" />
          </div>
        </>
      )}

      {/* one line under the country: where the receipt goes (from the account) · + Add business details */}
      <div className="mt-4">
        {!editContact && (
          <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${muted}`}>
            <p className="flex min-w-0 flex-wrap items-center gap-x-2"><span className="min-w-0 break-all">Receipt to {contact.email}</span>{!readOnly && <><span aria-hidden>·</span><LinkBtn onClick={() => setEditContact(true)}>Edit</LinkBtn></>}</p>
            {!onFile && !bizOpen && <LinkBtn quiet disabled={readOnly} onClick={() => setBizOpen(true)}>+ Add business details</LinkBtn>}
          </div>
        )}
        <Reveal open={editContact}>
          <div className="grid grid-cols-1 gap-4 pb-1 sm:grid-cols-2">
            <div>
              <label htmlFor="cx-name" className={labelCls}>Billing name</label>
              <input id="cx-name" autoComplete="name" value={contact.name} onChange={(e) => setContact({ name: e.target.value })} className={fieldCls(errors.name)} aria-invalid={Boolean(errors.name) || undefined} />
              {errors.name && <Err>{errors.name}</Err>}
            </div>
            <div>
              <label htmlFor="cx-email" className={labelCls}>Receipt email</label>
              <input id="cx-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ email: e.target.value })} className={fieldCls(errors.email)} aria-invalid={Boolean(errors.email) || undefined} />
              {errors.email && <Err>{errors.email}</Err>}
            </div>
          </div>
        </Reveal>
        {!onFile && (
          <Reveal open={bizOpen}>
            <div className={`grid grid-cols-1 gap-4 pb-1 sm:grid-cols-2 ${editContact ? 'pt-4' : 'pt-5'}`}>
              <div><label htmlFor="cx-company" className={labelCls}>Company name</label><input id="cx-company" autoComplete="organization" disabled={readOnly} value={biz.company} onChange={(e) => setBiz({ company: e.target.value })} className={fieldCls(false)} /></div>
              <div><label htmlFor="cx-tax" className={labelCls}>Tax ID</label><input id="cx-tax" disabled={readOnly} placeholder="Optional" value={biz.tax} onChange={(e) => setBiz({ tax: e.target.value })} className={fieldCls(false)} /></div>
            </div>
          </Reveal>
        )}
        {editContact && !onFile && !bizOpen && <div className="mt-4 text-right"><LinkBtn quiet disabled={readOnly} onClick={() => setBizOpen(true)}>+ Add business details</LinkBtn></div>}
      </div>
    </div>
  )
}
