import { ArrowDownRight, ArrowUpRight, Layers, Search, Table2 } from 'lucide-react'
import { openDrawer, setParams, useParams } from '../../components/audit/parts'
import MenuSelect from '../../components/ui/MenuSelect'
import { TODAY, money, shortDate, signedMoney } from '../../billing/format.js'
import { FAILED_PAYMENTS, HISTORY, PLAN_FLOORS, PLAN_PRICES, SELLERS, SUBS, WOULD_BLOCK, JOBS } from '../../billing/consoleData.js'
import { PLAN_ORDER, byPlan, bySeller, isPaying, kpis, lastMonths, movement, series, signed, sum } from '../../billing/consoleMetrics.js'
import { B, InlineError, ShellBanner, Skeleton, StatusPill, TextLink } from '../../billing/ui.jsx'
import ConsoleShell from './ConsoleShell'
import { AccountDots, MrrBars, PlanBar, PlanDot, Sparkline } from './billing/charts.jsx'
import { Account, CardHead, Empty, Failed, FailedEvents, Health, Pill, Plan, Rows, SellerDrawer, Sellers, SubDrawer, Table, Tile, WouldBlock, card, rowBtn, rowKeys, td } from './billing/parts.jsx'

// Screen 8. The superadmin billing view (/console/billing): Kraffic staff only, and READ-ONLY in v1. Nothing on this
// view changes anything: no retry, override, reopen, expire or edit, and no disabled versions of those either. A person
// can filter, sort, search, open a row's drawer, change tab and range, Refresh and Retry (both only read again), and
// follow "View as client" and "Open workspace's Payments page".
// Built on Walbox's Subscriptions screen (owner, 2026-11-28): breadcrumb and search, the big title with one summary line,
// sub-tabs, the KPI strip, the "Accounts by plan" hero and the subscriptions table. The old tabs map in:
//   Lifecycle = the old Subscriptions tab (overview + table) · Revenue = MRR over time + by seller · Plans = by plan, with
//   the pricing floor (screen 8 only) · Dunning = overdue, failed payments, retries + Health's "Events that failed" ·
//   Sellers, Health (jobs, reconcile, drift, manual queue) and Would block = the secondary views, on the right of the
//   tab row and in the sidebar.
// Previews: ?tab=lifecycle|revenue|plans|dunning|sellers|health|block (old: subscriptions → lifecycle) · ?mode=off|test|live
// · ?show=loading|error|empty|small · ?range=3|6|12 · ?q= · ?state= · ?by= · ?sort= · ?group=plan · ?seller= / ?sub=
// (the drawers) · ?jobs=never
const MAIN = [['lifecycle', 'Lifecycle'], ['revenue', 'Revenue'], ['plans', 'Plans'], ['dunning', 'Dunning']]
const MORE = [['sellers', 'Sellers'], ['health', 'Health'], ['block', 'Would block']]
const TABS = [...MAIN, ...MORE].map(([t]) => t)
const STATES = ['All', 'Active', 'Overdue', 'Cancelling', 'Pending', 'Demo', 'Set by hand', 'Ended']
const SORTS = [['mrr', 'MRR, high to low'], ['renews', 'Renews soonest'], ['name', 'Account, A to Z'], ['newest', 'Newest first']]
const ALL = series(HISTORY, SUBS)
const OVERDUE = SUBS.filter((s) => s.state === 'Overdue')

// ---------------------------------------------------------------- small pieces
// a change: arrow + signed value, ink; red only for churn going the wrong way (the locked rule)
function Delta({ text, up, bad = false, className = '' }) {
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return <span className={`inline-flex items-center gap-0.5 text-[13px] leading-[18px] font-semibold tabular-nums ${bad ? 'text-negative' : 'text-stone-900'} ${className}`}><Icon size={14} strokeWidth={2.25} aria-hidden />{text}</span>
}
// 3M · 6M · 12M (reads only: it changes what the charts show)
function Range({ value }) {
  return (
    <div role="group" aria-label="Range" className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg bg-tint p-0.5">
      {[3, 6, 12].map((n) => (
        <button key={n} type="button" aria-pressed={value === n} onClick={() => setParams({ range: n === 12 ? null : n })}
          className={`h-7 rounded-md px-2.5 text-[13px] leading-[18px] font-medium tabular-nums outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus ${value === n ? 'bg-surface text-stone-900 shadow-[var(--shadow-card)]' : 'text-stone-500 hover:text-stone-900'}`}>
          {n}M
        </button>
      ))}
    </div>
  )
}
// The KPI strip: one card, three cells split by hairlines, each with its faint sparkline behind
function Strip({ cells, loading, error = false }) {
  if (error) return <section aria-label="Key numbers" className={`${card} enter`} style={{ '--i': 1 }}><Failed what="These numbers" /></section>
  return (
    <section aria-label="Key numbers" className={`${card} enter grid overflow-hidden md:grid-cols-3`} style={{ '--i': 1 }}>
      {cells.map((c, i) => (
        <div key={c.label} className="relative min-h-[118px] border-line px-5 pb-4 pt-4 max-md:border-b max-md:last:border-b-0 md:border-r md:last:border-r-0">
          {!loading && c.spark && <Sparkline values={c.spark} delay={240 + i * 80} className="absolute bottom-0 right-0 h-[56%] w-[46%]" />}
          <div className="relative flex items-center justify-between gap-3">
            <span className="text-[13px] leading-[18px] font-medium text-stone-500">{c.label}</span>
            {!loading && c.delta}
          </div>
          {loading ? <><Skeleton className="relative mt-3 h-8 w-32" /><Skeleton className="relative mt-2 h-4 w-40" /></> : (
            <>
              <p className="relative mt-2 text-[30px] leading-9 font-bold tracking-[-0.03em] text-stone-900 tabular-nums">{c.value}{c.unit && <span className="ml-0.5 text-[17px] font-normal tracking-normal text-stone-500">{c.unit}</span>}</p>
              <p className="relative mt-1 text-[13px] leading-[18px] text-stone-500 tabular-nums">{c.note}</p>
            </>
          )}
        </div>
      ))}
    </section>
  )
}
function mainStrip(s, loading, none) {
  const k = kpis(s)
  const spark = (f) => s.map(f)
  if (none) return [{ label: 'MRR', value: '$0', note: 'No paying accounts' }, { label: 'Paying accounts', value: '0', note: 'No paying accounts' }, { label: 'Monthly churn', value: '—', note: 'Nothing to measure yet' }]
  return [
    { label: 'MRR', value: money(k.mrr), note: <>vs {money(k.mrrPrev)} last month</>, delta: <Delta up={k.mrrDeltaPct >= 0} text={`${signed(k.mrrDeltaPct)}%`} />, spark: spark((m) => m.mrr) },
    { label: 'Paying accounts', value: k.paying, note: <>{k.fresh} new this month · {SUBS.filter((x) => x.state === 'Pending').length} pending</>, delta: <Delta up={k.payingDelta >= 0} text={signed(k.payingDelta, 0)} />, spark: spark((m) => m.paying) },
    { label: 'Monthly churn', value: k.churnPct.toFixed(1), unit: '%', note: <>{k.churned} ended · {SUBS.filter((x) => x.state === 'Cancelling').length} cancelling</>, delta: <Delta up={k.churnDeltaPts > 0} bad={k.churnDeltaPts > 0} text={signed(k.churnDeltaPts, 1, ' pts')} />, spark: spark((m) => m.churnPct) },
  ].map((c) => ({ ...c, spark: loading ? null : c.spark }))
}

// Revenue's strip: the numbers the MRR chart doesn't already say
function revenueStrip(s, none) {
  if (none) return [{ label: 'Annual run rate', value: '$0', note: 'No paying accounts' }, { label: 'Average per account', value: '—', note: 'No paying accounts' }, { label: 'Net new MRR', value: '$0', note: 'Nothing this month' }]
  const k = kpis(s)
  const mv = movement(s)
  const avg = (m) => (m.paying ? Math.round(m.mrr / m.paying) : 0)
  const [prev, now] = s.slice(-2)
  const avgPct = avg(prev) ? ((avg(now) - avg(prev)) / avg(prev)) * 100 : 0
  return [
    { label: 'Annual run rate', value: money(k.mrr * 12), note: <>This month’s MRR × 12</>, delta: <Delta up={k.mrrDeltaPct >= 0} text={`${signed(k.mrrDeltaPct)}%`} />, spark: s.map((m) => m.mrr) },
    { label: 'Average per account', value: money(avg(now)), note: <>vs {money(avg(prev))} last month</>, delta: <Delta up={avgPct >= 0} text={`${signed(avgPct)}%`} />, spark: s.map(avg) },
    { label: 'Net new MRR', value: signedMoney(mv.end - mv.start), note: <>{signedMoney(mv.fresh)} new · {signedMoney(-mv.churned)} churned</>, spark: s.map((m, i) => (i ? m.mrr - s[i - 1].mrr : 0)).slice(1) },
  ]
}

// the secondary views' strips
function sellerStrip(none) {
  if (none) return [{ label: 'Workspaces', value: '0', note: 'None has set up payments' }, { label: 'Connected to Stripe', value: '0', note: '—' }, { label: 'Need a look', value: '0', note: '—' }]
  const count = (f) => SELLERS.filter(f).length
  const look = SELLERS.filter((x) => ['Disconnected', 'Restricted'].includes(x.connection))
  return [
    { label: 'Workspaces', value: SELLERS.length, note: <>{count((x) => x.mode === 'Live')} live · {count((x) => x.mode === 'Test mode')} in test mode · {count((x) => x.mode === 'Off')} off</> },
    { label: 'Connected to Stripe', value: count((x) => x.connection === 'Connected'), unit: ` of ${SELLERS.length}`, note: <>{count((x) => x.connection === 'Not verified')} not verified · {count((x) => x.connection === 'Not connected')} not connected</> },
    { label: 'Need a look', value: look.length, note: look.map((x) => `${x.name}: ${x.connection.toLowerCase()}`).join(' · '), delta: <span className="inline-flex items-center gap-1.5 text-[13px] leading-[18px] font-medium text-stone-600"><span aria-hidden className="h-2 w-2 rounded-full bg-negative" />Payments at risk</span> },
  ]
}
function blockStrip(none) {
  if (none) return [{ label: 'Would have blocked', value: '0', note: 'Last 7 days' }, { label: 'Accounts', value: '0', note: '—' }, { label: 'Most often', value: '—', note: '—' }]
  const top = [...WOULD_BLOCK].sort((a, b) => b.times - a.times)[0]
  return [
    { label: 'Would have blocked', value: sum(WOULD_BLOCK, (w) => w.times), unit: ' times', note: 'Last 7 days · report only, nothing was blocked' },
    { label: 'Accounts', value: WOULD_BLOCK.length, note: <>across {new Set(WOULD_BLOCK.map((w) => w.seller)).size} workspaces</> },
    { label: 'Most often', value: top.what, note: <>{top.account} · {top.times} times · {top.why.toLowerCase()}</> },
  ]
}

// ---------------------------------------------------------------- Lifecycle: the hero + the table
// who moved this month, each a chip that opens the account's drawer
function ThisMonth() {
  const month = ALL[ALL.length - 1].month
  const lines = [
    ['Joined', SUBS.filter((s) => isPaying(s) && s.started?.startsWith(month))],
    ['Ending', SUBS.filter((s) => s.state === 'Cancelling')],
    ['Ended', SUBS.filter((s) => s.state === 'Ended' && s.date.startsWith(month))],
  ].filter(([, l]) => l.length)
  return (
    <dl className="mt-auto flex flex-col gap-2 border-t border-[var(--div)] pt-4 max-lg:mt-6">
      {lines.map(([label, list]) => (
        <div key={label} className="flex items-start gap-3">
          <dt className="w-14 shrink-0 pt-1 text-[13px] leading-[18px] text-stone-500">{label}</dt>
          <dd className="flex min-w-0 flex-wrap gap-1.5">
            {list.map((s) => (
              <button key={s.id} type="button" onClick={() => openDrawer('sub', s.id)} className="inline-flex h-7 items-center rounded-full border border-line pl-0.5 pr-2.5 text-[13px] leading-[18px] outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus">
                <Account s={s} tiny />
              </button>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  )
}
function PlansHero({ range, show, off }) {
  const rows = byPlan(SUBS)
  const k = kpis(ALL)
  const months = lastMonths(ALL, range)
  const workspaces = new Set(SUBS.filter(isPaying).map((s) => s.seller)).size
  const none = show === 'empty' || off
  return (
    <section aria-labelledby="hero-title" className={`${card} enter grid gap-8 p-6 lg:grid-cols-[minmax(380px,5fr)_7fr] lg:gap-10`} style={{ '--i': 2 }}>
      <div className="flex min-w-0 flex-col">
        <h2 id="hero-title" className="text-[16px] leading-6 font-semibold text-stone-900">Accounts by plan</h2>
        <p className="text-[13px] leading-[18px] text-stone-500 tabular-nums">{show === 'loading' ? 'Loading…' : none ? 'No paying accounts yet' : <>{k.paying} paying across {workspaces} workspaces · {money(k.mrr)} MRR</>}</p>
        {show === 'loading' ? <div className="mt-8 flex flex-col gap-3"><Skeleton className="h-16 w-40" /><Skeleton className="h-2.5 w-full" /><Skeleton className="h-16 w-full" /></div>
          : show === 'error' ? <InlineError className="mt-8" onRetry={() => setParams({ show: null })}>Accounts by plan couldn’t be loaded.</InlineError>
          : none ? <p className="mt-8 max-w-[340px] text-[14px] leading-5 text-stone-600 text-pretty">{off ? 'Billing is switched off, so no account pays through Stripe. Accounts appear here by plan once it’s on.' : 'No account pays for a plan yet. Each one appears here, by plan, from its first payment.'}</p>
          : (
            <>
              <p className="mt-7 text-[13px] leading-[18px] text-stone-500">Paying accounts</p>
              <div className="mt-1 flex items-center gap-3">
                <span className="text-display text-stone-900 tabular-nums">{k.paying}</span>
                <span className="inline-flex h-6 items-center rounded-full border border-line px-2"><Delta up={k.payingDelta >= 0} text={Math.abs(k.payingDelta)} className="text-[12px]" /></span>
              </div>
              <p className="mt-1 text-[14px] leading-5 text-stone-500">{k.fresh} joined and {k.churned} ended this month</p>
              <PlanBar rows={rows} className="mt-6 h-2.5" />
              <ul className="mt-5 grid grid-cols-4 divide-x divide-[var(--div)]">
                {rows.map((r) => (
                  <li key={r.plan} className="min-w-0 px-4 first:pl-0">
                    <p className="text-[26px] leading-8 font-bold tracking-[-0.02em] text-stone-900 tabular-nums">{r.pct}<span className="ml-0.5 text-[14px] font-normal tracking-normal text-stone-500">%</span></p>
                    <p className="mt-1 flex items-center gap-1.5 truncate text-[13px] leading-[18px] font-medium text-stone-900"><PlanDot plan={r.plan} />{r.plan}</p>
                    <p className="mt-0.5 truncate text-[12px] leading-4 text-stone-500 tabular-nums">{r.count} · {money(r.mrr)}</p>
                  </li>
                ))}
              </ul>
              <ThisMonth />
            </>
          )}
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] leading-[18px] font-medium text-stone-900">Every paying account, month by month</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[12px] leading-4 text-stone-500"><span>One dot per account, by plan</span><span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full border border-dashed" style={{ borderColor: 'var(--wb-ended)' }} />ended that month</span></p>
          </div>
          <Range value={range} />
        </div>
        {show === 'loading' ? <Skeleton className="min-h-[300px] flex-1" /> : show === 'error' ? null : none ? <div className="grid min-h-[300px] flex-1 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--tint)_55%,transparent)] text-[13px] text-stone-500">Nothing to plot yet</div> : <AccountDots key={range} months={months} />}
      </div>
    </section>
  )
}

function SubsTable({ show, off }) {
  const q = useParams()
  const text = q.get('q') ?? ''
  const state = STATES.find((s) => s.toLowerCase() === (q.get('state') ?? '').toLowerCase()) ?? 'All'
  const seller = q.get('by') ?? 'all'
  const sort = SORTS.some(([k]) => k === q.get('sort')) ? q.get('sort') : 'mrr'
  const group = q.get('group') === 'plan'
  const base = show === 'empty' || off ? [] : show === 'small' ? SUBS.slice(0, 1) : SUBS
  const match = (s) => (state === 'All' || s.state === state) && (seller === 'all' || s.seller === seller) && (!text || `${s.client} ${s.email} ${s.seller}`.toLowerCase().includes(text.toLowerCase()))
  const by = { mrr: (a, b) => (b.price ?? -1) - (a.price ?? -1), renews: (a, b) => a.date.localeCompare(b.date), name: (a, b) => a.client.localeCompare(b.client), newest: (a, b) => (b.started ?? '').localeCompare(a.started ?? '') }[sort]
  const list = base.filter(match).sort(by)
  const count = (st) => (st === 'All' ? base.length : base.filter((s) => s.state === st).length)
  const groups = group ? [...PLAN_ORDER, '—'].map((p) => ({ p, rows: list.filter((s) => (p === '—' ? !PLAN_ORDER.includes(s.plan) : s.plan === p)) })).filter((g) => g.rows.length) : [{ p: null, rows: list }]
  const row = (s) => (
    <tr key={s.id} className={rowBtn} aria-label={`Open ${s.client}`} {...rowKeys(() => openDrawer('sub', s.id))}>
      <td className={td}><Account s={s} /></td>
      <td className={td}><span className="flex items-center gap-2 whitespace-nowrap"><Tile name={s.seller} />{s.seller}</span></td>
      <td className={td}><Plan plan={s.plan} /></td>
      <td className={td}><Pill s={s.state} /></td>
      <td className={`${td} text-right tabular-nums`}>{s.price == null ? <span className="text-stone-400">—</span> : <B className={isPaying(s) ? '' : '!font-semibold !text-stone-500'}>{money(s.price)}</B>}</td>
      <td className={`${td} whitespace-nowrap tabular-nums`}><span className="text-stone-500">{s.state === 'Ended' ? 'Ended ' : s.state === 'Cancelling' ? 'Ends ' : ''}</span>{shortDate(s.date)}</td>
      <td className={td}><span className="flex flex-wrap gap-1">{s.flags.length ? s.flags.map((f) => <StatusPill key={f}>{f}</StatusPill>) : <span className="text-stone-400">—</span>}</span></td>
    </tr>
  )
  const segBtn = (on) => `-mb-px inline-flex h-11 items-center gap-2 border-b-2 text-[14px] leading-5 font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus ${on ? 'border-ink text-stone-900' : 'border-transparent text-stone-500 hover:text-stone-900'}`
  return (
    <section aria-label="Subscriptions" className={`${card} enter overflow-hidden`} style={{ '--i': 3 }}>
      <div role="group" aria-label="View" className="flex items-center gap-6 border-b border-line px-5">
        <button type="button" aria-pressed={!group} onClick={() => setParams({ group: null })} className={segBtn(!group)}><Table2 size={15} aria-hidden />All subscriptions<span className="text-[12px] font-normal text-stone-500 tabular-nums">{base.length}</span></button>
        <button type="button" aria-pressed={group} onClick={() => setParams({ group: 'plan' })} className={segBtn(group)}><Layers size={15} aria-hidden />By plan</button>
      </div>
      <div className="flex flex-col gap-2 border-b border-line px-5 py-3 md:flex-row md:items-center">
        <label className="flex h-8 w-full items-center gap-2 rounded-lg border border-line bg-raised px-2.5 focus-within:border-[var(--color-line-strong)] md:w-72">
          <Search size={14} className="shrink-0 text-stone-500" aria-hidden />
          <input value={text} onChange={(e) => setParams({ q: e.target.value || null })} placeholder="Search by account, email or workspace" aria-label="Search subscriptions" className="min-w-0 flex-1 bg-transparent text-[13px] text-stone-900 outline-none placeholder:text-stone-500" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <MenuSelect prefix="Status" listLabel="Status" value={state} align="left" width="w-60" onChange={(v) => setParams({ state: v === 'All' ? null : v.toLowerCase() })}
            groups={[{ items: STATES.map((st) => ({ id: st, label: st === 'All' ? 'All statuses' : st, short: st === 'All' ? 'All' : st, meta: count(st) })) }]} />
          <MenuSelect prefix="Workspace" listLabel="Workspace" value={seller} align="left" width="w-60" onChange={(v) => setParams({ by: v === 'all' ? null : v })}
            groups={[{ items: [{ id: 'all', label: 'All workspaces', short: 'All', meta: base.length }, ...SELLERS.map((s) => ({ id: s.name, label: s.name, meta: base.filter((x) => x.seller === s.name).length }))] }]} />
          <MenuSelect prefix="Sort by" listLabel="Sort by" value={sort} align="left" width="w-56" onChange={(v) => setParams({ sort: v === 'mrr' ? null : v })}
            groups={[{ items: SORTS.map(([id, label]) => ({ id, label })) }]} />
        </div>
      </div>
      {show === 'loading' ? <Rows n={6} /> : show === 'error' ? <Failed what="Subscriptions" />
        : !base.length ? <Empty>{off ? 'Billing is switched off. No subscriptions run through Stripe.' : 'No subscriptions yet.'}</Empty>
          : !list.length ? <Empty action={<TextLink onClick={() => setParams({ q: null, state: null, by: null })}>Clear search and filters</TextLink>}>No {state === 'All' ? 'matching' : state.toLowerCase()} subscriptions{text ? <> for “{text}”</> : null}.</Empty>
            : (
              <>
                <Table head={['Account', 'Workspace', 'Plan', 'Status', 'MRR', 'Renews', 'Notes']} min={980} right={[4]}>
                  {groups.map((g) => g.p == null ? g.rows.map(row) : [
                    <tr key={`g-${g.p}`} className="bg-[color-mix(in_srgb,var(--tint)_40%,transparent)]"><td colSpan={7} className="h-9 px-4 text-[13px] leading-[18px] text-stone-600"><span className="inline-flex items-center gap-2 font-semibold text-stone-900">{g.p === '—' ? 'No plan' : <><PlanDot plan={g.p} />{g.p}</>}</span><span className="ml-2 tabular-nums">{g.rows.length} · {money(sum(g.rows.filter(isPaying), (s) => s.price))} MRR</span></td></tr>,
                    ...g.rows.map(row),
                  ])}
                </Table>
                {/* full data: 50 rows a page; small data keeps its headers and has no pagination */}
                {base.length > 1 && <p className="border-t border-line px-5 py-3 text-[13px] leading-[18px] text-stone-500 tabular-nums">Showing 1–{list.length} of {list.length} · 50 rows per page</p>}
              </>
            )}
    </section>
  )
}

// ---------------------------------------------------------------- Revenue: MRR over time + by workspace
function Revenue({ range, show, off }) {
  const k = kpis(ALL)
  const mv = movement(ALL)
  const sellers = bySeller(SUBS, SELLERS).sort((a, b) => b.mrr - a.mrr)
  const none = show === 'empty' || off
  const prevName = new Date(`${ALL[ALL.length - 2].month}-15`).toLocaleString('en-US', { month: 'long' })
  const steps = [['New accounts', mv.fresh, `${k.fresh} accounts`], ['Expansion, net', mv.expansion, 'upgrades, net'], ['Churned', -mv.churned, `${k.churned} account${k.churned === 1 ? '' : 's'}`]]
  const most = Math.max(...steps.map(([, v]) => Math.abs(v)), 1)
  return (
    <>
      <section aria-labelledby="mrr-title" className={`${card} enter grid gap-8 p-6 lg:grid-cols-[1fr_300px]`} style={{ '--i': 2 }}>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="mrr-title" className="text-[16px] leading-6 font-semibold text-stone-900">Monthly recurring revenue</h2>
              <p className="text-[13px] leading-[18px] text-stone-500">All workspaces, at each month’s end</p>
            </div>
            <Range value={range} />
          </div>
          {show === 'loading' ? <Skeleton className="mt-6 h-[300px]" /> : show === 'error' ? <div className="mt-6"><Failed what="MRR" /></div> : none ? <Empty>{off ? 'Billing is switched off. MRR starts with the first payment.' : 'No revenue yet. MRR starts with the first payment.'}</Empty> : (
            <>
              <div className="mt-5 flex items-center gap-3">
                <span className="text-display-sm text-stone-900 tabular-nums">{money(k.mrr)}</span>
                <span className="inline-flex h-6 items-center rounded-full border border-line px-2"><Delta up={k.mrrDeltaPct >= 0} text={`${signed(k.mrrDeltaPct)}%`} className="text-[12px]" /></span>
              </div>
              <p className="mt-1 text-[14px] leading-5 text-stone-500 tabular-nums">vs {money(k.mrrPrev)} in {prevName}</p>
              <div className="mt-6"><MrrBars key={range} months={lastMonths(ALL, range)} /></div>
            </>
          )}
        </div>
        <div className="flex min-w-0 flex-col border-line lg:border-l lg:pl-8">
          <h3 className="text-[14px] leading-5 font-semibold text-stone-900">This month’s movement</h3>
          <p className="text-[13px] leading-[18px] text-stone-500">How {prevName}’s MRR became today’s</p>
          {show === 'loading' ? <Rows n={4} /> : none || show === 'error' ? null : (
            <ul className="mt-5 flex flex-1 flex-col text-[14px] leading-5">
              <li className="flex items-baseline justify-between border-b border-[var(--div)] pb-3"><span className="text-stone-600">Start of month</span><B>{money(mv.start)}</B></li>
              {steps.map(([label, v, note], i) => (
                <li key={label} className="border-b border-[var(--div)] py-3">
                  <div className="flex items-baseline justify-between gap-3"><span className="text-stone-900">{label}</span><span className="font-semibold tabular-nums text-stone-900">{v < 0 ? `−${money(-v)}` : `+${money(v)}`}</span></div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-tint"><span className="bar-grow block h-full rounded-full" style={{ width: `${(Math.abs(v) / most) * 100}%`, background: v < 0 ? 'var(--data-c2)' : 'var(--ink)', '--d': `${300 + i * 80}ms` }} /></span>
                    <span className="w-36 shrink-0 text-right text-[12px] leading-4 text-stone-500">{note}</span>
                  </div>
                </li>
              ))}
              <li className="flex items-baseline justify-between py-3 text-stone-600"><span>Net new MRR</span><span className="font-semibold tabular-nums text-stone-900">{signedMoney(mv.end - mv.start)}</span></li>
              <li className="mt-auto flex items-baseline justify-between border-t border-line pt-3"><span className="font-semibold text-stone-900">This month</span><span className="text-[20px] leading-7 font-bold tabular-nums text-stone-900">{money(mv.end)}</span></li>
            </ul>
          )}
        </div>
      </section>
      <section aria-labelledby="ws-title" className={`${card} enter overflow-hidden`} style={{ '--i': 3 }}>
        <CardHead id="ws-title" title="MRR by workspace" sub={none ? null : `${sellers.filter((s) => s.mrr).length} of ${sellers.length} workspaces earn · open one for its prices and payments`} />
        {show === 'loading' ? <Rows n={6} /> : show === 'error' ? <Failed what="Workspaces" /> : none ? <Empty>No workspace earns yet.</Empty> : (
          <Table head={['Workspace', 'Connection', 'Live subscriptions', 'Share of MRR', 'MRR']} min={860} right={[4]}>
            {sellers.map((s, i) => (
              <tr key={s.id} className={rowBtn} aria-label={`Open ${s.name}`} {...rowKeys(() => openDrawer('seller', s.id))}>
                <td className={td}><span className="flex items-center gap-2.5"><Tile name={s.name} size="h-7 w-7 text-[12px] rounded-md" /><span><span className="block font-medium text-stone-900">{s.name}</span><span className="block text-[12px] leading-4 text-stone-500">{s.host}</span></span></span></td>
                <td className={td}><Pill s={s.connection} /></td>
                <td className={`${td} tabular-nums`}>{s.active ? <><B>{s.active}</B> active{s.overdue ? <> · <B>{s.overdue}</B> overdue</> : null}</> : '—'}</td>
                <td className={`${td} w-[30%]`}>{s.mrr ? <span className="flex items-center gap-3"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-tint"><span className="bar-grow block h-full rounded-full bg-ink" style={{ width: `${s.mrrPct}%`, '--d': `${200 + i * 60}ms` }} /></span><span className="w-10 text-right text-[13px] tabular-nums text-stone-600">{Math.round(s.mrrPct)}%</span></span> : <span className="text-stone-400">—</span>}</td>
                <td className={`${td} text-right tabular-nums`}>{s.mrr ? <B>{money(s.mrr)}</B> : <span className="text-stone-400">—</span>}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  )
}

// ---------------------------------------------------------------- Plans: by plan, with prices and the floor
function Plans({ range, show, off }) {
  const rows = byPlan(SUBS)
  const months = lastMonths(ALL, range)
  const none = show === 'empty' || off
  const sellers = SELLERS.filter((s) => Object.values(PLAN_PRICES[s.id] ?? {}).some((v) => v != null))
  return (
    <>
      <section aria-label="Plans" className="enter grid gap-4 sm:grid-cols-2 xl:grid-cols-4" style={{ '--i': 2 }}>
        {rows.map((r, i) => (
          <article key={r.plan} className={`${card} relative flex min-h-[196px] flex-col overflow-hidden p-5`}>
            <div className="relative flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-[14px] leading-5 font-semibold text-stone-900"><PlanDot plan={r.plan} />{r.plan}</h2>{!none && <span className="text-[12px] leading-4 text-stone-500 tabular-nums">{r.pct}% of accounts</span>}</div>
            {show === 'loading' ? <Skeleton className="relative mt-4 h-12 w-24" /> : show === 'error' ? <Failed what={r.plan} /> : (
              <>
                <p className="relative mt-4 text-headline text-stone-900 tabular-nums">{none ? 0 : r.count}<span className="ml-1.5 text-[15px] font-normal tracking-normal text-stone-500">{(none ? 0 : r.count) === 1 ? 'account' : 'accounts'}</span></p>
                <p className="relative mt-1 text-[13px] leading-[18px] text-stone-500 tabular-nums">{none ? 'No MRR yet' : <><B>{money(r.mrr)}</B> MRR · {r.mrrPct}% of revenue</>}</p>
                {!none && <div className="-mx-5 mt-4 h-14" aria-hidden><Sparkline key={range} values={months.map((m) => m.plans[r.plan] ?? 0)} delay={240 + i * 80} className="h-full w-full" /></div>}
                <p className="relative mt-auto border-t border-[var(--div)] pt-3 text-[12px] leading-4 text-stone-500 tabular-nums">{r.low == null || none ? 'Priced per client' : r.low === r.high ? <>Paid {money(r.low)}</> : <>Paid {money(r.low)}–{money(r.high)}</>}{PLAN_FLOORS[r.plan] ? <> · floor {money(PLAN_FLOORS[r.plan])}</> : null}</p>
              </>
            )}
          </article>
        ))}
      </section>
      {!none && show !== 'loading' && show !== 'error' && (
        <section aria-label="Share of revenue by plan" className={`${card} enter px-5 py-4`} style={{ '--i': 3 }}>
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[14px] leading-5 font-semibold text-stone-900">Share of revenue</h2><span className="text-[13px] text-stone-500 tabular-nums">{rows.map((r) => `${r.plan} ${r.mrrPct}%`).join(' · ')}</span></div>
          <PlanBar rows={rows} field="mrr" className="mt-3 h-2.5" />
        </section>
      )}
      <section aria-labelledby="prices-title" className={`${card} enter overflow-hidden`} style={{ '--i': 4 }}>
        {/* the pricing floor may show here and only here: superadmin view */}
        <CardHead id="prices-title" title="Prices by workspace" sub="Monthly price each workspace charges, with the platform’s floor. Only staff see the floor." />
        {show === 'loading' ? <Rows n={5} /> : show === 'error' ? <Failed what="Prices" /> : (
          <Table head={['Workspace', ...PLAN_ORDER]} min={760} right={[1, 2, 3, 4]}>
            {sellers.map((s) => (
              <tr key={s.id} className={rowBtn} aria-label={`Open ${s.name}`} {...rowKeys(() => openDrawer('seller', s.id))}>
                <td className={td}><span className="flex items-center gap-2.5"><Tile name={s.name} />{s.name}{s.mode !== 'Live' && <StatusPill>{s.mode}</StatusPill>}</span></td>
                {PLAN_ORDER.map((p) => <td key={p} className={`${td} text-right tabular-nums`}>{PLAN_PRICES[s.id][p] == null ? <span className="text-stone-400">{p === 'Enterprise' ? 'Per client' : '—'}</span> : <B>{money(PLAN_PRICES[s.id][p])}</B>}</td>)}
              </tr>
            ))}
            <tr className="bg-[color-mix(in_srgb,var(--tint)_40%,transparent)]"><td className={`${td} font-medium text-stone-900`}>Floor</td>{PLAN_ORDER.map((p) => <td key={p} className={`${td} text-right tabular-nums text-stone-600`}>{money(PLAN_FLOORS[p])}</td>)}</tr>
          </Table>
        )}
      </section>
    </>
  )
}

// ---------------------------------------------------------------- Dunning: overdue, failed payments, retries, failed events
function Dunning({ show, off }) {
  const none = show === 'empty' || off
  const atRisk = sum(OVERDUE, (s) => s.price)
  const retrying = FAILED_PAYMENTS.filter((f) => f.nextRetry)
  const recovered = FAILED_PAYMENTS.filter((f) => f.outcome.startsWith('Paid'))
  const next = retrying.map((f) => f.nextRetry).sort()[0]
  const cells = none ? [{ label: 'MRR at risk', value: '$0', note: 'Nothing overdue' }, { label: 'Failed payments, 30 days', value: '0', note: 'None' }, { label: 'Retries scheduled', value: '0', note: 'None' }]
    : [
      { label: 'MRR at risk', value: money(atRisk), note: <>{OVERDUE.length} overdue accounts · {Math.round((atRisk / kpis(ALL).mrr) * 100)}% of MRR</>, delta: <span className="inline-flex items-center gap-1.5 text-[13px] leading-[18px] font-medium text-stone-600"><span aria-hidden className="h-2 w-2 rounded-full bg-negative" />Overdue</span> },
      { label: 'Failed payments, 30 days', value: FAILED_PAYMENTS.length, note: <>{recovered.length} paid on retry · {money(sum(recovered, (f) => f.amount))} recovered</> },
      { label: 'Retries scheduled', value: retrying.length, note: <>Next retry {next === TODAY ? 'today' : shortDate(next)} · Stripe retries on day 3, 5 and 7</> },
    ]
  const outcomeTone = (o) => (o === 'Retries used up' ? 'overdue' : 'neutral')
  return (
    <>
      <Strip cells={cells} loading={show === 'loading'} error={show === 'error'} />
      <section aria-labelledby="od-title" className={`${card} enter overflow-hidden`} style={{ '--i': 2 }}>
        <CardHead id="od-title" title="Overdue accounts" sub="14 days of grace from the failed payment; the plan ends when it runs out" />
        {show === 'loading' ? <Rows n={3} /> : show === 'error' ? <Failed what="Overdue accounts" /> : none ? <Empty>No account is overdue.</Empty> : (
          <Table head={['Account', 'Workspace', 'Amount', 'Failed', 'Why', 'Retries', 'Next retry', 'Grace']} min={1080} right={[2]}>
            {OVERDUE.map((s) => {
              const f = FAILED_PAYMENTS.find((x) => x.sub === s.id)
              const left = Math.max(0, Math.round((new Date(`${s.date}T12:00:00Z`) - new Date('2026-11-27T12:00:00Z')) / 86400000))
              return (
                <tr key={s.id} className={rowBtn} aria-label={`Open ${s.client}`} {...rowKeys(() => openDrawer('sub', s.id))}>
                  <td className={td}><Account s={s} /></td>
                  <td className={td}><span className="flex items-center gap-2 whitespace-nowrap"><Tile name={s.seller} />{s.seller}</span></td>
                  <td className={`${td} text-right tabular-nums`}><B>{money(s.price)}</B></td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>{shortDate(f?.failedOn)}</td>
                  <td className={`${td} max-w-[240px] text-pretty text-stone-600`}>{f?.reason}</td>
                  <td className={td}><span className="flex items-center gap-2"><span aria-hidden className="flex gap-0.5">{Array.from({ length: f?.of ?? 4 }, (_, i) => <span key={i} className={`h-3 w-1.5 rounded-[2px] ${i < (f?.attempts ?? 0) ? 'bg-ink' : 'bg-tint'}`} />)}</span><span className="tabular-nums text-stone-600">{f?.attempts} of {f?.of}</span></span></td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>{f?.nextRetry ? (f.nextRetry === TODAY ? 'Today' : shortDate(f.nextRetry)) : <span className="text-stone-500">None left</span>}</td>
                  <td className={`${td} whitespace-nowrap`}><StatusPill tone={left <= 3 ? 'overdue' : 'neutral'}><span className="tabular-nums">{left} {left === 1 ? 'day' : 'days'} left</span></StatusPill></td>
                </tr>
              )
            })}
          </Table>
        )}
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <section aria-labelledby="fp-title" className={`${card} enter overflow-hidden`} style={{ '--i': 3 }}>
          <CardHead id="fp-title" title="Failed payments" sub="Last 30 days, newest first" />
          {show === 'loading' ? <Rows n={4} /> : show === 'error' ? <Failed what="Failed payments" /> : none ? <Empty>No payment failed in the last 30 days.</Empty> : (
            <ul className="divide-y divide-[var(--div)]">
              {FAILED_PAYMENTS.map((f) => {
                const s = SUBS.find((x) => x.id === f.sub)
                return (
                  <li key={f.sub + f.failedOn} className={`${rowBtn} flex items-center gap-4 px-5 py-3 text-[14px] leading-5`} aria-label={`Open ${s.client}`} {...rowKeys(() => openDrawer('sub', s.id))}>
                    <span className="w-14 shrink-0 text-[13px] leading-[18px] text-stone-500 tabular-nums">{shortDate(f.failedOn)}</span>
                    <span className="min-w-0 flex-1"><Account s={s} /></span>
                    <span className="hidden min-w-0 flex-1 truncate text-[13px] leading-[18px] text-stone-600 lg:block">{f.reason}</span>
                    <span className="w-16 shrink-0 text-right"><B>{money(f.amount)}</B></span>
                    <span className="w-40 shrink-0 text-right"><StatusPill tone={outcomeTone(f.outcome)}>{f.outcome}</StatusPill></span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <section aria-labelledby="fe-title" className={`${card} enter overflow-hidden`} style={{ '--i': 4 }}>
          <CardHead id="fe-title" title="Events that failed" sub="Stripe events we couldn’t process (from Health)" />
          {show === 'loading' || show === 'error' || show === 'empty' ? <FailedEvents show={show} /> : <FailedEventList />}
        </section>
      </div>
    </>
  )
}
// the failed events as a compact list for the narrow column
function FailedEventList() {
  return (
    <ul className="divide-y divide-[var(--div)]">
      {[['invoice.paid', 'Acme Agency', 'in_1Q…f3', 'Nov 27 14:02', 3, 'timeout'], ['customer.subscription.updated', 'Meridian Growth', 'sub_1P…9a', 'Nov 27 09:40', 5, 'account disconnected']].map(([type, seller, obj, at, n, err]) => (
        <li key={obj} className="px-5 py-3">
          <div className="flex items-baseline justify-between gap-3"><span className="truncate text-[14px] leading-5 font-medium text-stone-900">{type}</span><span className="shrink-0 text-[12px] leading-4 text-stone-500 tabular-nums">{at}</span></div>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-stone-600"><span aria-hidden className="h-2 w-2 rounded-full bg-negative" />{err} · <B>{n}</B> attempts · {seller} · <span className="tabular-nums text-stone-500">{obj}</span></p>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------- the page
export default function BillingAdminPage() {
  const q = useParams()
  const raw = q.get('tab') === 'subscriptions' ? 'lifecycle' : q.get('tab')
  const tab = TABS.includes(raw) ? raw : 'lifecycle'
  const mode = q.get('mode') ?? 'live'
  const off = mode === 'off'
  const show = q.get('show')
  const range = [3, 6].includes(Number(q.get('range'))) ? Number(q.get('range')) : 12
  const text = q.get('q') ?? ''
  const k = kpis(ALL)
  const pick = (t) => setParams({ tab: t === 'lifecycle' ? null : t, show: null, state: null })
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    pick(next)
    requestAnimationFrame(() => document.getElementById(`adm-tab-${next}`)?.focus())
  }
  const badge = { dunning: OVERDUE.length, sellers: SELLERS.length, health: JOBS.filter((j) => j.state === 'Late' || j.state === 'Failed').length, block: WOULD_BLOCK.length }
  const tabBtn = (t, label, quiet) => (
    <button key={t} type="button" role="tab" id={`adm-tab-${t}`} aria-controls="adm-panel" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => pick(t)}
      className={`-mb-px inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 ${quiet ? 'text-[13px]' : 'text-[14px]'} leading-5 font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus ${tab === t ? 'border-ink text-stone-900' : 'border-transparent text-stone-500 hover:text-stone-900'}`}>
      {label}{badge[t] != null && <span className={`rounded-md px-1.5 text-[12px] leading-[18px] tabular-nums ${tab === t ? 'bg-ink text-on-ink' : 'bg-tint text-stone-600'}`}>{badge[t]}</span>}
    </button>
  )
  const crumb = [...MAIN, ...MORE].find(([t]) => t === tab)[1]
  return (
    <ConsoleShell mode={mode}>
      <div className="enter flex flex-wrap items-center justify-between gap-3" style={{ '--i': 0 }}>
        <nav aria-label="Breadcrumb" className="inline-flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] leading-[18px]">
          <span className="text-stone-500">Console</span><span aria-hidden className="text-stone-400">/</span><span className="text-stone-500">Billing</span><span aria-hidden className="text-stone-400">/</span><span aria-current="page" className="font-medium text-stone-900">{crumb}</span>
        </nav>
        <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-line bg-surface px-3 focus-within:border-[var(--color-line-strong)] sm:w-80">
          <Search size={15} className="shrink-0 text-stone-500" aria-hidden />
          <input type="search" value={text} onChange={(e) => setParams({ q: e.target.value || null, tab: null })} placeholder="Search accounts" aria-label="Search accounts" className="min-w-0 flex-1 bg-transparent text-[14px] text-stone-900 outline-none placeholder:text-stone-500" />
        </label>
      </div>
      <div className="enter -mt-1" style={{ '--i': 0 }}>
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-headline text-stone-900">
          Billing<span className="tracking-normal"><StatusPill>{off ? 'Off' : mode === 'test' ? 'Test mode' : 'Live'}</StatusPill></span>
        </h1>
        <div className="mt-1.5 text-[15px] leading-[22px] text-stone-500 tabular-nums">
          {show === 'loading' ? <Skeleton className="mt-1 h-4 w-72" /> : off || show === 'empty' ? 'No paying accounts yet · read-only' : <><B className="!font-semibold">{k.paying}</B> paying · <B className="!font-semibold">{money(k.mrr)}</B> MRR · <B className="!font-semibold">{k.churnPct.toFixed(1)}%</B> monthly churn</>}
        </div>
      </div>
      {off && <ShellBanner><p className="text-stone-700">Billing is switched off. Nothing is charged and no checks run.</p></ShellBanner>}
      {mode === 'test' && <ShellBanner><p className="text-stone-700">Test mode. No real payments: the numbers below come from test charges.</p></ShellBanner>}
      <div role="tablist" aria-label="Billing" onKeyDown={onKey} className="enter flex items-end justify-between gap-6 overflow-x-auto border-b border-line no-scrollbar" style={{ '--i': 0 }}>
        <div className="flex gap-6">{MAIN.map(([t, l]) => tabBtn(t, l))}</div>
        <div className="flex items-center gap-5"><span aria-hidden className="mb-3 h-4 w-px bg-line" />{MORE.map(([t, l]) => tabBtn(t, l, true))}</div>
      </div>
      <div id="adm-panel" role="tabpanel" aria-labelledby={`adm-tab-${tab}`} key={tab} className="flex flex-col gap-4">
        {['lifecycle', 'plans'].includes(tab) && <Strip key={range} cells={mainStrip(lastMonths(ALL, range), show === 'loading', off || show === 'empty')} loading={show === 'loading'} error={show === 'error'} />}
        {tab === 'revenue' && <Strip key={range} cells={revenueStrip(lastMonths(ALL, range), off || show === 'empty')} loading={show === 'loading'} error={show === 'error'} />}
        {tab === 'lifecycle' && <><PlansHero range={range} show={show} off={off} /><SubsTable show={show} off={off} /></>}
        {tab === 'revenue' && <Revenue range={range} show={show} off={off} />}
        {tab === 'plans' && <Plans range={range} show={show} off={off} />}
        {tab === 'dunning' && <Dunning show={show} off={off} />}
        {tab === 'sellers' && <Strip cells={sellerStrip(show === 'empty')} loading={show === 'loading'} error={show === 'error'} />}
        {tab === 'block' && <Strip cells={blockStrip(show === 'empty')} loading={show === 'loading'} error={show === 'error'} />}
        {tab === 'sellers' && <section aria-label="Sellers" className={`${card} enter overflow-hidden`} style={{ '--i': 1 }}><CardHead title="Sellers" sub="Every workspace that can take payments, problems first" /><Sellers show={show} /></section>}
        {tab === 'health' && <div className="enter" style={{ '--i': 1 }}><Health show={show} /></div>}
        {tab === 'block' && <section aria-label="Would block" className={`${card} enter overflow-hidden`} style={{ '--i': 1 }}><CardHead title="Would block" sub="What the access checks would stop if they were switched on" /><WouldBlock show={show} /></section>}
      </div>
      <SellerDrawer /><SubDrawer />
    </ConsoleShell>
  )
}
