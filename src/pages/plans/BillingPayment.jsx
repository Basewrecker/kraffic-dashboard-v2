import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Ban, CalendarClock, Check, Clock, CreditCard, Loader2, Lock, Pencil, Plus, RotateCcw, Undo2, Wifi, X } from 'lucide-react'
import FilterPills from '../../components/ui/FilterPills'
import Modal from '../../components/ui/Modal'
import { MenuSelect } from '../../components/ui/MenuSelect'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { PLANS } from '../../plan/catalog.js'
import { NetworkLogo, brandOf } from '../../billing/CardArt'
import { TODAY, shortDate } from '../../billing/format.js'
import { B, Btn, InlineError, Pending, Skeleton, StatusPill, TextLink } from '../../billing/ui.jsx'
import { Brush } from './checkout/PlanCard'
import { COUNTRIES } from './checkout/PayForm'
import { CardMark, digits, fieldCls, labelCls } from './checkout/parts'
import { HERO, T, TierMark, tierSoft, useBillToast } from './BillingParts'

// The Billing page's "Payment & details" tab. Round 7 (owner, 2026-11-30):
//   Payment method   the tab's one strong surface. The card as a small picture in the plan card's finish (brushed
//                    metal, a bevel, the network's real logo; no chip), beside it the brand and last 4 bold, the
//                    expiry and "Default". "Update card" and "Add backup method" open the payment provider's card
//                    dialog (a mock of it: the checkout's own card field block). A card that expires within 30 days
//                    carries an amber note
//   Billing details  flush rows; a pencil shows on hover; click → edit in place with Save / Cancel, a check on the
//                    value, the toast "Saved". The address is a multi-line field
//   Activity         plan changes and card updates are the first-class rows; a payment is one compact line per invoice
//                    that opens the invoice (no list of amounts: those are on the Invoices tab). Icons: a plan change
//                    in its tier colour, a payment a green check, a card neutral. Filters stay; "Show all" opens in place
// The two columns end on the same line. Everyone signed in sees the card and edits the details (owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it). Before: a team member read (and saw "Card on file", no brand or digits); an admin
// viewing as a client reads.
const NOT_NOW = 'Not available right now. Try again later.'
const Dots = () => <span aria-hidden className="text-stone-400">••••</span>
const cardWords = (cd) => <>{cd.brand} <Dots /><span className="sr-only">ending</span> {cd.last4}</>
const cardText = (cd) => `${cd.brand} ending ${cd.last4}`
const expShort = (exp) => (exp ? `${exp.slice(5, 7)}/${exp.slice(0, 4)}` : '')
// the last day of the card's expiry month
export const expEnd = (exp) => { if (!exp) return null; const d = new Date(Date.UTC(+exp.slice(0, 4), +exp.slice(5, 7), 0, 12)); return d.toISOString().slice(0, 10) }

// The card, small, in the plan card's finish (checkout/PlanCard: done-metal, the brush, the bevel): the network's logo
// bottom right, the contactless mark, no digits (the last 4 are printed once, beside it). No chip.
function MiniCard({ card, className = '' }) {
  return (
    <div aria-hidden data-mini-card className={`done-metal relative aspect-[1.586] w-[148px] shrink-0 overflow-hidden rounded-[11px] text-[var(--done-fg)] shadow-[0_10px_20px_-12px_rgb(0_0_0/0.55)] ${className}`}>
      <Brush id="bill-mini-brush" />
      <span className="done-bevel pointer-events-none absolute inset-0 rounded-[11px]" />
      <div className="relative flex h-full flex-col justify-between p-3">
        <Wifi size={14} className="rotate-90 self-end text-[var(--done-muted)]" />
        <div className="flex items-end justify-between gap-2">
          <span className="whitespace-nowrap text-[11px] leading-4 tracking-[0.12em] text-[var(--done-muted)]">•••• ••••</span>
          {card && <NetworkLogo brand={card.brand} onDark h={11} />}
        </div>
      </div>
    </div>
  )
}
// no card to draw (none on file, or payments paused): a dashed outline the size of the card
const CardSlot = ({ children }) => <div aria-hidden className="grid aspect-[1.586] w-[148px] shrink-0 place-items-center rounded-[11px] border border-dashed border-[var(--color-line-strong)] text-[13px] leading-[18px] text-stone-500">{children}</div>
const Note = ({ tone, icon: Icon, children, ...rest }) => (
  <p {...rest} className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[14px] leading-5 text-stone-900 text-pretty tabular-nums ${tone === 'red' ? 'border-[var(--bill-fail-line)] bg-[var(--bill-fail-bg)]' : 'border-[var(--bill-warn-line)] bg-[var(--bill-warn-bg)]'}`}>
    <Icon size={16} aria-hidden className={`mt-0.5 shrink-0 ${tone === 'red' ? 'text-negative' : 'text-[var(--ring-warn)]'}`} /><span>{children}</span>
  </p>
)

// ---------------------------------------------------------------- Payment method
export function PaymentMethod({ b, c, off }) {
  const strong = `${T.col} tabular-nums`
  const open = (what) => setParams({ pay: what })
  let row
  if (c.member) {
    row = <><MiniCard /><div className="min-w-0 flex-1 basis-[140px]"><p className={strong}>Card on file</p><p className={`mt-0.5 ${T.label} text-pretty`}>Only the account owner sees and changes it.</p></div></>
  } else if (c.paused) {
    row = <><CardSlot>Not available</CardSlot><p className={`${T.label} text-pretty`}>Card details aren’t available right now.</p></>
  } else if (c.state === 'loading') {
    row = <><Skeleton className="aspect-[1.586] w-[148px] shrink-0 !rounded-[11px]" /><div className="flex flex-col gap-2"><Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-24" /></div></>
  } else if (c.state === 'error') {
    row = <InlineError onRetry={c.retry}>Card details couldn’t be loaded.</InlineError>
  } else if (c.none || !c.card) {
    row = <><CardSlot>No card</CardSlot><div><p className={strong}>No card on file</p><p className={`mt-0.5 ${T.label} text-pretty`}>Add one so your plan renews.</p></div></>
  } else {
    row = (
      <>
        <MiniCard card={c.card} className="card-brand-in" />
        <div className="min-w-0 flex-1 basis-[140px]">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><span className={strong}>{cardWords(c.card)}</span><StatusPill>Default</StatusPill></p>
          <p className={`mt-1 ${T.label} tabular-nums`}>{c.expiry === 'expired' ? 'Expired' : 'Expires'} {expShort(c.exp)}</p>
        </div>
      </>
    )
  }
  const live = !c.member && !c.paused && c.state === 'ok' && !c.none && c.card
  return (
    <section aria-labelledby="bill-card" className={`${HERO} p-5 md:p-6`} aria-busy={c.state === 'loading'}>
      <h2 id="bill-card" className={T.title}>Payment method</h2>
      <div className="mt-4 flex min-h-[94px] flex-wrap items-center gap-x-5 gap-y-3">{row}</div>
      {live && c.backup && (
        <p className={`mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-[var(--div)] pt-4 ${T.cell}`} data-backup-row>
          <span className="grid h-6 w-10 shrink-0 place-items-center rounded-md border border-line bg-surface"><NetworkLogo brand={c.backup.brand} h={10} /></span>
          <span className="font-semibold">{cardWords(c.backup)}</span><span className={T.label}>Expires {expShort(c.backup.exp)}</span><StatusPill>Backup</StatusPill>
        </p>
      )}
      {live && c.expiry === 'expiring' && <Note tone="amber" icon={Clock} data-card-note="expiring">This card expires on <B className="!font-semibold">{shortDate(c.expEnd)}</B>.{b.renews ? <> Update it before your next charge on <B className="!font-semibold">{shortDate(b.renews)}</B>.</> : ' Update it to keep your plan.'}</Note>}
      {live && c.expiry === 'expired' && <Note tone="red" icon={AlertCircle} data-card-note="expired">This card has expired. Update it to keep your plan.</Note>}
      {b.status === 'pastdue' && live && <Note tone="red" icon={AlertCircle} data-card-note="declined">Declined on <B className="!font-semibold">{shortDate(b.failedOn)}</B>. Update it, then pay.</Note>}
      {!c.member && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Btn look="line" off={off ?? (c.paused ? NOT_NOW : null)} onClick={() => open('card')} data-update-card>{c.none ? 'Add a card' : 'Update card'}</Btn>
          {live && !c.backup && <Btn look="quiet" off={off} onClick={() => open('backup')} data-backup><Plus size={14} aria-hidden />Add backup method</Btn>}
        </div>
      )}
      <div className={`mt-5 flex flex-col gap-1 border-t border-[var(--div)] pt-4 ${T.label}`}>
        {live && <p className="text-pretty">A backup method is charged only if your card is declined.</p>}
        <Pending as="p" n="decision 7">Charged in US dollars, every month.</Pending>
      </div>
    </section>
  )
}

// The payment provider's card dialog (a MOCK of it: nothing is sent anywhere). The checkout's own card field block
// (checkout/parts.jsx: number with the networks' marks, MM / YY, CVC) and the country. ?pay=card|backup opens it.
// onSave({ brand, last4, exp }) with the card typed in.
export function CardDialog({ onSave }) {
  const params = useParams()
  const what = params.get('pay')
  const open = what === 'card' || what === 'backup'
  const [card, setCard] = useState({ number: '', exp: '', cvc: '' })
  const [country, setCountry] = useState('US')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setCard({ number: '', exp: '', cvc: '' }); setErrors({}); setBusy(false) } }, [open])
  const close = () => setParams({ pay: null })
  const n = digits(card.number)
  const brand = brandOf(n)
  const set = (patch) => { setCard((x) => ({ ...x, ...patch })); setErrors({}) }
  const save = (e) => {
    e?.preventDefault()
    const [mm, yy] = card.exp.split('/').map((x) => x.trim())
    const exp = `20${yy}-${mm}`
    const err = {}
    if (n.length < (brand === 'amex' ? 15 : 16)) err.number = 'Enter the full card number.'
    else if (!/^(0[1-9]|1[0-2])$/.test(mm ?? '') || !/^\d{2}$/.test(yy ?? '')) err.exp = 'Enter the expiry date as MM / YY.'
    else if (exp < TODAY.slice(0, 7)) err.exp = 'This card has expired. Enter a date in the future.'
    else if (card.cvc.length < 3) err.cvc = 'Enter the 3 digits on the back of the card.'
    if (Object.keys(err).length) return setErrors(err)
    setBusy(true)
    return setTimeout(() => { onSave(what, { brand: { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex' }[brand] ?? 'Card', last4: n.slice(-4), exp }); close() }, 800)
  }
  const cardErr = errors.number ?? errors.exp ?? errors.cvc
  return (
    <Modal open={open} onClose={close} title={what === 'backup' ? 'Add backup method' : 'Update card'}
      subtitle={what === 'backup' ? 'Charged only if your default card is declined.' : 'Your next charge goes to this card. The old one is removed.'}
      footer={(
        <>
          <span className="flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-500"><Lock size={13} aria-hidden />Secured by Stripe</span>
          <span className="flex items-center gap-2">
            <Btn look="quiet" onClick={close}>Cancel</Btn>
            <Btn look="ink" busy={busy} busyLabel="Saving…" onClick={save} data-save-card>{what === 'backup' ? 'Add card' : 'Save card'}</Btn>
          </span>
        </>
      )}>
      <form noValidate onSubmit={save} className="pt-1" data-card-dialog>
        <span id="bd-card-label" className={labelCls}>Card information</span>
        <div role="group" aria-labelledby="bd-card-label" className="grid grid-cols-2">
          <div className="relative col-span-2">
            <input aria-label="Card number" aria-invalid={Boolean(errors.number) || undefined} aria-describedby={cardErr ? 'bd-card-err' : undefined} inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234" value={card.number}
              onChange={(e) => set({ number: digits(e.target.value).slice(0, 16).replace(/(.{4})/g, '$1 ').trim() })} className={`${fieldCls(errors.number, 'top')} pr-28 tabular-nums`} />
            <span className="pointer-events-none absolute right-3.5 top-1/2 z-[3] flex -translate-y-1/2 items-center gap-1">
              {['visa', 'mastercard', 'amex'].map((x) => <span key={x} className={`cx-brand ${brand && brand !== x ? 'opacity-25 grayscale' : ''}`}><CardMark brand={x} /></span>)}
            </span>
          </div>
          <input aria-label="Expiration date (MM / YY)" aria-invalid={Boolean(errors.exp) || undefined} inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY" value={card.exp}
            onChange={(e) => { const d = digits(e.target.value).slice(0, 4); set({ exp: d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d }) }} className={`${fieldCls(errors.exp, 'bl')} tabular-nums`} />
          <input aria-label="Security code (CVC)" aria-invalid={Boolean(errors.cvc) || undefined} inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" value={card.cvc}
            onChange={(e) => set({ cvc: digits(e.target.value).slice(0, 4) })} className={`${fieldCls(errors.cvc, 'br')} tabular-nums`} />
        </div>
        {cardErr && <p id="bd-card-err" role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] leading-5 text-negative"><AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden /><span>{cardErr}</span></p>}
        <div className="mt-5">
          <span id="bd-country-label" className={labelCls}>Country or region</span>
          <MenuSelect value={country} onChange={setCountry} groups={[{ items: COUNTRIES.map(([v, l]) => ({ id: v, label: l })) }]} listLabel="Country or region" align="left" portal width="w-max min-w-[240px]" className="flex w-full"
            triggerClassName="cx-field inline-flex h-12 w-full items-center justify-between gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[16px] leading-6 text-stone-900 outline-none hover:border-[var(--color-line-strong)] [&>span]:font-normal" />
        </div>
        <p className="mt-4 text-[13px] leading-[18px] text-stone-500 text-pretty">Your card details go straight to our payment provider. We never see or store the full number.</p>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------- Billing details (edited in place)
const FIELDS = [
  { key: 'company', label: 'Company', auto: 'organization', min: 2 },
  { key: 'address', label: 'Address', auto: 'street-address', multi: true, min: 8 },
  { key: 'taxId', label: 'Tax ID', auto: 'off', min: 4 },
  { key: 'email', label: 'Receipt email', auto: 'email', type: 'email' },
]
function Field({ f, value, onSave, readOnly, open, setOpen }) {
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState(null)
  const input = useRef(null)
  const view = useRef(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open) { setDraft(value); setError(null); input.current?.focus(); input.current?.select() }
    else if (wasOpen.current) view.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (e) => {
    e?.preventDefault()
    const v = draft.split('\n').map((l) => l.trim()).filter(Boolean).join('\n')
    if (!v) return setError(`Enter ${f.key === 'email' ? 'an email for receipts' : `your ${f.label.toLowerCase()}`}.`)
    if (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) return setError('Enter a full email address.')
    if (f.min && v.replace(/\s/g, '').length < f.min) return setError(`That looks too short for ${f.key === 'address' ? 'an address' : `a ${f.label.toLowerCase()}`}.`)
    onSave(v)
    return setOpen(null)
  }
  const fld = `min-w-0 flex-1 basis-56 rounded-lg border bg-surface px-3 text-[14px] leading-5 text-stone-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink focus:ring-2 focus:ring-focus ${error ? 'border-negative' : 'border-[var(--color-line-strong)]'}`
  const common = { id: `bd-${f.key}`, ref: input, autoComplete: f.auto, value: draft, onChange: (e) => { setDraft(e.target.value); setError(null) }, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `bd-${f.key}-err` : undefined }
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-1 border-b border-[var(--div)] py-2 last:border-b-0 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-start" data-field={f.key}>
      <label htmlFor={open ? `bd-${f.key}` : undefined} className={`${T.label} sm:pt-[9px]`}>{f.label}</label>
      {open ? (
        <form noValidate onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(null) } if (f.multi && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(e) }} className="min-w-0">
          <div className={`flex flex-wrap gap-2 ${f.multi ? 'items-end' : 'items-center'}`}>
            {f.multi ? <textarea {...common} rows={4} className={`${fld} resize-none py-2`} /> : <input {...common} type={f.type ?? 'text'} className={`${fld} h-9`} />}
            <Btn look="ink" size="sm" type="submit" onClick={undefined}>Save</Btn>
            <Btn look="quiet" size="sm" onClick={() => setOpen(null)}>Cancel</Btn>
          </div>
          {error ? <p id={`bd-${f.key}-err`} role="alert" className="mt-1.5 text-[13px] leading-[18px] text-negative">{error}</p> : <p className="mt-1.5 text-[13px] leading-[18px] text-stone-500">{f.multi ? 'One line per row. Esc to cancel' : 'Enter to save. Esc to cancel'}</p>}
        </form>
      ) : readOnly ? <p className={`min-w-0 whitespace-pre-line py-2 ${T.cell}`}>{value}</p> : (
        <button ref={view} type="button" onClick={() => setOpen(f.key)} aria-label={`${f.label}: ${value.replace(/\n/g, ', ')}. Edit`}
          className={`group/f -mx-2 flex min-h-9 min-w-0 items-start justify-between gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus ${T.cell}`}>
          <span className="min-w-0 whitespace-pre-line">{value}</span>
          <Pencil size={14} aria-hidden className="mt-[3px] shrink-0 text-stone-500 opacity-0 transition-opacity duration-150 group-hover/f:opacity-100 group-focus-visible/f:opacity-100 touch:opacity-100" />
        </button>
      )}
    </div>
  )
}
export function BillingDetails({ b, off }) {
  const toast = useBillToast()
  const [values, setValues] = useState(() => ({ ...(b.details ?? {}) }))
  const [open, setOpen] = useState(null)
  const readOnly = Boolean(off) // owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it
  return (
    <section aria-labelledby="bill-details" className="flex-1">
      <h2 id="bill-details" className={T.title}>Billing details</h2>
      <p className={T.sub}>{readOnly ? 'Shown on every invoice.' : 'Shown on every invoice. Click a value to change it.'}</p>
      <div className="mt-4 border-t border-line">
        {FIELDS.map((f) => (
          <Field key={f.key} f={f} value={values[f.key] ?? '—'} readOnly={readOnly} open={open === f.key} setOpen={setOpen}
            onSave={(v) => { setValues((x) => ({ ...x, [f.key]: v })); toast('Saved') }} />
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Activity
// What happened on the account, newest first. A team member never sees a card's brand or digits here either.
const rank = (name) => PLANS.findIndex((p) => p.name === name)
const idOf = (name) => PLANS.find((p) => p.name === name)?.id
const TYPE = { payment: 'payment', failed: 'payment', processing: 'payment', card: 'card' } // everything else is a plan change
const typeOf = (a) => TYPE[a.kind] ?? 'plan'
const InvLink = ({ number }) => <TextLink className="relative z-[1] !text-[14px] !leading-5 tabular-nums" onClick={() => openDrawer('inv', number)}>{number}</TextLink>
// a payment: one compact line per invoice (a small mark, the invoice as the link, the date)
function PaymentLine({ a }) {
  const mark = 'relative z-[1] mx-1.5 grid size-5 shrink-0 place-items-center rounded-full ring-4 ring-[var(--color-page)]'
  const icon = a.kind === 'failed' ? <span className={`${mark} bg-[var(--rep-down-bg)] text-negative`}><X size={11} strokeWidth={3} aria-hidden /></span>
    : a.kind === 'processing' ? <span className={`${mark} bg-tint text-stone-600`}><Loader2 size={11} strokeWidth={2.5} aria-hidden className="animate-spin motion-reduce:animate-none" /></span>
      : a.returned ? <span className={`${mark} bg-tint text-stone-600`}><Undo2 size={11} strokeWidth={2.5} aria-hidden /></span>
        : <span className={`${mark} bg-[var(--connected-bg)] text-[var(--connected-ink)]`}><Check size={11} strokeWidth={3} aria-hidden /></span>
  const words = a.kind === 'failed' ? <>Payment failed for <InvLink number={a.number} /></>
    : a.kind === 'processing' ? <>Payment processing for <InvLink number={a.number} />, expected to clear <span className="text-stone-900">{shortDate(a.clears)}</span></>
      : a.returned ? <Pending n="decision C">Payment returned for <InvLink number={a.number} /></Pending>
        : <>Paid <InvLink number={a.number} /></>
  return (
    <>
      {icon}
      <p className="flex min-w-0 flex-1 items-baseline justify-between gap-3 text-[14px] leading-5 text-stone-600">
        <span className="min-w-0">{words}</span>
        <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums">{shortDate(a.date)}</span>
      </p>
    </>
  )
}
// a plan change or a card update: the first-class rows (a 32px disc, a title, one line under it)
function EventRow({ a, member }) {
  const disc = 'relative z-[1] grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-[var(--color-page)]'
  const cardW = (cd) => (member ? 'Card on file' : cardText(cd))
  let icon, what, detail
  if (a.kind === 'plan') {
    const id = idOf(a.to)
    icon = <span className={`${disc} bg-[var(--color-page)]`}><span className="grid size-8 place-items-center rounded-full" style={{ background: tierSoft(id, 18) }}><TierMark planId={id} /></span></span>
    what = !a.from ? <>Subscribed to <span className="font-semibold">{a.to}</span></> : <>{rank(a.to) > rank(a.from) ? 'Upgraded' : 'Switched'} to <span className="font-semibold">{a.to}</span></>
    detail = !a.from ? 'Your first plan' : `From ${a.from}`
  } else if (a.kind === 'card') {
    icon = <span className={`${disc} bg-tint text-stone-600`}><CreditCard size={15} aria-hidden /></span>
    what = 'Card updated'
    detail = member ? 'Card on file replaced' : `${cardW(a.from)} replaced by ${cardW(a.to)}`
  } else {
    const I = a.kind === 'scheduled' ? CalendarClock : a.kind === 'resumed' ? RotateCcw : Ban
    const id = a.kind === 'scheduled' ? idOf(a.to) : null
    icon = id ? <span className={`${disc} bg-[var(--color-page)]`}><span className="grid size-8 place-items-center rounded-full" style={{ background: tierSoft(id, 18) }}><I size={15} aria-hidden className="text-stone-700" /></span></span>
      : <span className={`${disc} bg-tint text-stone-600`}><I size={15} aria-hidden /></span>
    what = a.kind === 'scheduled' ? <>Switch to <span className="font-semibold">{a.to}</span> scheduled</> : a.kind === 'cancel' ? 'Plan cancelled' : a.kind === 'ended' ? <><span className="font-semibold">{a.plan}</span> ended</> : a.kind === 'resumed' ? 'Plan resumed' : a.kind
    detail = a.kind === 'scheduled' ? `Starts ${shortDate(a.starts)}` : a.kind === 'cancel' ? `Access until ${shortDate(a.ends)}` : null
  }
  return (
    <>
      {icon}
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3 text-[15px] leading-[22px] text-stone-900">
          <span className="min-w-0">{what}</span>
          <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums">{shortDate(a.date)}</span>
        </p>
        {detail && <p className={`${T.label} tabular-nums`}>{detail}</p>}
      </div>
    </>
  )
}
export function Activity({ b }) {
  const params = useParams()
  const [all, setAll] = useState(false)
  const [filter, setFilter] = useState('all')
  const events = b.activity ?? []
  const n = (t) => events.filter((a) => typeOf(a) === t).length
  const list = filter === 'all' ? events : events.filter((a) => typeOf(a) === filter)
  const CUT = 9
  const more = list.length > CUT + 2
  const shown = all || !more ? list : list.slice(0, CUT)
  const member = false // owner, 2026-12-02: no owner-only billing left; everyone signed in, except a read-only preview, sees and changes it
  const err = params.get('activity') === 'error'
  const options = [{ value: 'all', label: 'All', count: events.length }, { value: 'plan', label: 'Plan changes', count: n('plan') },
    { value: 'card', label: 'Card updates', count: n('card') }, { value: 'payment', label: 'Payments', count: n('payment'), dot: 'var(--connected)' }].filter((o) => o.value === 'all' || o.count > 0)
  return (
    <section aria-labelledby="bill-activity" className="flex h-full flex-col">
      <h2 id="bill-activity" className={T.title}>Activity</h2>
      <p className={T.sub}>Plan changes and card updates, with each payment as a link to its invoice.</p>
      {err ? <InlineError className="mt-4" onRetry={() => setParams({ activity: null })}>Activity couldn’t be loaded.</InlineError>
        : !events.length ? <p className={`mt-4 ${T.label}`}>Nothing yet.</p> : (
          <>
            <FilterPills label="Show" value={filter} onChange={(v) => { setFilter(v); setAll(false) }} options={options} className="-ml-1 mt-3 !shrink flex-wrap gap-y-1" />
            <ol className="relative mt-3 border-t border-line pt-2">
              {/* the line behind the icons */}
              <span aria-hidden className="absolute bottom-5 left-[23px] top-6 w-px bg-[var(--color-line)]" />
              {shown.map((a, i) => {
                const pay = typeOf(a) === 'payment'
                return (
                  <li key={`${a.date}-${a.kind}-${i}`} data-activity={typeOf(a)} className={`relative -mx-2 flex items-center gap-3 rounded-lg px-2 transition-colors duration-150 hover:bg-tint ${pay ? 'py-[7px]' : 'py-2.5'}`}>
                    {pay ? <PaymentLine a={a} /> : <EventRow a={a} member={member} />}
                  </li>
                )
              })}
            </ol>
            {more && <TextLink className="mt-2 self-start" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</TextLink>}
          </>
        )}
    </section>
  )
}
