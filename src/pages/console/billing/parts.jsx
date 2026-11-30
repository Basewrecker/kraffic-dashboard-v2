import { RefreshCw } from 'lucide-react'
import DrawerShell, { useDrawer } from '../../../components/audit/DrawerShell'
import { openDrawer, setParams, useParams } from '../../../components/audit/parts'
import MenuSelect from '../../../components/ui/MenuSelect'
import SiteLogo from '../../../components/ui/SiteLogo'
import { linkClick } from '../../../router'
import { TODAY, daysUntil, money, shortDate } from '../../../billing/format.js'
import { FAILED_EVENTS, FAILED_PAYMENTS, JOBS, MANUAL_QUEUE, PAYMENTS, PLAN_FLOORS, PLAN_PRICES, RECONCILE, SELLERS, SUBS, WOULD_BLOCK } from '../../../billing/consoleData.js'
import { PLAN_ORDER, bySeller } from '../../../billing/consoleMetrics.js'
import { B, Btn, InlineError, Skeleton, StatusPill, TextLink } from '../../../billing/ui.jsx'
import { PlanDot } from './charts.jsx'

// Screen 8's shared pieces: the card, the table, the row-as-button, the states, the two drawers and the three
// secondary views (Sellers, Health, Would block). Read-only: rows open drawers; nothing changes anything.
export const card = 'rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]'
export const th = 'h-10 px-4 text-left text-[12px] leading-4 font-medium text-stone-500 whitespace-nowrap'
export const td = 'h-12 px-4 align-middle text-[14px] leading-5 text-stone-700'
const RED = ['Restricted', 'Disconnected', 'Overdue', 'Late', 'Failed', 'Retries used up']
const GREEN = ['Connected', 'Active']
export const Pill = ({ s }) => <StatusPill tone={GREEN.includes(s) ? 'active' : RED.includes(s) ? 'overdue' : 'neutral'}>{s}</StatusPill>
export const Empty = ({ children, action }) => <div className="flex flex-col items-start gap-2 px-5 py-10 text-[14px] leading-5 text-stone-600">{children}{action}</div>
export const Rows = ({ n = 5 }) => <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-2 p-4">{Array.from({ length: n }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
export const Failed = ({ what }) => <div className="px-5 py-6"><InlineError onRetry={() => setParams({ show: null })}>{what} couldn’t be loaded.</InlineError></div>
export function Table({ head, children, min = 760, right = [] }) {
  return (
    <div className="overflow-x-auto"><table className="w-full border-collapse" style={{ minWidth: min }}>
      <thead><tr className="border-b border-line bg-[color-mix(in_srgb,var(--tint)_55%,transparent)]">{head.map((h, i) => <th key={h || i} scope="col" className={`${th} ${right.includes(i) ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
      <tbody className="[&>tr:last-child]:border-b-0 [&>tr]:border-b [&>tr]:border-[var(--div)]">{children}</tbody>
    </table></div>
  )
}
export const rowBtn = 'cursor-pointer outline-none transition-colors duration-150 hover:bg-tint focus-visible:bg-tint'
export const rowKeys = (open) => ({ tabIndex: 0, onClick: open, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } } })
const DL = ({ rows }) => <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-2 text-[14px] leading-5">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-stone-500">{k}</dt><dd className="text-stone-900 tabular-nums">{v}</dd></div>)}</dl>
const H3 = ({ children }) => <h3 className="mb-2 mt-6 text-[13px] leading-[18px] font-semibold text-stone-900">{children}</h3>
// a card's header: title, one muted line, something on the right
export const CardHead = ({ title, sub, right, id }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
    <div className="min-w-0"><h2 id={id} className="text-[15px] leading-5 font-semibold text-stone-900">{title}</h2>{sub && <p className="mt-0.5 text-[13px] leading-[18px] text-stone-500 tabular-nums">{sub}</p>}</div>
    {right}
  </div>
)

// a workspace's mark: its initial in a hairline square (sellers' white-label hosts have no public logo); the outline
// keeps it apart from an account's filled tile
export const Tile = ({ name, size = 'h-5 w-5 text-[11px] rounded-[5px]' }) => <span aria-hidden className={`grid shrink-0 place-items-center border border-line font-semibold text-stone-600 ${size}`}>{name[0]}</span>
// an account: its site's logo and name. The sample domains are made up, and a made-up domain can belong to a real
// business (or a parked page) with an unrelated favicon, so only the logos the mock already uses are fetched; the
// rest show their initial, as SiteLogo does for any site without a logo
const LOGOS = new Set(['northfield.example', 'skyluxtravel.com', 'asaptickets.com'])
export const Account = ({ s, sub = false, tiny = false }) => (
  <span className={`flex min-w-0 items-center ${tiny ? 'gap-1.5' : 'gap-2.5'}`}>
    <SiteLogo domain={LOGOS.has(s.domain) ? s.domain : null} name={s.client} className={tiny ? 'h-6 w-6 rounded-full' : 'h-6 w-6 rounded-md'} initialClass="text-[11px]" />
    <span className="min-w-0"><span className="block truncate font-medium text-stone-900">{s.client}</span>{sub && <span className="block truncate text-[12px] leading-4 text-stone-500">{s.email}</span>}</span>
  </span>
)
export const Plan = ({ plan }) => (plan && plan !== '—' ? <span className="inline-flex items-center gap-2 whitespace-nowrap"><PlanDot plan={plan} />{plan}</span> : <span className="text-stone-400">—</span>)

// ---------------------------------------------------------------- drawers
export function SellerDrawer() {
  const drawer = useDrawer('seller', (id) => bySeller(SUBS, SELLERS).find((s) => s.id === id) ?? null)
  const s = drawer.item
  if (!s) return null
  const ok = s.connection === 'Connected'
  const prices = PLAN_PRICES[s.id] ?? {}
  return (
    <DrawerShell drawer={drawer} title={s.name} meta={s.host}>
      <div className="flex flex-wrap items-center gap-2"><Pill s={s.connection} /><StatusPill>{s.mode}</StatusPill></div>
      <p className="mt-3"><a href={`/console/white-label/${s.id}/payments`} onClick={linkClick(`/console/white-label/${s.id}/payments`)} className="text-[13px] font-medium text-ink underline-offset-2 hover:underline">Open workspace’s Payments page</a></p>
      <H3>Now</H3>
      <DL rows={[['Live subscriptions', s.active || '—'], ['Overdue', s.overdue || '—'], ['MRR', s.mrr ? money(s.mrr) : '—'], ['Went live', shortDate(s.live)]]} />
      <H3>Go-live checklist</H3>
      <DL rows={[['Stripe connected', ok ? 'Passed' : 'Not yet'], ['Stripe verified', ok ? 'Passed' : 'Not yet'], ['A priced plan shown', 'Passed'], ['Failed-payment emails off', ok ? 'Self-confirmed' : 'Not yet']]} />
      <H3>Prices per plan</H3>
      {/* the pricing floor may show here and only here: superadmin view */}
      <table className="w-full border-collapse text-[14px] leading-5"><thead><tr className="border-b border-line text-left text-[12px] font-medium text-stone-500"><th className="py-1.5 font-medium">Plan</th><th className="py-1.5 text-right font-medium">Price</th><th className="py-1.5 text-right font-medium">Floor</th></tr></thead>
        <tbody>{PLAN_ORDER.map((p) => <tr key={p} className="border-b border-[var(--div)] last:border-b-0"><td className="py-2 text-stone-900"><Plan plan={p} /></td><td className="py-2 text-right font-semibold tabular-nums text-stone-900">{money(prices[p])}</td><td className="py-2 text-right tabular-nums text-stone-500">{money(PLAN_FLOORS[p])}</td></tr>)}</tbody></table>
      <H3>Last 10 payments</H3>
      <ul className="divide-y divide-[var(--div)] text-[13px] leading-[18px]">{PAYMENTS.map((p, i) => <li key={i} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 truncate text-stone-700"><span className="tabular-nums text-stone-500">{shortDate(p.date)}</span> · {p.client} · {p.plan}</span><span className="flex shrink-0 items-center gap-2"><span className="font-semibold tabular-nums text-stone-900">{money(p.amount)}</span><Pill s={p.result} /></span></li>)}</ul>
      <H3>Last 10 events</H3>
      <ul className="flex flex-col gap-1.5 text-[13px] leading-[18px] text-stone-600 tabular-nums">{['Nov 27 14:02 · invoice.paid', 'Nov 27 14:02 · customer.subscription.updated', 'Nov 27 09:14 · account.updated', 'Nov 26 18:30 · invoice.payment_failed', 'Nov 26 18:30 · invoice.created'].map((e) => <li key={e}>{e}</li>)}</ul>
    </DrawerShell>
  )
}
export function SubDrawer() {
  const drawer = useDrawer('sub', (id) => SUBS.find((s) => s.id === id) ?? null)
  const s = drawer.item
  if (!s) return null
  const fail = FAILED_PAYMENTS.find((f) => f.sub === s.id && !f.outcome.startsWith('Paid'))
  return (
    <DrawerShell drawer={drawer} title={s.client} meta={`${s.email} · ${s.seller}`}>
      <div className="flex flex-wrap items-center gap-2"><Pill s={s.state} />{s.flags.map((f) => <StatusPill key={f}>{f}</StatusPill>)}</div>
      <p className="mt-3"><a href="/plans?billing=live&userId=42&tab=billing" onClick={linkClick('/plans?billing=live&userId=42&tab=billing')} className="text-[13px] font-medium text-ink underline-offset-2 hover:underline">View as client</a></p>
      <H3>What was bought</H3>
      <DL rows={[['Plan', <Plan key="p" plan={s.plan} />], ['Price', s.price == null ? '—' : `${money(s.price)} per month`], ['Limits', '200 prompts · 5 competitors · 3 logins'], ['Started', shortDate(s.started)], [s.state === 'Ended' ? 'Ended' : 'Renews / ends', shortDate(s.date)]]} />
      {fail && <><H3>Payment problem</H3><DL rows={[['Failed', shortDate(fail.failedOn)], ['Why', fail.reason], ['Retries', `${fail.attempts} of ${fail.of}`], ['Next retry', fail.nextRetry ? (fail.nextRetry === TODAY ? 'Today' : shortDate(fail.nextRetry)) : 'None left'], ['Grace ends', shortDate(s.date)]]} /></>}
      <H3>Invoices and payments</H3>
      <ul className="divide-y divide-[var(--div)] text-[13px] leading-[18px]">{['INV-0003 · Oct 27', 'INV-0002 · Sep 27', 'INV-0001 · Aug 27'].map((n) => <li key={n} className="flex items-center justify-between py-2"><span className="tabular-nums text-stone-700">{n}</span><span className="flex items-center gap-2"><span className="font-semibold tabular-nums text-stone-900">{money(s.price)}</span><StatusPill>Paid</StatusPill></span></li>)}</ul>
      <H3>Events</H3>
      <ul className="flex flex-col gap-1.5 text-[13px] leading-[18px] text-stone-600 tabular-nums"><li>Oct 27 10:01 · invoice.paid</li><li>Oct 27 10:00 · invoice.created</li><li>Aug 27 14:22 · checkout.session.completed</li></ul>
      {s.flags.includes('Override') && <><H3>Staff override</H3><DL rows={[['By', 'priya@auden.ai'], ['When', 'Nov 12'], ['Why', 'Access kept during a card dispute']]} /></>}
    </DrawerShell>
  )
}

// ---------------------------------------------------------------- Sellers (secondary)
export function Sellers({ show }) {
  if (show === 'loading') return <Rows />
  if (show === 'error') return <Failed what="Sellers" />
  if (show === 'empty') return <Empty>No workspace has set up payments yet.</Empty>
  const rows = bySeller(SUBS, SELLERS)
  const list = show === 'small' ? rows.slice(1, 2) : rows
  return (
    <Table head={['Workspace', 'Connection', 'Mode', 'Live subscriptions', 'MRR', 'Went live', 'Last problem']} min={980}>
      {list.map((s) => (
        <tr key={s.id} className={rowBtn} aria-label={`Open ${s.name}`} {...rowKeys(() => openDrawer('seller', s.id))}>
          <td className={td}><span className="flex items-center gap-2.5"><Tile name={s.name} size="h-7 w-7 text-[12px] rounded-md" /><span><span className="block font-medium text-stone-900">{s.name}</span><span className="block text-[12px] leading-4 text-stone-500">{s.host}</span></span></span></td>
          <td className={td}><Pill s={s.connection} /></td>
          <td className={td}><StatusPill>{s.mode}</StatusPill></td>
          <td className={`${td} tabular-nums`}>{s.active ? <><B>{s.active}</B> active{s.overdue ? <> · <B>{s.overdue}</B> overdue</> : null}</> : '—'}</td>
          <td className={`${td} tabular-nums`}>{s.mrr ? <B>{money(s.mrr)}</B> : '—'}</td>
          <td className={`${td} tabular-nums`}>{shortDate(s.live)}</td>
          <td className={`${td} max-w-[260px] text-pretty text-stone-600`}>{s.problem ?? '—'}</td>
        </tr>
      ))}
    </Table>
  )
}

// ---------------------------------------------------------------- Health (secondary): jobs, reconcile, drift, manual queue
export function Health({ show }) {
  const q = useParams()
  const never = q.get('jobs') === 'never'
  const box = (title, right, body) => <section className={`${card} overflow-hidden`}><CardHead title={title} right={right} />{body}</section>
  const empty = show === 'empty'
  const err = show === 'error'
  const load = show === 'loading'
  return (
    <div className="flex flex-col gap-4">
      {box('Jobs', <span className="flex items-center gap-3 text-[13px] leading-[18px] text-stone-500 tabular-nums">as of 2:14 PM<Btn look="line" size="sm" onClick={() => setParams({ show: null })}><RefreshCw size={13} aria-hidden />Refresh</Btn></span>,
        load ? <Rows n={4} /> : err ? <Failed what="Health" /> : (
          <Table head={['Job', 'How often', 'Last ran', 'Last succeeded', 'State', 'Last error']}>
            {JOBS.map((j) => { const st = never ? 'Late' : j.state; return (
              <tr key={j.name}><td className={`${td} font-medium text-stone-900`}>{j.name}</td><td className={td}>{j.every}</td>
                <td className={`${td} tabular-nums`}>{never ? 'Never ran' : <>ran <B>{j.ran}</B></>}</td><td className={`${td} tabular-nums`}>{never ? '—' : j.ok}</td>
                <td className={td}><Pill s={st} /></td><td className={`${td} text-stone-600`}>{never ? '—' : j.error ?? '—'}</td></tr>
            ) })}
          </Table>
        ))}
      {box('Reconcile report (daily)', !empty && !load && !err ? <span className="text-[13px] text-stone-600"><B>{RECONCILE.length}</B> differences</span> : null,
        load ? <Rows n={2} /> : err ? <Failed what="Health" /> : empty ? <Empty>No differences.</Empty> : (
          <Table head={['Subscription', 'Our records', 'Stripe']}>{RECONCILE.map((r) => <tr key={r.what}><td className={`${td} font-medium text-stone-900`}>{r.what}</td><td className={td}>{r.ours}</td><td className={td}>{r.theirs}</td></tr>)}</Table>
        ))}
      <div className="grid gap-4 lg:grid-cols-2">
        {box('Drift report (daily)', null, load ? <Rows n={1} /> : err ? <Failed what="Health" /> : <Empty>No differences.</Empty>)}
        {/* a payment that arrived after a plan ended: staff handle it elsewhere */}
        {box('Manual queue', !empty && !load && !err ? <span className="text-[13px] text-stone-600"><B>{MANUAL_QUEUE.length}</B> to look at</span> : null,
          load ? <Rows n={1} /> : err ? <Failed what="Health" /> : empty ? <Empty>Nothing to look at.</Empty> : <ul className="divide-y divide-[var(--div)]">{MANUAL_QUEUE.map((m) => <li key={m.what} className="px-5 py-4 text-[14px] leading-5 text-stone-700 text-pretty"><span className="font-medium text-stone-900">{m.what}</span> · {m.note}</li>)}</ul>)}
      </div>
      <p className="text-[13px] leading-[18px] text-stone-500">Events that failed are listed in <TextLink onClick={() => setParams({ tab: 'dunning', show: null })}>Dunning</TextLink>.</p>
    </div>
  )
}
export function FailedEvents({ show }) {
  if (show === 'loading') return <Rows n={2} />
  if (show === 'error') return <Failed what="Events" />
  if (show === 'empty') return <Empty>No failed events.</Empty>
  return (
    <Table head={['Type', 'Seller', 'Object', 'Received', 'Attempts', 'Last error']}>
      {FAILED_EVENTS.map((e) => <tr key={e.object}><td className={`${td} font-medium text-stone-900`}>{e.type}</td><td className={td}>{e.seller}</td><td className={`${td} tabular-nums`}>{e.object}</td><td className={`${td} tabular-nums`}>{e.received}</td><td className={`${td} tabular-nums`}><B>{e.attempts}</B> attempts</td><td className={`${td} text-stone-600`}>{e.error}</td></tr>)}
    </Table>
  )
}

// ---------------------------------------------------------------- Would block (secondary)
const REASONS = { passed: (w) => w.why.startsWith('Access date passed'), none: (w) => w.why === 'No access date', member: (w) => w.why.startsWith('Team member') }
export function WouldBlock({ show }) {
  const q = useParams()
  const days = q.get('days') ?? '7'
  const reason = REASONS[q.get('why')] ? q.get('why') : 'all'
  const ws = SELLERS.some((s) => s.id === q.get('ws')) ? q.get('ws') : 'all'
  const base = show === 'small' ? WOULD_BLOCK.slice(0, 1) : WOULD_BLOCK
  const list = base.filter((w) => (reason === 'all' || REASONS[reason](w)) && (ws === 'all' || w.seller === SELLERS.find((s) => s.id === ws).name))
  return (
    <>
      <div className="flex flex-col gap-3 border-b border-line px-5 py-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] leading-[18px] text-stone-700">Report only. Nothing here is blocked.</p>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <MenuSelect value={reason} onChange={(v) => setParams({ why: v === 'all' ? null : v })} listLabel="Reason" width="w-64" groups={[{ items: [{ id: 'all', label: 'All reasons' }, { id: 'passed', label: 'Access date passed' }, { id: 'none', label: 'No access date' }, { id: 'member', label: 'Team member with an old date' }] }]} />
          <MenuSelect value={ws} onChange={(v) => setParams({ ws: v === 'all' ? null : v })} listLabel="Workspace" width="w-56" groups={[{ items: [{ id: 'all', label: 'All workspaces' }, ...SELLERS.map((s) => ({ id: s.id, label: s.name }))] }]} />
          <MenuSelect value={days} onChange={(v) => setParams({ days: v })} listLabel="Period" width="w-44" groups={[{ items: [{ id: '7', label: 'Last 7 days' }, { id: '30', label: 'Last 30 days' }] }]} />
        </div>
      </div>
      {show === 'loading' ? <Rows /> : show === 'error' ? <Failed what="This report" /> : show === 'empty' ? <Empty>Nothing would be blocked.</Empty>
        : !list.length ? <Empty action={<TextLink onClick={() => setParams({ why: null, ws: null })}>Clear filters</TextLink>}>Nothing would be blocked for this reason and workspace.</Empty> : (
        <Table head={['Account', 'What it would block', 'Why', 'Times', 'Last seen']}>
          {list.map((w) => (
            <tr key={w.account}><td className={td}><span className="font-medium text-stone-900">{w.account}</span><span className="block text-[12px] leading-4 text-stone-500">{w.seller}</span></td>
              <td className={td}>{w.what}</td><td className={`${td} text-stone-600`}>{w.why}</td><td className={`${td} tabular-nums`}><B>{w.times}</B></td><td className={`${td} tabular-nums`}>{w.seen}</td></tr>
          ))}
        </Table>
      )}
    </>
  )
}
export const graceLeft = (iso) => daysUntil(iso)
