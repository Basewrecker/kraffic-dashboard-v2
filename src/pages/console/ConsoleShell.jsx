import { Activity, Building2, CircleSlash, Repeat, Store, TriangleAlert } from 'lucide-react'
import { linkClick, usePath } from '../../router'
import { setParams, useParams } from '../../components/audit/parts'
import { Wordmark } from '../../components/ui/Logo'
import ThemeToggle from '../../components/dashboard/ThemeToggle'
import { JOBS, SELLERS, SUBS, WOULD_BLOCK } from '../../billing/consoleData.js'

// A stand-in for the superadmin console's frame, so billing's two console pages (screens 7 and 8) have a home in the
// mock. Laid out as Walbox's sidebar (owner, 2026-11-28): the wordmark, grouped items with icons and counts, and a
// platform card at the foot. The real console is an older style; these pages follow the locked design system (open
// conflict 1). Nothing inside a page depends on this frame, so the Payments page can move to a settings page the
// agency runs itself, unchanged.
// Billing's secondary views (Sellers, Health, Would block) and Dunning are listed here too, as Walbox lists Dunning.
const BILLING = '/console/billing'
const GROUPS = [
  { label: 'Console', items: [{ label: 'White label', href: '/console/white-label/acme/payments', icon: Building2 }, { label: 'Billing', href: BILLING, icon: Repeat, tabs: ['lifecycle', 'revenue', 'plans', 'subscriptions'] }] },
  { label: 'Billing reports', items: [
    { label: 'Dunning', tab: 'dunning', icon: TriangleAlert, count: SUBS.filter((s) => s.state === 'Overdue').length },
    { label: 'Sellers', tab: 'sellers', icon: Store, count: SELLERS.length },
    { label: 'Health', tab: 'health', icon: Activity, count: JOBS.filter((j) => j.state === 'Late' || j.state === 'Failed').length },
    { label: 'Would block', tab: 'block', icon: CircleSlash, count: WOULD_BLOCK.length },
  ] },
]
const item = 'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[14px] leading-5 font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus'

// the foot card: billing's mode and how many workspaces are connected (Walbox's plan card, for us)
function PlatformCard({ mode }) {
  const connected = SELLERS.filter((s) => s.connection === 'Connected').length
  const shown = SELLERS.slice(0, 4)
  return (
    <div className="rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-card)]">
      <div className="flex items-center">
        {shown.map((s, i) => <span key={s.id} aria-hidden className={`grid h-7 w-7 place-items-center rounded-full border-2 border-[var(--color-surface)] bg-tint text-[11px] font-semibold text-stone-700 ${i ? '-ml-2' : ''}`}>{s.name[0]}</span>)}
        <span aria-hidden className="-ml-2 grid h-7 w-7 place-items-center rounded-full border-2 border-[var(--color-surface)] bg-tint text-[11px] font-semibold text-stone-600 tabular-nums">+{SELLERS.length - shown.length}</span>
      </div>
      <p className="mt-2.5 text-[14px] leading-5 font-semibold text-stone-900">{mode === 'off' ? 'Billing is off' : mode === 'test' ? 'Billing in test mode' : 'Billing is live'}</p>
      <p className="text-[12px] leading-4 text-stone-500 tabular-nums">{connected} of {SELLERS.length} workspaces connected to Stripe</p>
      <span aria-hidden className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-tint"><span className="bar-grow block h-full rounded-full bg-ink" style={{ width: `${(connected / SELLERS.length) * 100}%`, '--d': '400ms' }} /></span>
      <p className="mt-2 text-[12px] leading-4 text-stone-500">Last webhook 3 min ago</p>
    </div>
  )
}

export default function ConsoleShell({ crumbs, mode, children }) {
  const path = usePath()
  const q = useParams()
  const onBilling = path.startsWith(BILLING)
  const tab = q.get('tab') ?? 'lifecycle'
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-sidebar-line bg-sidebar lg:flex">
        <div className="px-3 pt-4"><span className="flex h-10 items-center px-2.5"><Wordmark /></span></div>
        <nav aria-label="Console" className="mt-4 flex flex-col gap-5 px-3">
          {GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-2.5 pb-1.5 text-[12px] leading-4 font-medium text-stone-500">{g.label}</p>
              <div className="flex flex-col gap-px">
                {g.items.map((it) => {
                  const href = it.href ?? `${BILLING}?tab=${it.tab}`
                  const on = it.tab ? onBilling && tab === it.tab : it.tabs ? onBilling && it.tabs.includes(tab) : path.startsWith(href.split('/').slice(0, 3).join('/'))
                  // inside the billing view a tab link only changes the address's tab (as the tab row does)
                  const click = it.tab && onBilling ? (e) => { e.preventDefault(); setParams({ tab: it.tab, show: null, state: null }, { push: true }) } : linkClick(href)
                  const Icon = it.icon
                  return (
                    <a key={it.label} href={href} onClick={click} aria-current={on ? 'page' : undefined} className={`${item} ${on ? 'bg-[var(--tint)] text-stone-900' : 'text-stone-600 hover:bg-nav-hover hover:text-stone-900'}`}>
                      <Icon size={16} strokeWidth={1.75} aria-hidden className={on ? 'text-stone-900' : 'text-stone-500'} />
                      <span className="flex-1">{it.label}</span>
                      {it.count != null && <span className="rounded-md bg-tint px-1.5 text-[12px] leading-[18px] text-stone-600 tabular-nums">{it.count}</span>}
                    </a>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3 px-3 pb-3">{onBilling && <PlatformCard mode={mode} />}<ThemeToggle /></div>
      </aside>
      <div className="min-w-0 flex-1">
        <main className="page-gutters mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pb-10 pt-4 md:px-8 lg:pt-6">
          {crumbs && <p className="text-[13px] leading-[18px] text-stone-500">{crumbs}</p>}
          {children}
        </main>
      </div>
    </div>
  )
}
