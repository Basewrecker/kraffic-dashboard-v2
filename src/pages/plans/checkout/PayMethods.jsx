import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, CreditCard, Info, Landmark, Search } from 'lucide-react'
import { WORKSPACE } from '../../../billing/state.js'
import { CardMark, LinkBtn, digits, fieldCls, labelCls } from './parts'

// The checkout's payment methods (owner, 2026-11-30: "payment tabs: Card · Bank · Link; no SEPA"). Under "Pay with",
// after the wallet button and "or": a tab row shaped like the payment provider's own (three equal tiles, an icon over a
// label, the selected one outlined in ink), then that method's panel. Remembered in ?method=card|bank|link.
//   Card   the grouped card block (PayForm.jsx)
//   Bank   a US bank account (a direct debit; never SEPA, no IBAN): "Search for your bank", a short grid of sample
//          banks, "Enter bank details manually instead" (routing number, account number, account holder), the mandate
//          line. A new signup reads the bank notice first (BANK_NOTICE); a subscriber changing plans a shorter line.
//   Link   the provider's saved-payment wallet: the receipt email, "Continue with Link", a one-time code (6 boxes), then
//          the saved card, selected. "What is Link?" in a dark tip.
// MOCK: every field is drawn here to look like the provider's; the app mounts the provider's own element in its place.
// Previews: ?bankstep=manual|connected · ?linkstep=code|saved (the panel's own steps, for the screenshots).
export const METHODS = [['card', 'Card', CreditCard], ['bank', 'Bank', Landmark], ['link', 'Link', null]]
export const methodOf = (asked) => (METHODS.some(([id]) => id === asked) ? asked : 'card')

// The bank notice. The wording is the app's own (app repo, branch feature/billing,
// components/dashboard-redesign/billing/checkout-page.tsx `BANK_NOTICE`, and return-page.tsx for a plan change):
// a bank payment takes days, and nothing changes until it clears (owner, 2026-11-30).
export const BANK_WAIT = 'Bank payments take 3–5 business days. Your plan starts once it clears.' // the notice without its last sentence (the "Payment on its way" screen)
export const BANK_NOTICE = `${BANK_WAIT} Pay by card to start now.`
export const BANK_NOTICE_CHANGE = 'Bank payments take 3–5 business days. Your plan changes once it clears.'
// INVENTED COPY, FOR LEGAL REVIEW (the debit mandate; the provider supplies its own text in the app)
export const mandate = () => `By continuing, you authorise ${WORKSPACE.legalName} to debit your account for this and future payments under your plan’s terms.`
// INVENTED COPY
const LINK_TIP = 'Link saves your payment details with our payment provider, so next time you pay with a one-time code instead of typing your card.'

// SAMPLE banks, INVENTED names (not real banks, no logos): neutral monogram tiles. The app shows the provider's list.
export const BANKS = [
  { id: 'alder', name: 'Alder Bank' }, { id: 'brightwater', name: 'Brightwater' }, { id: 'cinder', name: 'Cinder & Co.' },
  { id: 'dovetail', name: 'Dovetail Credit Union' }, { id: 'eastlake', name: 'Eastlake Trust' }, { id: 'fernhill', name: 'Fernhill Savings' },
]
// SAMPLE: the account a picked bank hands back (billing/state.js BANK: the same last 4 as the Billing page's debit)
export const SAMPLE_ACCOUNT = { type: 'Checking', last4: '6789' }
// SAMPLE: the card Link has saved (the card on file in the Billing sample)
export const LINK_CARD = { brand: 'Visa', last4: '4242', exp: '04/28' }

const Err = ({ id, children }) => <p id={id} role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] leading-5 text-negative"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden /><span>{children}</span></p>
const muted = 'text-[14px] leading-5 text-stone-600'

// Link's mark: a neutral drawn glyph (two joined links in ink), not the provider's logo
export const LinkMark = ({ size = 16 }) => (
  <svg aria-hidden viewBox="0 0 16 16" width={size} height={size} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.7.7" /><path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.7-.7" />
  </svg>
)
const Monogram = ({ name }) => (
  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-tint text-[13px] leading-none font-semibold text-stone-700">{name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('')}</span>
)

// the tab row: a tablist (← → Home End move and select, as the provider's), each tab a tile
export function MethodTabs({ value, onChange, disabled = false }) {
  const refs = useRef({})
  const onKey = (e) => {
    const i = METHODS.findIndex(([id]) => id === value)
    const to = e.key === 'ArrowRight' ? (i + 1) % METHODS.length : e.key === 'ArrowLeft' ? (i - 1 + METHODS.length) % METHODS.length : e.key === 'Home' ? 0 : e.key === 'End' ? METHODS.length - 1 : null
    if (to == null) return
    e.preventDefault()
    const id = METHODS[to][0]
    onChange(id)
    refs.current[id]?.focus()
  }
  return (
    <div role="tablist" aria-label="Payment method" onKeyDown={onKey} className="grid grid-cols-3 gap-2">
      {METHODS.map(([id, label, Icon]) => {
        const on = id === value
        return (
          <button key={id} ref={(el) => { refs.current[id] = el }} type="button" role="tab" id={`cx-tab-${id}`} aria-selected={on} aria-controls={`cx-panel-${id}`} tabIndex={on ? 0 : -1} disabled={disabled} data-method={id}
            onClick={() => onChange(id)}
            className={`cx-tile flex h-[60px] min-w-0 flex-col items-start justify-between rounded-[10px] border bg-surface px-3.5 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60 ${on ? 'border-ink text-stone-900 shadow-[0_0_0_1px_var(--ink)]' : 'border-line text-stone-600 hover:border-[var(--color-line-strong)] hover:text-stone-900'}`}>
            {Icon ? <Icon size={16} aria-hidden /> : <LinkMark />}
            <span className="text-[14px] leading-5 font-medium">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- Bank (a US bank account)
// value: { picked: bank id | null, connecting, manual: bool, routing, account, holder } · errors: { bank, routing, account, holder }
export function BankPanel({ value, set, errors = {}, isNew, onCard, readOnly = false }) {
  const [query, setQuery] = useState('')
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const picked = BANKS.find((b) => b.id === value.picked) ?? null
  const shown = BANKS.filter((b) => b.name.toLowerCase().includes(query.trim().toLowerCase()))
  // picking a bank: the provider's own window signs in and hands back the account (a short wait stands in for it)
  const pick = (id) => { set({ picked: id, connecting: true, manual: false }); clearTimeout(timer.current); timer.current = setTimeout(() => set({ connecting: false }), 700) }
  const [card, rest] = [BANK_NOTICE.slice(BANK_NOTICE.indexOf('Pay by card'), BANK_NOTICE.indexOf('Pay by card') + 11), BANK_NOTICE.slice(BANK_NOTICE.indexOf('Pay by card') + 11)]
  return (
    <div>
      {/* said BEFORE paying: a new signup has no plan until the payment clears; a subscriber stays as they are */}
      {isNew ? (
        <p role="note" data-bank-notice="new" className="mb-5 flex items-start gap-3 rounded-xl bg-tint px-4 py-3.5 text-[14px] leading-5 text-stone-700 text-pretty">
          <Info size={16} aria-hidden className="mt-0.5 shrink-0 text-stone-500" />
          <span><span className="font-medium text-stone-900">Bank payments take 3–5 business days.</span>{BANK_NOTICE.slice('Bank payments take 3–5 business days.'.length, BANK_NOTICE.indexOf('Pay by card'))}<LinkBtn onClick={onCard} disabled={readOnly}>{card}</LinkBtn>{rest}</span>
        </p>
      ) : (
        <p role="note" data-bank-notice="change" className={`mb-5 flex items-start gap-2 ${muted} text-pretty`}><Info size={15} aria-hidden className="mt-0.5 shrink-0 text-stone-500" /><span>{BANK_NOTICE_CHANGE}</span></p>
      )}

      {picked && !value.manual ? (
        // the account the bank handed back
        <div data-bank-connected className="flex min-h-[64px] items-center gap-3 rounded-[10px] border border-ink bg-surface px-3.5 py-3 shadow-[0_0_0_1px_var(--ink)]">
          <Monogram name={picked.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] leading-5 font-medium text-stone-900">{picked.name}</p>
            {value.connecting
              ? <p role="status" className={`mt-0.5 flex items-center gap-2 ${muted}`}><span aria-hidden className="cx-spin size-3.5 rounded-full border-2 border-line border-t-[var(--ink)]" />Connecting to your bank</p>
              : <p className={`mt-0.5 ${muted} tabular-nums`}>{SAMPLE_ACCOUNT.type} <span aria-hidden>••••</span> {SAMPLE_ACCOUNT.last4}</p>}
          </div>
          {!value.connecting && <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-on-ink"><Check size={12} strokeWidth={3} /></span>}
          <LinkBtn disabled={readOnly} onClick={() => set({ picked: null, connecting: false })}>Change</LinkBtn>
        </div>
      ) : !value.manual && (
        <>
          <label htmlFor="cx-bank-search" className={labelCls}>Bank account</label>
          <div className="relative">
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-[3] -translate-y-1/2 text-stone-400" />
            <input id="cx-bank-search" type="search" autoComplete="off" disabled={readOnly} placeholder="Search for your bank" value={query} onChange={(e) => setQuery(e.target.value)}
              aria-invalid={Boolean(errors.bank) || undefined} aria-describedby={errors.bank ? 'cx-bank-err' : undefined} className={`${fieldCls(errors.bank)} pl-10 [&::-webkit-search-cancel-button]:hidden`} />
          </div>
          {shown.length > 0 ? (
            <ul aria-label="Banks" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {shown.map((b) => (
                <li key={b.id} className="min-w-0">
                  <button type="button" data-bank={b.id} disabled={readOnly} onClick={() => pick(b.id)}
                    className="cx-tile flex h-14 w-full min-w-0 items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 text-left outline-none hover:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-60">
                    <Monogram name={b.name} /><span className="min-w-0 text-[14px] leading-[18px] font-medium text-stone-900 text-balance">{b.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className={`mt-3 ${muted}`}>No bank matches “{query.trim()}”. Enter your bank details manually.</p>}
          {errors.bank && <Err id="cx-bank-err">{errors.bank}</Err>}
        </>
      )}

      {value.manual && (
        <div data-bank-manual className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cx-routing" className={labelCls}>Routing number</label>
            <input id="cx-routing" inputMode="numeric" autoComplete="off" disabled={readOnly} placeholder="110000000" value={value.routing} onChange={(e) => set({ routing: digits(e.target.value).slice(0, 9) })} aria-invalid={Boolean(errors.routing) || undefined} className={`${fieldCls(errors.routing)} tabular-nums`} />
            {errors.routing && <Err>{errors.routing}</Err>}
          </div>
          <div>
            <label htmlFor="cx-account" className={labelCls}>Account number</label>
            <input id="cx-account" inputMode="numeric" autoComplete="off" disabled={readOnly} placeholder="000123456789" value={value.account} onChange={(e) => set({ account: digits(e.target.value).slice(0, 17) })} aria-invalid={Boolean(errors.account) || undefined} className={`${fieldCls(errors.account)} tabular-nums`} />
            {errors.account && <Err>{errors.account}</Err>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cx-holder" className={labelCls}>Account holder name</label>
            <input id="cx-holder" autoComplete="name" disabled={readOnly} value={value.holder} onChange={(e) => set({ holder: e.target.value })} aria-invalid={Boolean(errors.holder) || undefined} className={fieldCls(errors.holder)} />
            {errors.holder && <Err>{errors.holder}</Err>}
          </div>
        </div>
      )}

      <p className="mt-3">
        {value.manual
          ? <LinkBtn quiet disabled={readOnly} onClick={() => set({ manual: false })}>Search for your bank instead</LinkBtn>
          : !picked && <LinkBtn quiet disabled={readOnly} data-bank-manual-open onClick={() => set({ manual: true, picked: null, connecting: false })}>Enter bank details manually instead</LinkBtn>}
      </p>
      {/* the debit mandate: INVENTED COPY, for legal review (?notes=1 outlines it) */}
      <p data-pending="legal review" data-bank-mandate className="mt-4 text-[13px] leading-[18px] text-stone-500 text-pretty">{mandate()}</p>
    </div>
  )
}

// ---------------------------------------------------------------- Link (the provider's saved-payment wallet)
// value: { step: 'email' | 'code' | 'saved', email, code, busy } · errors: { link }
const mask = (email) => { const [name, host] = email.split('@'); return host ? `${name.slice(0, 1)}${'•'.repeat(Math.max(3, Math.min(6, name.length - 1)))}@${host}` : email }
export function LinkPanel({ value, set, errors = {}, readOnly = false }) {
  const boxes = useRef([])
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const code = (value.code ?? '').padEnd(6, ' ').slice(0, 6).split('')
  // the code: any six digits pass in the mock; the saved card comes back after a short wait
  const setCode = (next) => {
    const c = digits(next).slice(0, 6)
    set({ code: c })
    if (c.length === 6) { set({ busy: true }); clearTimeout(timer.current); timer.current = setTimeout(() => set({ step: 'saved', busy: false }), 600) }
  }
  const onBox = (i) => (e) => {
    const d = digits(e.target.value)
    if (!d) return
    const cur = (value.code ?? '').slice(0, i)
    const c = (cur + d).slice(0, 6)
    setCode(c)
    boxes.current[Math.min(5, c.length)]?.focus()
  }
  const onBoxKey = (i) => (e) => {
    if (e.key === 'Backspace') { e.preventDefault(); const c = (value.code ?? '').slice(0, Math.max(0, (value.code ?? '').length - 1)); set({ code: c }); boxes.current[Math.max(0, c.length)]?.focus() }
    if (e.key === 'ArrowLeft') boxes.current[Math.max(0, i - 1)]?.focus()
    if (e.key === 'ArrowRight') boxes.current[Math.min(5, i + 1)]?.focus()
  }
  const emailOk = /^\S+@\S+\.\S+$/.test(value.email)
  const toCode = () => { if (!emailOk) return; set({ step: 'code', code: '' }); requestAnimationFrame(() => boxes.current[0]?.focus()) }
  const what = (
    <span tabIndex={0} className="group/lk relative inline-flex items-center gap-1 rounded text-[13px] leading-[18px] text-stone-500 outline-none hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus" aria-describedby="cx-link-tip">
      <Info size={13} aria-hidden />What is Link?
      <span id="cx-link-tip" role="tooltip" className="tip-dark pointer-events-none absolute bottom-full right-0 z-30 mb-2 w-[260px] whitespace-normal text-left font-normal opacity-0 transition-opacity duration-150 group-hover/lk:opacity-100 group-focus-visible/lk:opacity-100">{LINK_TIP}</span>
    </span>
  )
  if (value.step === 'saved') {
    return (
      <div data-link-step="saved">
        <div className="mb-2 flex items-center justify-between gap-4"><span className={`${labelCls} !mb-0`}>Saved with Link</span>{what}</div>
        <div role="radiogroup" aria-label="Saved payment methods">
          <div role="radio" aria-checked="true" tabIndex={0} className="flex min-h-[64px] items-center gap-3 rounded-[10px] border border-ink bg-surface px-3.5 py-3 shadow-[0_0_0_1px_var(--ink)] outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
            <CardMark brand={LINK_CARD.brand.toLowerCase()} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-5 font-medium text-stone-900 tabular-nums">{LINK_CARD.brand} <span aria-hidden>••••</span> {LINK_CARD.last4}</p>
              <p className={`mt-0.5 ${muted} tabular-nums`}>Expires {LINK_CARD.exp}</p>
            </div>
            <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-on-ink"><Check size={12} strokeWidth={3} /></span>
          </div>
        </div>
        <p className={`mt-3 flex flex-wrap items-center gap-x-2 ${muted}`}><span className="min-w-0 break-all">Signed in to Link as {value.email}</span><span aria-hidden>·</span><LinkBtn disabled={readOnly} onClick={() => set({ step: 'email', code: '' })}>Sign out</LinkBtn></p>
      </div>
    )
  }
  if (value.step === 'code') {
    return (
      <div data-link-step="code">
        <div className="mb-2 flex items-center justify-between gap-4"><span id="cx-code-label" className={`${labelCls} !mb-0`}>Enter your code</span>{what}</div>
        <p className={`mb-3 ${muted} text-pretty`}>We sent a 6-digit code to <span className="break-all text-stone-900">{mask(value.email)}</span>.</p>
        <div role="group" aria-labelledby="cx-code-label" className="flex gap-2" onPaste={(e) => { e.preventDefault(); setCode(e.clipboardData.getData('text')) }}>
          {code.map((ch, i) => (
            <input key={i} ref={(el) => { boxes.current[i] = el }} data-code-box aria-label={`Digit ${i + 1} of 6`} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1} disabled={readOnly || value.busy}
              value={ch.trim()} onChange={onBox(i)} onKeyDown={onBoxKey(i)} aria-invalid={Boolean(errors.link) || undefined}
              className={`${fieldCls(errors.link)} !w-12 shrink !px-0 text-center text-[20px] font-medium tabular-nums`} />
          ))}
        </div>
        {value.busy && <p role="status" className={`mt-3 flex items-center gap-2 ${muted}`}><span aria-hidden className="cx-spin size-3.5 rounded-full border-2 border-line border-t-[var(--ink)]" />Checking the code</p>}
        {errors.link && !value.busy && <Err>{errors.link}</Err>}
        <p className={`mt-3 flex flex-wrap items-center gap-x-2 ${muted}`}><LinkBtn quiet disabled={readOnly} onClick={() => { set({ code: '' }); boxes.current[0]?.focus() }}>Send a new code</LinkBtn><span aria-hidden>·</span><LinkBtn quiet disabled={readOnly} onClick={() => set({ step: 'email', code: '' })}>Use a different email</LinkBtn></p>
      </div>
    )
  }
  return (
    <div data-link-step="email">
      <div className="mb-2 flex items-center justify-between gap-4"><label htmlFor="cx-link-email" className={`${labelCls} !mb-0`}>Email</label>{what}</div>
      <input id="cx-link-email" type="email" autoComplete="email" disabled={readOnly} value={value.email} onChange={(e) => set({ email: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') toCode() }}
        aria-invalid={Boolean(errors.link && !emailOk) || undefined} className={fieldCls(errors.link && !emailOk)} />
      <button type="button" data-link-continue disabled={readOnly} onClick={toCode}
        className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-[var(--color-line-strong)] bg-surface px-5 text-[16px] leading-5 font-medium text-stone-900 outline-none transition-colors duration-[var(--motion-menu-in)] enabled:hover:border-ink enabled:hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60">
        <LinkMark />Continue with Link
      </button>
      {errors.link && <Err>{errors.link}</Err>}
      <p className={`mt-3 ${muted} text-pretty`}>We’ll email you a one-time code to use the card you saved with Link.</p>
    </div>
  )
}
