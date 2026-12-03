import { useEffect } from 'react'
import Sidebar from './components/dashboard/Sidebar'
import MobileNav from './components/dashboard/MobileNav'
import PageHeader from './components/dashboard/PageHeader'
import KpiRow from './components/dashboard/KpiRow'
import VisibilityHistory from './components/dashboard/VisibilityHistory'
import PromptCoverage from './components/dashboard/PromptCoverage'
import CitationsMentions from './components/dashboard/CitationsMentions'
import MarketplaceVisibility from './components/dashboard/MarketplaceVisibility'
import MarketplacePrompts from './components/dashboard/MarketplacePrompts'
import { PlatformFilterProvider } from './components/dashboard/PlatformFilter'
import { VisiblePromptsTable, MissedPromptsTable, CompetitorPromptsTable } from './components/dashboard/PromptTables'
import SyncHistory from './components/dashboard/SyncHistory'
import CitedFolders from './components/dashboard/CitedFolders'
import PromptsPage from './components/prompts/PromptsPage'
import SetupPage from './components/setup/SetupPage'
import LlmSettingsPage from './components/llm/LlmSettingsPage'
import FirstSetupPage from './components/firstSetup/FirstSetupPage'
import { setupGroups } from './components/firstSetup/nav'
import AuditPage from './components/audit/AuditPage'
import StructuredDataPage from './components/structured/StructuredDataPage'
import TrendsPage from './pages/trends/TrendsPage'
import ToolkitPage from './pages/toolkit/ToolkitPage'
import ToolRouter from './pages/toolkit/ToolRouter'
// Plans (as the app's /plans; the old /billing address redirects to it, router.js), with billing as its Billing tab
import PlansRouter from './pages/plans/PlansRouter'
import HistoryPanel from './components/dashboard/HistoryPanel'
import BillingStates from './pages/plans/BillingStates'
import { AccessEnded, ReducedShell, ShellNotices, isReduced } from './billing/Shell'
import { billingState } from './billing/state.js'
import PaymentMoment from './billing/PaymentMoment'
import Checkout from './pages/plans/Checkout'
import ReceiptPdf from './pages/plans/receipt/ReceiptPdf'
import ConsoleRouter from './pages/console/ConsoleRouter'
import { useParams as useUrlParams } from './components/audit/parts'
import TeamPage from './pages/team/TeamPage'
import ReportsRouter from './pages/reports/ReportsPages'
import EmptyBrand from './components/EmptyBrand'
import InsightsRouter from './pages/insights/InsightsRouter'
import ContentRouter from './pages/opportunities/ContentRouter'
import { usePath } from './router'
import { TrackingProvider } from './store/trackingSettings'
import KeepStep from './pages/plans/keep/KeepStep'
import { account, appInitialTracking, appTracking, currentBrand, initialTracking, krafficTracking } from './data/mock'
import { DashboardViewProvider } from './hooks/useBrandView'
import AnswerDrawer from './components/answer/AnswerDrawer'
import EngineDrawer from './components/answer/EngineDrawer'
import SyncDrawer from './components/answer/SyncDrawer'
import CitationsDrawer from './components/answer/CitationsDrawer'
import FolderDrawer from './components/answer/FolderDrawer'
import MarketplaceDrawer from './components/answer/MarketplaceDrawer'
import { AppLoading, PageError, PageLoading, PageNotFound } from './components/ui/PageState'
import { CardGate } from './components/ui/CardState'
import CookieBanner from './components/ui/CookieBanner'
import WebsiteFactsPage from './pages/facts/WebsiteFactsPage'
import BenchmarkingPage from './pages/benchmarking/BenchmarkingPage'
import Walkthrough from './walkthrough/Walkthrough'
import { WhatChangedPanel } from './whatChanged/WhatChanged'
import InsightsPanel from './components/dashboard/InsightsPanel'
import { overview as overviewChanges } from './whatChanged/overview'
import { NotificationCard } from './notifications/Notifications'


function DashboardPage() {
  useEffect(() => { document.title = 'Visibility Overview · Auden AI' }, [])
  return (
    <>
          <DashboardViewProvider>
          <PlatformFilterProvider>
          <PageHeader />
          {/* each card loads on its own (data/cards.js): its skeleton or error keeps the card's height */}
          <CardGate card="kpis" height="h-[300px] lg:h-[155px]" label="Loading the numbers"><KpiRow /></CardGate>
          {/* equal-height rows: cards are h-full flex-col, bodies flex-1, insight footers mt-auto */}
          <div className="grid grid-cols-1 items-stretch gap-3 md:gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <CardGate card="history" height="h-[443px] lg:h-[457px]" label="Loading visibility history"><VisibilityHistory /></CardGate>
            <CardGate card="coverage" height="h-[453px] lg:h-[457px]" label="Loading prompt coverage"><PromptCoverage /></CardGate>
          </div>
          {/* marketplace cards only for accounts with ecommerce switched on; without them Citations takes the row */}
          <div className={`grid grid-cols-1 items-stretch gap-3 md:gap-4 ${account.features.ecommerce ? 'lg:grid-cols-2' : ''}`}>
            <CardGate card="citations" height="h-[389px] lg:h-[364px]" label="Loading citations and mentions"><CitationsMentions /></CardGate>
            {account.features.ecommerce && <CardGate card="marketplace" height="h-[564px] lg:h-[364px]" label="Loading marketplace visibility"><MarketplaceVisibility /></CardGate>}
          </div>
          {/* as the app (#223): … Missed prompts → Prompt mix → Sync history (a full-width table) → Marketplace prompts
              beside Cited pages by folder. Phones / tablets reorder (desktop keeps this order): Sync history → Prompt
              mix → the other tables → the last row */}
          <div className="max-lg:order-3"><CardGate card="visiblePrompts" height="h-[945px] lg:h-[605px]" label="Loading visible prompts"><VisiblePromptsTable /></CardGate></div>
          <div className="max-lg:order-4"><CardGate card="missedPrompts" height="h-[1305px] lg:h-[729px]" label="Loading missed prompts"><MissedPromptsTable /></CardGate></div>
          <div className="max-lg:order-2"><CardGate card="competitorPrompts" height="h-[969px] lg:h-[729px]" label="Loading prompt mix"><CompetitorPromptsTable /></CardGate></div>
          <div className="max-lg:order-1"><CardGate card="syncHistory" height="h-[760px] lg:h-[716px]" label="Loading sync history"><SyncHistory /></CardGate></div>
          {/* the marketplace card only for accounts with ecommerce switched on; without it Cited pages takes the row */}
          <div className={`grid grid-cols-1 items-stretch gap-3 md:gap-4 max-lg:order-5 ${account.features.ecommerce ? 'lg:grid-cols-2' : ''}`}>
            {account.features.ecommerce && <CardGate card="marketplacePrompts" height="h-[470px] lg:h-[415px]" label="Loading marketplace prompts"><MarketplacePrompts /></CardGate>}
            <CardGate card="citedPages" height="h-[407px] lg:h-[415px]" label="Loading cited pages by folder"><CitedFolders /></CardGate>
          </div>
          <AnswerDrawer />
          <EngineDrawer />
          <SyncDrawer />
          <CitationsDrawer />
          <FolderDrawer />
          <HistoryPanel />
          <MarketplaceDrawer />
          <WhatChangedPanel config={overviewChanges} />
          <InsightsPanel />
          </PlatformFilterProvider>
          </DashboardViewProvider>
    </>
  )
}

// Tracking for each backend: app.kraffic.ai (every row; the default) or kraffic.ai (?backend=kraffic: country,
// language, the daily check, Sync now). The page shows only the rows its props can save.
const krafficBackend = new URLSearchParams(window.location.search).get('backend') === 'kraffic'
const TrackingPage = () => <LlmSettingsPage {...(krafficBackend ? krafficTracking : appTracking)} />

export default function App() {
  const path = usePath()
  useUrlParams() // billing previews live in the address: re-draw the shell when they change
  const PAGES = { '/first-setup': FirstSetupPage, '/overview': DashboardPage, '/tracker': PromptsPage, '/benchmarking': BenchmarkingPage, '/brands': SetupPage, '/tracking': TrackingPage, '/audit': AuditPage, '/structured-data': StructuredDataPage, '/trends': TrendsPage, '/more-tools': ToolkitPage, '/more-tools/tool': ToolRouter, '/plans': PlansRouter, '/billing-states': BillingStates, '/team': TeamPage, '/reports': ReportsRouter, '/citations': InsightsRouter, '/sentiment': InsightsRouter, '/fact-check': InsightsRouter, '/opportunities': ContentRouter, '/website-facts': WebsiteFactsPage }
  // /trends/:runId and /more-tools/<tool>[/…] are one page each (they read the rest of the path)
  const route = path.startsWith('/opportunities/') ? '/opportunities' : path.startsWith('/reports/') ? '/reports' : path.startsWith('/trends/') ? '/trends' : path.startsWith('/more-tools/') ? '/more-tools/tool' : path.startsWith('/plans/') ? '/plans' : path
  // tool pages light up Toolkit; Reports: /reports/all and /reports/scheduled are themselves, writing a report is New report,
  // and a report (/reports/<id>, /reports/view) lights up All reports
  const navPath = route === '/opportunities' ? '/opportunities/content' : route.startsWith('/more-tools') ? '/more-tools'
    : route === '/reports' ? (['/reports', '/reports/all', '/reports/scheduled'].includes(path) ? path : path === '/reports/new' ? '/reports' : '/reports/all')
      : route
  const setupNav = route === '/first-setup' ? setupGroups : undefined // setup mode: First-time setup, Prompt Hub, Trends
  const Page = PAGES[route] ?? DashboardPage
  // a brand with no data yet: data pages show the empty state (Brand Setup, Tracking and Billing still work)
  const empty = currentBrand.data === 'empty' && !['/first-setup', '/brands', '/tracking', '/billing', '/plans', '/team', '/reports'].includes(route)
  // ?state= previews the states the app shows around a page (components/ui/PageState.jsx, ui/CookieBanner.jsx):
  // app-loading (before the sidebar draws) · loading · error · notfound · cookies
  const state = new URLSearchParams(window.location.search).get('state')
  if (state === 'app-loading') return <AppLoading />
  // billing (screen 6): an ended account signs in to the Plans page only, in a reduced shell; a demo that expired
  // where billing isn't live keeps today's small card
  // billing's two superadmin console pages (screens 7 and 8) sit outside the dashboard's shell
  // the checkout (owner, 2026-11-28): a focused full page, no sidebar
  // the receipt's PDF (owner, 2026-12-03): a sheet of paper, no shell
  if (path.startsWith('/plans/pdf')) return <ReceiptPdf />
  if (path.startsWith('/plans/keep')) return <TrackingProvider initial={krafficBackend ? initialTracking : appInitialTracking}><KeepStep />{state === 'cookies' && <CookieBanner onChoose={() => {}} />}</TrackingProvider>
  if (path.startsWith('/plans/checkout')) return <TrackingProvider initial={krafficBackend ? initialTracking : appInitialTracking}><Checkout />{state === 'cookies' && <CookieBanner onChoose={() => {}} />}</TrackingProvider>
  if (path.startsWith('/console')) return <TrackingProvider initial={krafficBackend ? initialTracking : appInitialTracking}><ConsoleRouter /></TrackingProvider>
  const bill = billingState()
  if (isReduced(bill)) return <TrackingProvider initial={krafficBackend ? initialTracking : appInitialTracking}><ReducedShell><PlansRouter /></ReducedShell></TrackingProvider>
  if (bill.status === 'demo-ended' && !bill.live) return <AccessEnded />
  const body = state === 'loading' ? <PageLoading />
    : state === 'error' ? <PageError message="The server didn’t answer in time. Check your connection, then try again." onRetry={() => {}} />
      : state === 'notfound' ? <PageNotFound />
        : empty ? <EmptyBrand route={PAGES[route] ? route : '/overview'} setUp={!!currentBrand.setUp} /> : <Page />
  return (
    // tracking settings are shared by every page (dashboard header, /brands summary, /tracking editor)
    <TrackingProvider initial={krafficBackend ? initialTracking : appInitialTracking}>
      <div className="flex min-h-screen">
        <Sidebar path={PAGES[route] ? navPath : '/overview'} nav={setupNav} />
        <div className="min-w-0 flex-1">
          <MobileNav path={PAGES[route] ? navPath : '/overview'} nav={setupNav} />
          {/* same content container on every page (16px gutters on phones, 24px from md). From 1024px, one rule (as
              the app, #203): equal left and right padding of clamp(24px, 3vw, 48px) in real pixels (.page-gutters in
              index.css), content at most 1440px wide and centred */}
          {/* Site Audit ends 64px under its last card (pb-16 alone, no spacer) */}
          <main className={`page-gutters mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-4 ${route === '/audit' ? 'pb-16' : 'pb-10'} pt-4 motion-safe:animate-[fade-in_150ms_ease-out] md:gap-4 md:px-6 lg:pt-8`}>
            {/* billing (screen 5): the past-due banner, the demo notice */}
            <ShellNotices />
            {body}
          </main>
        </div>
      </div>
      {state === 'cookies' && <CookieBanner onChoose={() => {}} />}
      {/* the first-time walkthrough (mock only): Welcome and the pointers; ?walkthrough=new shows it from the start */}
      <Walkthrough />
      {/* the notification card (?inbox=…), from the sidebar's Notifications row */}
      <NotificationCard />
      {/* billing: the full-screen moment after the payment page (confirming, then the confirmation) */}
      <PaymentMoment />
    </TrackingProvider>
  )
}
