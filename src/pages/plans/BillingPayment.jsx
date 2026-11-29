import { useEffect, useRef, useState } from 'react'
import { Ban, CalendarClock, Check, CreditCard, Pencil, Plus, RotateCcw, Undo2, X } from 'lucide-react'
import FilterPills from '../../components/ui/FilterPills'
import { navigate } from '../../router'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import { PLANS } from '../../plan/catalog.js'
import CardArt from '../../billing/CardArt'
import { money, monthName, shortDate } from '../../billing/format.js'
import { B, Btn, DateTip, InlineError, Pending, Skeleton, TextLink } from '../../billing/ui.jsx'
import { CARD, PAD, T, TierMark } from './BillingParts'

// The Billing page's "Payment & details" tab (Billing page rebuild, owner 2026-11-29; was "Payment method"):
//   Payment method   the card picture and its states, "Update card" and "Add backup method" (a second card, used if
//                    the first is declined; it opens the same secure page)
//   Billing details  company, address, tax ID and receipt email, each edited in place: click a value → an input with
//                    Save / Cancel (Enter / Esc). Kept in this component only (the mock saves nothing)
//   Activity         the account's timeline with an icon per event, coloured by type: a payment green (paid), a failed
//                    payment red, a plan change in the plan card's ink with the tier mark, a card update grey. Filter
//                    chips: All / Payments / Plan changes / Card updates. It includes the Nov 29 Authority upgrade
// A team member reads (and sees "Card on file", no brand or digits); an admin viewing as a client reads.
const NOT_NOW = 'Not available right now. Try again later.'
const cardWords = (cd) => `${cd.brand} ·· ${cd.last4}`
const expLong = (exp) => (exp ? `${monthName(`${exp}-01`).slice(0, 3)} ${exp.slice(0, 4)}` : '—')
const expShort = (exp) => (exp ? `${exp.slice(5, 7)}/${exp.slice(2, 4)}` : '')
const Dot = ({ tone }) => <span aria-hidden className={`size-2 shrink-0 rounded-full ${tone === 'red' ? 'bg-negative' : 'bg-[var(--ring-warn)]'}`} />
// no card to draw (none on file, or payments paused): a dashed outline the size of the card
const CardSlot = ({ children }) => <div aria-hidden className="grid aspect-[1.586] w-[184px] shrink-0 place-items-center rounded-[18px] border border-dashed border-[var(--color-line-strong)] text-[13px] leading-[18px] text-stone-500">{children}</div>

// ---------------------------------------------------------------- Payment method
export function PaymentMethod({ b, c, off }) {
  const [opening, setOpening] = useState(null)
  const open = (what) => { setOpening(what); setTimeout(() => navigate(`/plans/pay?kind=card&back=${encodeURIComponent('/plans' + window.location.search)}`), 700) }
  const added = (b.activity ?? []).find((a) => a.kind === 'card')
  const strong = `${T.name} tabular-nums`
  let row
  if (c.member) {
    row = <><CardArt size="sm" /><div className="min-w-0 flex-1 basis-[120px]"><p className={strong}>Card on file</p><p className={`mt-0.5 ${T.label} text-pretty`}>Only the account owner sees and changes it.</p></div></>
  } else if (c.paused) {
    row = <><CardSlot>Not available</CardSlot><p className={`${T.label} text-pretty`}>Card details aren’t available right now.</p></>
  } else if (c.state === 'loading') {
    row = <><Skeleton className="aspect-[1.586] w-[184px] shrink-0 !rounded-[18px]" /><div className="flex flex-col gap-2"><Skeleton className="h-5 w-24" /><Skeleton className="h-4 w-28" /></div></>
  } else if (c.state === 'error') {
    row = <InlineError onRetry={c.retry}>Card details couldn’t be loaded.</InlineError>
  } else if (c.none || !c.card) {
    row = <><CardSlot>No card</CardSlot><div><p className={strong}>No card on file</p><p className={`mt-0.5 ${T.label} text-pretty`}>Add one so your plan renews.</p></div></>
  } else {
    row = (
      <>
        <CardArt size="sm" last4={c.card.last4} exp={expShort(c.exp)} brand={c.card.brand.toLowerCase()} className="card-brand-in" />
        <div className="min-w-0 flex-1 basis-[120px]">
          <p className={strong}>{cardWords(c.card)}</p>
          {c.expiry === 'expired' ? <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-negative"><Dot tone="red" />Expired. Update to keep your plan.</p>
            : c.expiry === 'expiring' ? <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-700"><Dot tone="amber" />Expires this month</p>
              : <p className={`mt-0.5 ${T.label} tabular-nums`}>Expires {expLong(c.exp)}</p>}
          {added && <p className={`mt-0.5 ${T.label} tabular-nums`}>Added {shortDate(added.date)}</p>}
          {b.status === 'active' && b.renews && <p className={`mt-0.5 ${T.label} tabular-nums`}>Next charged <DateTip iso={b.renews} /></p>}
        </div>
      </>
    )
  }
  const live = !c.member && !c.paused && c.state === 'ok' && !c.none && c.card
  return (
    <section aria-labelledby="bill-card" className={`${CARD} ${PAD} flex flex-col`} aria-busy={c.state === 'loading'}>
      <h2 id="bill-card" className={T.title}>Payment method</h2>
      <div className="mt-4 flex min-h-[116px] flex-wrap items-center gap-x-5 gap-y-3">{row}</div>
      {b.status === 'pastdue' && live && <p className="mt-3 flex items-center gap-1.5 text-[13px] leading-[18px] text-negative"><Dot tone="red" />Declined on {shortDate(b.failedOn)}. Update it, then pay.</p>}
      {!c.member && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Btn look="line" off={off ?? (c.paused ? NOT_NOW : null)} busy={opening === 'main'} onClick={() => open('main')} tip="Opens a secure page to change your card.">{c.none ? 'Add a card' : 'Update card'}</Btn>
          {live && <Btn look="quiet" off={off} busy={opening === 'backup'} onClick={() => open('backup')} data-backup><Plus size={14} aria-hidden />Add backup method</Btn>}
        </div>
      )}
      <div className={`mt-5 flex flex-col gap-1 border-t border-[var(--div)] pt-4 ${T.label}`}>
        {live && <p className="text-pretty">A backup method is charged only if your card is declined.</p>}
        <Pending as="p" n="decision 7">Charged in US dollars, every month.</Pending>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Billing details (edited in place)
const FIELDS = [
  { key: 'company', label: 'Company', auto: 'organization' },
  { key: 'address', label: 'Address', auto: 'street-address' },
  { key: 'taxId', label: 'Tax ID', auto: 'off' },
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
    e.preventDefault()
    const v = draft.trim()
    if (!v) return setError(`Enter ${f.key === 'email' ? 'an email for receipts' : `your ${f.label.toLowerCase()}`}.`)
    if (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) return setError('Enter a full email address.')
    onSave(v)
    return setOpen(null)
  }
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-1 py-2 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-start" data-field={f.key}>
      <label htmlFor={open ? `bd-${f.key}` : undefined} className={`${T.label} sm:pt-[9px]`}>{f.label}</label>
      {open ? (
        <form noValidate onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(null) } }} className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <input id={`bd-${f.key}`} ref={input} type={f.type ?? 'text'} autoComplete={f.auto} value={draft} onChange={(e) => { setDraft(e.target.value); setError(null) }} aria-invalid={Boolean(error)} aria-describedby={error ? `bd-${f.key}-err` : undefined}
              className={`h-9 min-w-0 flex-1 basis-56 rounded-lg border bg-surface px-3 text-[14px] leading-5 text-stone-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink focus:ring-2 focus:ring-focus ${error ? 'border-negative' : 'border-[var(--color-line-strong)]'}`} />
            <Btn look="ink" size="sm" type="submit" onClick={undefined}>Save</Btn>
            <Btn look="quiet" size="sm" onClick={() => setOpen(null)}>Cancel</Btn>
          </div>
          {error ? <p id={`bd-${f.key}-err`} role="alert" className="mt-1.5 text-[13px] leading-[18px] text-negative">{error}</p> : <p className="mt-1.5 text-[13px] leading-[18px] text-stone-500">Enter to save · Esc to cancel</p>}
        </form>
      ) : readOnly ? <p className={`min-w-0 py-2 ${T.cell} text-pretty`}>{value}</p> : (
        <button ref={view} type="button" onClick={() => setOpen(f.key)} aria-label={`${f.label}: ${value}. Edit`}
          className={`group/f -mx-2 flex min-h-9 min-w-0 items-start justify-between gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus ${T.cell}`}>
          <span className="min-w-0 text-pretty">{value}</span>
          <span aria-hidden className="mt-0.5 flex shrink-0 items-center gap-1 text-[13px] leading-[18px] font-medium text-stone-600 opacity-0 transition-opacity duration-150 group-hover/f:opacity-100 group-focus-visible/f:opacity-100 touch:opacity-100"><Pencil size={13} />Edit</span>
        </button>
      )}
    </div>
  )
}
export function BillingDetails({ b, off }) {
  const [values, setValues] = useState(() => ({ ...(b.details ?? {}) }))
  const [open, setOpen] = useState(null)
  const [saved, setSaved] = useState(null)
  useEffect(() => { if (!saved) return undefined; const t = setTimeout(() => setSaved(null), 2400); return () => clearTimeout(t) }, [saved])
  const readOnly = Boolean(off) || b.who !== 'owner'
  return (
    <section aria-labelledby="bill-details" className={`${CARD} ${PAD}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="bill-details" className={T.title}>Billing details</h2>
        <p role="status" className={`flex items-center gap-1.5 ${T.label}`}>{saved && <><Check size={14} className="text-[var(--connected)]" aria-hidden />{saved} saved</>}</p>
      </div>
      <p className={T.titleSub}>{readOnly ? 'Shown on every invoice.' : 'Shown on every invoice. Click a value to change it.'}</p>
      <div className="mt-3 divide-y divide-[var(--div)]">
        {FIELDS.map((f) => (
          <Field key={f.key} f={f} value={values[f.key] ?? '—'} readOnly={readOnly} open={open === f.key} setOpen={setOpen}
            onSave={(v) => { setValues((x) => ({ ...x, [f.key]: v })); setSaved(f.label) }} />
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Activity
// What happened on the account, newest first. A team member never sees a card's brand or digits here either.
const rank = (name) => PLANS.findIndex((p) => p.name === name)
const idOf = (name) => PLANS.find((p) => p.name === name)?.id
const TYPE = { payment: 'payment', failed: 'payment', card: 'card' } // everything else is a plan change
const typeOf = (a) => TYPE[a.kind] ?? 'plan'
// the icon: a 28px disc, coloured by what the event is
function Icon({ a }) {
  const disc = 'relative z-[1] grid size-7 shrink-0 place-items-center rounded-full ring-4 ring-surface'
  if (a.kind === 'payment') return a.returned ? <span className={`${disc} bg-tint text-stone-600`}><Undo2 size={14} aria-hidden /></span> : <span className={`${disc} bg-[var(--connected-bg)] text-[var(--connected-ink)]`}><Check size={14} strokeWidth={2.5} aria-hidden /></span>
  if (a.kind === 'failed') return <span className={`${disc} bg-[var(--rep-down-bg)] text-negative`}><X size={14} strokeWidth={2.5} aria-hidden /></span>
  if (a.kind === 'card') return <span className={`${disc} bg-tint text-stone-600`}><CreditCard size={14} aria-hidden /></span>
  if (a.kind === 'plan') return <span className={`${disc} bg-ink`}><TierMark planId={idOf(a.to)} onInk /></span>
  const I = a.kind === 'scheduled' ? CalendarClock : a.kind === 'resumed' ? RotateCcw : Ban
  return <span className={`${disc} border border-ink bg-surface text-ink`}><I size={14} aria-hidden /></span>
}
function words(a, member) {
  const cardW = (cd) => (member ? null : cardWords(cd))
  const invoice = a.number ? <TextLink className="relative z-[1] !font-normal tabular-nums" onClick={() => openDrawer('inv', a.number)}>{a.number}</TextLink> : null
  switch (a.kind) {
    case 'payment': return { what: a.returned ? <Pending n="decision C">Payment returned</Pending> : 'Payment received', detail: [<B className="!font-semibold">{money(a.amount)}</B>, a.note, cardW(a.card), invoice] }
    case 'failed': return { what: 'Payment failed', detail: [<B className="!font-semibold">{money(a.amount)}</B>, member ? 'Declined' : `${cardWords(a.card)} declined`, invoice] }
    case 'plan': return !a.from ? { what: <>Subscribed to <B className="!font-semibold">{a.to}</B></>, detail: ['The first plan'] }
      : { what: <>{rank(a.to) > rank(a.from) ? 'Upgraded' : 'Switched'} to <B className="!font-semibold">{a.to}</B></>, detail: [`From ${a.from}`] }
    case 'scheduled': return { what: <>Switch to <B className="!font-semibold">{a.to}</B> scheduled</>, detail: [`Starts ${shortDate(a.starts)}`] }
    case 'card': return { what: 'Card updated', detail: member ? ['Card on file replaced'] : [`${cardWords(a.from)} → ${cardWords(a.to)}`] }
    case 'cancel': return { what: 'Plan cancelled', detail: [`Ends ${shortDate(a.ends)}`] }
    case 'ended': return { what: <><B className="!font-semibold">{a.plan}</B> ended</>, detail: [] }
    case 'resumed': return { what: 'Plan resumed', detail: [] }
    default: return { what: a.kind, detail: [] }
  }
}
export function Activity({ b }) {
  const params = useParams()
  const [all, setAll] = useState(false)
  const [filter, setFilter] = useState('all')
  const events = b.activity ?? []
  const n = (t) => events.filter((a) => typeOf(a) === t).length
  const list = filter === 'all' ? events : events.filter((a) => typeOf(a) === filter)
  const shown = all ? list : list.slice(0, 8)
  const member = b.who === 'member'
  const err = params.get('activity') === 'error'
  const options = [{ value: 'all', label: 'All', count: events.length }, { value: 'payment', label: 'Payments', count: n('payment'), dot: 'var(--connected)' },
    { value: 'plan', label: 'Plan changes', count: n('plan'), dot: 'var(--ink)' }, { value: 'card', label: 'Card updates', count: n('card') }].filter((o) => o.value === 'all' || o.count > 0)
  return (
    <section aria-labelledby="bill-activity" className={`${CARD} ${PAD} flex h-full flex-col`}>
      <h2 id="bill-activity" className={T.title}>Activity</h2>
      <p className={T.titleSub}>Payments, plan changes and card updates, newest first.</p>
      {err ? <InlineError className="mt-4" onRetry={() => setParams({ activity: null })}>Activity couldn’t be loaded.</InlineError>
        : !events.length ? <p className={`mt-4 ${T.label}`}>Nothing yet.</p> : (
          <>
            <FilterPills label="Show" value={filter} onChange={(v) => { setFilter(v); setAll(false) }} options={options} className="mt-3 !shrink flex-wrap gap-y-1" />
            <ol className="relative mt-3">
              {/* the line behind the icons */}
              <span aria-hidden className="absolute bottom-5 left-[21px] top-5 w-px bg-[var(--color-line)]" />
              {shown.map((a, i) => {
                const w = words(a, member)
                const detail = w.detail.filter(Boolean)
                return (
                  <li key={`${a.date}-${a.kind}-${i}`} data-activity={typeOf(a)} className="relative -mx-2 flex gap-3 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-tint">
                    <Icon a={a} />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="flex items-baseline justify-between gap-3 text-[14px] leading-5 text-stone-900">
                        <span className="min-w-0">{w.what}</span>
                        <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums">{shortDate(a.date)}</span>
                      </p>
                      {detail.length > 0 && <p className={`mt-0.5 flex flex-wrap gap-x-1.5 ${T.label} tabular-nums`}>{detail.map((x, k) => <span key={k} className="flex gap-x-1.5">{k > 0 && <span aria-hidden className="text-stone-400">·</span>}{x}</span>)}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
            {list.length > 8 && <TextLink className="mt-2 self-start" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</TextLink>}
          </>
        )}
    </section>
  )
}
