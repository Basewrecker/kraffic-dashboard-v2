import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BarChart3, Bell, CalendarClock, Check, ChevronsUpDown, FileText, Sparkles, CreditCard, House, LogOut, Search, Gauge, UserRound, Users, MessageSquareText, TrendingUp, Settings2, Cpu, Puzzle, ScanSearch, Code2, Compass, PenLine, Trophy, Globe } from 'lucide-react'
import { account } from '../../data/mock'
import ThemeToggle from './ThemeToggle'
import { linkClick } from '../../router'
import { Wordmark } from '../ui/Logo'
import SiteLogo from '../ui/SiteLogo'
import BetaTag from '../ui/BetaTag'
import { agency, brand, recentBrands, role, switchBrand, visibleDirectory } from '../../store/workspace'
import GettingStarted from '../../walkthrough/GettingStarted'
import { UnreadPill, useNotificationsEntry } from '../../notifications/Notifications'
import { PlatformIcon } from './icons'
import RollNumber from '../../plan/RollNumber'
import { useMoment } from '../../billing/moment.js'
import { PLANS_HREF, activePlan, isSuperadmin, promptUsage, ringTone } from '../../plan/plan.js'
import { PLANS } from '../../plan/catalog.js'
import { billingState } from '../../billing/state.js'
import { money, shortDate } from '../../billing/format.js'

// grouped nav (same items and order as production); items without an href have no page yet.
// Old routes redirect (see router.js REDIRECTS).
export const groups = [
  { label: 'Insights', items: [
    { label: 'Visibility Overview', icon: BarChart3, href: '/overview' },
    { label: 'Prompt Hub', icon: MessageSquareText, href: '/tracker' },
    { label: 'Sentiment', icon: Gauge, href: '/sentiment', beta: true },
    { label: 'Trends', icon: TrendingUp, href: '/trends', beta: true }, // owner, 2026-11-20: Beta (was Soon)
  ] },
  { label: 'Reports', items: [
    { label: 'New report', icon: Sparkles, href: '/reports', isNew: true }, // as the app: an ink "New" tag
    { label: 'All reports', icon: FileText, href: '/reports/all' },
    { label: 'Scheduled', icon: CalendarClock, href: '/reports/scheduled' },
    { label: 'Benchmark', icon: Trophy, href: '/benchmarking', beta: true }, // as the app's sidebar (2026-11-27): "Benchmark", Beta. The page's design differs on purpose
  ] },
  { label: 'Opportunities', items: [
    { label: 'Content', icon: PenLine, href: '/opportunities/content', beta: true }, // the app's icon (synced 2026-11-15)
  ] },
  { label: 'Optimize', items: [
    // the app's order (synced 2026-11-15): Structured Data, Fact Check, Site Audit, Toolkit
    { label: 'Structured Data', icon: Code2, href: '/structured-data' },
    { label: 'Fact Check', icon: Globe, href: '/website-facts', beta: true }, // the app's "Website facts", renamed (owner, 2026-11-11); Beta pill
    { label: 'Site Audit', icon: ScanSearch, href: '/audit' },
    { label: 'Toolkit', icon: Puzzle, href: '/more-tools' },
  ] },
  { label: 'Settings', items: [
    { label: 'Brand Setup', icon: Settings2, href: '/brands' },
    { label: 'Tracking', icon: Cpu, href: '/tracking' },
    { label: 'Team', icon: Users, href: '/team' },
  ] },
]

// the superadmin home lives outside this app: a full page load, not an in-app route
export const HOME = '/superadmin'

// Workspace switcher (sidebar footer). Agency users: search, Agency home, Recent, then every client with its brands, and
// Team / Billing / Settings / Profile at the bottom. Client users: only their own brands. Opens upward (320 × ≤440).
// ↑/↓ move (from the search box too), Enter switches, Esc or a click outside closes. Switching keeps the page (150ms fade).
export function WorkspaceList({ onDone, autoFocus = true }) {
  const [q, setQ] = useState('')
  const list = useRef(null)
  const agencyUser = role() === 'agency'
  const match = (s) => s.toLowerCase().includes(q.trim().toLowerCase())
  const dir = visibleDirectory()
    .map((c) => ({ ...c, brands: c.brands.filter((b) => !q || match(b.name) || match(c.client)) }))
    .filter((c) => c.brands.length)
  const recent = q ? [] : recentBrands()
  const pick = (b) => { onDone?.(); switchBrand(b.id) }
  const onKey = (e) => {
    const items = [...list.current.querySelectorAll('[role=menuitem]:not([aria-disabled=true])')]
    const i = items.indexOf(document.activeElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus() }
    else if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); items[0]?.click() }
  }
  const item = 'flex h-9 w-full items-center gap-3 rounded-md px-3 text-left text-[14px] leading-5 outline-none transition-colors duration-150 hover:bg-[var(--tint)] focus-visible:bg-[var(--tint)]'
  const label = 'px-3 pb-1 pt-2 text-[13px] leading-[18px] text-stone-500'
  const BrandRow = ({ b }) => {
    const current = b.id === brand.id
    return (
      <button type="button" role="menuitem" onClick={() => (current ? onDone?.() : pick(b))} aria-current={current || undefined}
        className={`${item} ${current ? 'font-medium text-stone-900' : 'text-stone-900'}`}>
        <SiteLogo domain={b.domain} name={b.name} className="h-5 w-5 rounded-md" initialClass="text-[10px]" />
        <span className="min-w-0 flex-1 truncate">{b.name}</span>
        {current && <Check size={14} className="shrink-0 text-ink" aria-label="Current brand" />}
      </button>
    )
  }
  const foot = [
    ['Team', Users, '/team'],
    // as the app (#235): Plans is reached from here and from the sidebar's plan row; there is no Plans item in the
    // page list. Then Sign out.
    ['Plans', CreditCard, PLANS_HREF],
    ['Settings', Settings2, '/brands'],
    ['Profile', UserRound, null],
    ['Sign out', LogOut, null, () => {}],
  ]
  return (
    <div ref={list} onKeyDown={onKey} className="flex max-h-[440px] min-h-0 flex-col">
      <div className="shrink-0 p-1">
        <label className="relative block">
          <span className="sr-only">Search clients and brands</span>
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" aria-hidden />
          <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={agencyUser ? 'Search clients and brands' : 'Search brands'}
            className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-[14px] text-stone-900 outline-none placeholder:text-stone-500 focus:border-stone-400" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1 pt-0">
        {agencyUser && !q && (
          <a role="menuitem" href={HOME} className={`${item} font-medium text-stone-900`}>
            <SiteLogo domain={agency.domain} name={agency.name} className="h-5 w-5 rounded-md" initialClass="text-[10px]" />
            <span className="min-w-0 flex-1 truncate">{agency.name}</span>
            <span className="shrink-0 text-[12px] text-stone-500">Agency home</span>
          </a>
        )}
        {recent.length > 0 && (
          <>
            <div className={label}>Recent</div>
            {recent.map((b) => <BrandRow key={`r-${b.id}`} b={b} />)}
          </>
        )}
        {agencyUser ? (
          <>
            {!q && <div className="my-1 border-t border-line" role="separator" />}
            {!q && <div className="px-3 pb-0.5 pt-1 text-[12px] leading-4 font-medium text-stone-500">All clients</div>}
            {dir.map((c) => (
              <div key={c.id} role="group" aria-label={c.client}>
                <div className={label}>{c.client}</div>
                {c.brands.map((b) => <BrandRow key={b.id} b={b} />)}
              </div>
            ))}
          </>
        ) : (
          <>
            <div className={label}>Brands</div>
            {dir.flatMap((c) => c.brands).map((b) => <BrandRow key={b.id} b={b} />)}
          </>
        )}
        {dir.length === 0 && <p className="px-3 py-4 text-[13px] leading-[18px] text-stone-500">No client or brand matches “{q}”</p>}
        {/* a superadmin signed in as the client (Login as client): the way back to the superadmin home */}
        {role() === 'superadmin' && !q && (
          <>
            <div className="my-1 border-t border-line" role="separator" />
            <a role="menuitem" href={HOME} className={`${item} text-stone-900`}>
              <span className="grid w-5 shrink-0 place-items-center" aria-hidden><House size={16} /></span>Home
            </a>
          </>
        )}
      </div>
      <div className="shrink-0 border-t border-line p-1">
        {foot.map(([l, Icon, href, action]) => (action
          ? <button key={l} type="button" role="menuitem" onClick={() => { onDone?.(); action() }} className={`${item} text-stone-900`}><span className="grid w-5 shrink-0 place-items-center" aria-hidden><Icon size={16} className="text-stone-600" /></span>{l}</button>
          : href
          ? <a key={l} role="menuitem" href={href} onClick={(e) => { onDone?.(); linkClick(href)(e) }} className={`${item} text-stone-900`}><span className="grid w-5 shrink-0 place-items-center" aria-hidden><Icon size={16} className="text-stone-600" /></span>{l}</a>
          : <span key={l} role="menuitem" aria-disabled="true" title="Not designed in the mock yet" className={`${item} cursor-default text-stone-500 hover:bg-transparent`}><span className="grid w-5 shrink-0 place-items-center" aria-hidden><Icon size={16} /></span>{l}</span>))}
      </div>
    </div>
  )
}

export function WorkspaceSwitcher() {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false) // kept mounted for the closing fade
  const [shown, setShown] = useState(false)
  const [pos, setPos] = useState(null) // { left, bottom } of the menu, from the card
  const wrap = useRef(null)
  const trigger = useRef(null)
  const menu = useRef(null)
  // The menu is wider than the sidebar, so it renders at the top level (a portal on body, like the other overlays):
  // inside the sticky <aside> its overhang sat under the page content. It's fixed above the card, left edges aligned.
  const place = () => {
    const r = trigger.current?.getBoundingClientRect()
    if (r) setPos({ left: r.left, bottom: window.innerHeight - r.top + 4 })
  }
  useEffect(() => {
    if (open) {
      place()
      setMounted(true)
      const r = requestAnimationFrame(() => setShown(true))
      const out = (e) => { if (!wrap.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false) }
      document.addEventListener('mousedown', out)
      window.addEventListener('resize', place)
      return () => { cancelAnimationFrame(r); document.removeEventListener('mousedown', out); window.removeEventListener('resize', place) }
    }
    setShown(false)
    const t = setTimeout(() => setMounted(false), 150)
    return () => clearTimeout(t)
  }, [open])
  const close = () => { setOpen(false); trigger.current?.focus() }
  const onKey = (e) => {
    if (open && e.key === 'Escape') { e.preventDefault(); close() }
    else if (open && e.key === 'Tab' && !e.shiftKey && e.target === menu.current?.querySelector('[role=menuitem]:last-of-type')) setOpen(false)
  }
  return (
    <div ref={wrap} className="relative" onKeyDown={onKey}>
      {mounted && pos && createPortal(
        <div ref={menu} role="menu" aria-label="Workspace" style={{ left: pos.left, bottom: pos.bottom }}
          className={`fixed z-[80] flex w-[min(320px,calc(100vw-32px))] flex-col overflow-hidden rounded-lg border border-line bg-raised shadow-md transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none ${shown ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'}`}>
          <WorkspaceList onDone={() => setOpen(false)} />
        </div>,
        document.body,
      )}
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !open) { e.preventDefault(); setOpen(true) } }}
        className="flex h-12 w-full items-center gap-3 rounded-lg border border-line bg-surface px-3 text-left outline-none transition-colors duration-150 hover:bg-[var(--tint)] focus-visible:ring-2 focus-visible:ring-focus">
        <SiteLogo domain={account.domain} name={account.name} className="h-7 w-7 rounded-md" initialClass="text-[12px]" />
        <span className="min-w-0 flex-1">
          {/* as the live site: the brand's domain, then its short name */}
          <span className="block truncate text-[14px] leading-5 font-medium text-stone-900">{account.domain}</span>
          <span className="block truncate text-[12px] leading-4 text-stone-500">{account.shortName}</span>
        </span>
        <ChevronsUpDown size={14} className="ml-auto shrink-0 text-stone-500" aria-hidden />
      </button>
    </div>
  )
}

// a small filled caret (▾) before each nav section label
function Caret({ className = '' }) {
  return <svg viewBox="0 0 10 10" aria-hidden className={`size-2.5 shrink-0 fill-current ${className}`}><path d="M2 3.5h6L5 7.2z" /></svg>
}

// Nav density (owner, 2026-11-04, after peec.ai): rows 30px (44px below lg, the phone drawer's touch rows), 8px side
// padding, 6px radius, 1px apart; 14/500 ink text; 16px icons at a 1.5 stroke, muted (ink when selected), 10px to the
// text. Selected = the soft --tint background (no left bar). Section labels 12/500 muted with a caret that collapses the
// section (200ms height), 16px above a section and 4px below its label.
// Collapsed sections are remembered per account in this browser. A collapsed section keeps the current page's row.
const COLLAPSED_KEY = `kraffic:nav:collapsed:${account.domain}`
const readCollapsed = () => { try { return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]')) } catch { return new Set() } }

// one row's (or one section's) collapsible box: animates its height between 0 and auto (grid rows 0fr ↔ 1fr)
function Fold({ open, children }) {
  return (
    <div className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      inert={open ? undefined : ''} aria-hidden={open ? undefined : true}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

// one nav row and its icon (the sidebar's items and the Notifications row share them)
const navRow = (active) => `flex h-11 w-full items-center gap-2.5 rounded-md px-2 text-left text-[14px] leading-5 font-medium text-ink outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus lg:h-[30px] ${
  active ? 'bg-[var(--tint)]' : 'hover:bg-nav-hover'
}`
const navIcon = (active) => `shrink-0 ${active ? 'text-ink' : 'text-stone-500'}`

// Notifications (owner, 2026-11-20): the footer's first row. It opens the notification card to the sidebar's right
// (Notifications.jsx) and keeps its hover fill while that's open; the unread count sits on the right where the Beta
// tags do. compact (an icon-only rail): the bell with a small red dot on its corner; the card opens the same way.
export function NotificationsRow({ compact = false }) {
  const { unread, shown, open, toggle } = useNotificationsEntry()
  const label = unread ? `Notifications, ${unread} unread` : 'Notifications'
  const cls = `${navRow(false)} ${open ? 'bg-nav-hover' : ''}`
  if (compact) {
    return (
      <button type="button" onClick={toggle} aria-label={label} aria-expanded={open} aria-haspopup="dialog" title="Notifications" data-nav-notifications className={`${cls} justify-center`}>
        <span className="relative">
          <Bell size={16} strokeWidth={1.5} aria-hidden className={navIcon(open)} />
          {unread > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--nc-badge)] ring-2 ring-[var(--color-sidebar)]" />}
        </span>
      </button>
    )
  }
  return (
    <button type="button" onClick={toggle} aria-label={label} aria-expanded={open} aria-haspopup="dialog" data-nav-notifications className={cls}>
      <Bell size={16} strokeWidth={1.5} aria-hidden className={navIcon(open)} />
      <span className="min-w-0 truncate">Notifications</span>
      {shown > 0 && <UnreadPill n={shown} className="ml-auto" />}
    </button>
  )
}

// The plan card (Walbox round, owner 2026-11-28; replaces the 40px plan meter row): the engines the plan tracks as a
// logo stack, the plan's name, "152 of 200 prompts · $3,500/mo", a usage bar and what happens next ("Renews Dec 27").
// It opens Plans → Billing (Plans when there's no subscription). The bar is ink, amber from 80% used, red from 95%;
// the numbers stay grey. A client never sees a count above the limit; a superadmin sees how far over. Demo: the demo
// plan with "Demo ends …"; no plan: "No plan yet" and "See plans", no bar. Billing not live: no price, no date.
// After an upgrade the card holds the old plan and numbers while the full-screen moment is up, then the bar refills
// and the numbers roll to the new limit (as the old row did).
const TONE_BAR = { ok: 'bg-ink', warn: 'bg-[var(--ring-warn)]', full: 'bg-[var(--ring-full)]' }
function EngineStack({ engines }) {
  const shown = engines.slice(0, 4)
  const more = engines.length - shown.length
  const tile = 'grid size-6 shrink-0 place-items-center rounded-full border border-line bg-surface ring-2 ring-[var(--color-surface-raised)] [&:not(:first-child)]:-ml-1.5'
  return (
    <span className="flex items-center" role="img" aria-label={engines.map((e) => e.label).join(', ')}>
      {shown.map((e) => <span key={e.label} className={tile}>{e.engine ? <PlatformIcon id={e.engine} size={14} /> : <SiteLogo domain={e.domain} name={e.label} className="size-3.5 rounded-[3px]" initialClass="text-[8px]" />}</span>)}
      {more > 0 && <span className={`${tile} text-[10px] leading-none font-semibold text-stone-600 tabular-nums`}>+{more}</span>}
    </span>
  )
}
export function PlanCard({ onNavigate }) {
  const b = billingState()
  const plan = PLANS.find((p) => p.id === activePlan().id) ?? PLANS[1]
  const live = { ...promptUsage(), planId: plan.id }
  const { moment, flying } = useMoment()
  const [u, setU] = useState(() => { try { return { ...live, ...JSON.parse(sessionStorage.getItem('auden:plan-meter:last') ?? '{}') } } catch { return live } })
  // after a plan change (the checkout's Done moment) the bar starts where it was and moves to the new limit, once
  const [filled, setFilled] = useState(() => Boolean(u.planId && u.planId !== live.planId))
  useEffect(() => {
    if (moment || flying) return undefined // wait for the Done moment's card to land on Plans
    const t = setTimeout(() => { setU(live); setFilled(true) }, 250) // a beat after the page draws, so the fill and the roll are seen
    try { sessionStorage.setItem('auden:plan-meter:last', JSON.stringify({ used: live.used, limit: live.limit, real: live.real, pct: live.pct, over: live.over, planId: live.planId })) } catch { /* private window */ }
    return () => clearTimeout(t)
  }, [moment, flying, live.used, live.limit, live.real, live.planId]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = PLANS.find((p) => p.id === u.planId) ?? plan
  const none = new URLSearchParams(window.location.search).get('plan') === 'none' || (b.live && ['none', 'ended', 'demo-ended'].includes(b.status))
  const over = u.over > 0 && isSuperadmin()
  const href = b.hasSub ? `${PLANS_HREF}?tab=billing` : PLANS_HREF
  const tone = ringTone(u.pct)
  const go = (e) => { onNavigate?.(); linkClick(href)(e) }
  const box = 'group/plan block w-full rounded-xl border border-line bg-[var(--color-surface-raised)] p-3 text-left outline-none transition-[border-color] duration-150 hover:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus'
  if (none) {
    return (
      <a href={href} onClick={go} data-plan-meter aria-label="No plan yet. See plans" className={box}>
        <span className="opacity-70"><EngineStack engines={PLANS[0].engines} /></span>
        <span className="mt-2.5 block text-[14px] leading-5 font-semibold text-stone-900">{b.status === 'ended' ? `${b.plan.name} ended` : 'No plan yet'}</span>
        <span className="block text-[12px] leading-4 text-stone-500">{b.status === 'ended' ? 'Subscribe again to keep tracking' : 'Pick a plan to start tracking'}</span>
        <span className="mt-2 block text-[12px] leading-4 font-medium text-stone-900 group-hover/plan:underline">See plans</span>
      </a>
    )
  }
  const priced = b.pricesShown && b.hasSub && b.price != null
  const demo = b.live && b.status === 'demo'
  const next = !b.live ? null
    : demo ? <>Demo ends <span className="text-stone-700">{shortDate(b.demoEnds)}</span></>
      : b.status === 'pastdue' ? <span className="flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-negative" />Payment overdue</span>
        : b.status === 'cancelling' ? <>Ends <span className="text-stone-700">{shortDate(b.paidThrough)}</span></>
          : b.scheduled ? <>{b.scheduled.plan.name} from <span className="text-stone-700">{shortDate(b.scheduled.starts)}</span></>
            : b.status === 'pending' ? 'Payment processing'
              : b.renews ? <>Renews <span className="text-stone-700">{shortDate(b.renews)}</span></> : null
  return (
    <a href={href} onClick={go} data-plan-meter className={box}
      aria-label={`${shown.name}${demo ? ' demo' : ''}: ${u.used} of ${u.limit} prompts used. Open ${b.hasSub ? 'Billing' : 'Plans'}`}>
      <span className="flex items-center justify-between gap-2">
        <EngineStack engines={shown.engines} />
        {demo && <span className="inline-flex h-5 items-center rounded-full bg-tint px-2 text-[11px] leading-none font-medium text-stone-600">Demo</span>}
      </span>
      {/* the price sits on the name's line: "152 of 200 prompts · $3,500/mo" doesn't fit the 232px sidebar on one line */}
      <span className="mt-2.5 flex items-baseline justify-between gap-2">
        {/* as the app (owner, 2026-11-30, app 29d9f974): the row reads "Usage" (the plan's name stays in its accessible name) */}
        <span className="min-w-0 truncate text-[14px] leading-5 font-semibold text-stone-900" data-plan-row-label>Usage</span>
        {priced && <span className="shrink-0 text-[12px] leading-4 text-stone-500 tabular-nums"><span className="font-semibold text-stone-700">{money(b.price)}</span>/mo</span>}
      </span>
      <span className="block truncate text-[12px] leading-4 text-stone-500 tabular-nums">
        <span className="font-semibold text-stone-700"><RollNumber value={over ? u.real : u.used} /></span> of <RollNumber value={u.limit} /> prompts{over && <> · {u.over} over</>}
      </span>
      <span aria-hidden className="mt-2.5 block h-1 overflow-hidden rounded-full bg-[var(--bill-track)]">
        <span className={`block h-full origin-left rounded-full transition-[transform,background-color] duration-[600ms] ease-[var(--motion-ease-out)] motion-reduce:transition-none ${TONE_BAR[tone]}`} style={{ transform: `scaleX(${filled ? Math.max(0.02, Math.min(1, u.pct)) : 0})` }} />
      </span>
      {next && <span className="mt-2 block text-[12px] leading-4 text-stone-500 tabular-nums">{next}</span>}
    </a>
  )
}

// the grouped nav links (sidebar on desktop, the drawer on phones); onNavigate runs before an in-app link navigates.
// nav: another set of groups (First-time setup's setup mode)
export function NavLinks({ path, onNavigate, nav = groups }) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggle = (label) => setCollapsed((prev) => {
    const next = new Set(prev)
    if (next.has(label)) next.delete(label); else next.add(label)
    try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next])) } catch { /* private mode: this visit only */ }
    return next
  })
  return (
    <nav className="flex flex-col" aria-label="Main">
      {nav.map((g, gi) => {
        const open = !collapsed.has(g.label)
        const id = `nav-${g.label.replace(/\W+/g, '-')}`
        return (
      <div key={g.label} role="group" aria-labelledby={`${id}-label`} className={`flex flex-col ${gi ? 'pt-4' : ''}`}>
      {/* data-tour: what a walkthrough pointer lights, from the heading's top to the last item's bottom */}
      <div data-tour={`nav-${g.label.toLowerCase().replace(/\W+/g, '-')}`} className="flex flex-col">
      <button type="button" id={`${id}-label`} aria-expanded={open} aria-controls={id} onClick={() => toggle(g.label)}
        className="group/sec relative mb-1 flex h-4 items-center gap-1 self-start rounded-sm px-2 text-[12px] leading-4 font-medium text-stone-500 outline-none transition-colors duration-150 before:absolute before:-inset-y-1 before:inset-x-0 hover:text-stone-700 focus-visible:ring-2 focus-visible:ring-focus">
        <Caret className={`-ml-0.5 transition-transform duration-200 motion-reduce:transition-none ${open ? '' : '-rotate-90'}`} />
        {g.label}
      </button>
      <div id={id}>
      {g.items.map(({ label, icon: Icon, href, beta, soon, isNew }, i) => {
        const active = href === path
        return (
        <Fold key={label} open={open || active}>
        <a
          href={href ?? '#'}
          onClick={href ? (e) => { onNavigate?.(); linkClick(href)(e) } : (e) => e.preventDefault()}
          aria-current={active ? 'page' : undefined}
          className={`${navRow(active)} ${i ? 'mt-px' : ''}`}
        >
          <Icon size={16} strokeWidth={1.5} aria-hidden className={navIcon(active)} />
          <span className="min-w-0 truncate">{label}</span>
          {beta && <BetaTag className="ml-auto" />}
          {isNew && <span className="ml-auto inline-flex h-[18px] shrink-0 items-center rounded-full bg-ink px-1.5 text-[11px] leading-none font-semibold text-on-ink">New</span>}
          {soon && <BetaTag variant="soon" className="ml-auto" />}
        </a>
        </Fold>
        )
      })}
      </div>
      </div>
      </div>
        )
      })}
    </nav>
  )
}

export default function Sidebar({ path = '/overview', nav }) {
  return (
    // below lg the sidebar is replaced by the top bar + drawer (MobileNav)
    // 232px wide (owner, 2026-11-04). Logo and footer stay pinned; when the nav doesn't fit (1366×768 with every section
    // open) only the nav list scrolls, with a thin scrollbar shown on hover (.nav-scroll in index.css)
    <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-sidebar-line bg-sidebar lg:flex">
      {/* top: the logo (a link home). px-3 everywhere: logo, nav icons and the footer blocks share one x */}
      <div className="shrink-0 px-3 pt-4">
        <a href={HOME} title="Home" aria-label="Auden AI — Home" className="flex h-10 items-center rounded-lg px-3 outline-none transition-colors duration-150 hover:bg-[var(--tint)] focus-visible:ring-2 focus-visible:ring-focus"><Wordmark /></a>
      </div>
      <div className="nav-scroll mt-6 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pb-2"><NavLinks path={path} nav={nav} /></div>
      {/* footer (as the app, #216; the plan card from the Walbox round): the plan card, Getting started (a row, while it is on), the theme switch,
          then the workspace (its menu holds Plans and Sign out). Notifications moved to the page header's bell */}
      <div className="flex shrink-0 flex-col gap-1 px-3 pb-3 pt-1">
        <PlanCard />
        <GettingStarted />
        <ThemeToggle />
        <WorkspaceSwitcher />
      </div>
    </aside>
  )
}
