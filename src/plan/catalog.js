// The plans catalogue (mock data). In the app this comes from the GEO Packages sheet through GET /api/plans/catalog
// (client-safe fields only): plan names, counts and feature rows are DATA, never fixed copy. No prices anywhere while
// billing isn't live (add-ons read "Add-on").
// A value in a compare row: true (a tick) · null ("—") · a string (bold) · { list: [{ label, engine? | domain? | icon? }] }
// · { text, muted } (a bold word with a regular tail, e.g. "Weekly", ", then daily").
const E = (id, label) => ({ label, engine: id })
const ENG = { chatgpt: E('chatgpt', 'ChatGPT'), aio: E('aio', 'AI Overviews'), aimode: E('aimode', 'AI Mode'), gemini: E('gemini', 'Gemini'), claude: E('claude', 'Claude'), grok: E('grok', 'Grok'), perplexity: { label: 'Perplexity', domain: 'perplexity.ai' } }
// the sheet's lists, resolved as the app does (lib/plans-display.js ENGINE_STRINGS, ENGINE_ORDER): Google's "AI Overviews
// + AI Mode" counts as two. Starter: "ChatGPT + Google AI Overviews" (2); Plus: "Starter engines + Gemini and AI Mode" (4)
const e2 = [ENG.chatgpt, ENG.aio]
const e4 = [ENG.chatgpt, ENG.aio, ENG.aimode, ENG.gemini]
const e5 = [...e4, ENG.claude]
const e7 = [...e5, ENG.grok, ENG.perplexity]
const SOURCES = { list: [
  { label: 'Google Search Console', domain: 'google.com' }, { label: 'Google Analytics 4', domain: 'google.com' }, { label: 'Shopify', domain: 'shopify.com' },
  { label: 'Cloudflare', domain: 'cloudflare.com' }, { label: 'Amazon Ads (upload export)', domain: 'amazon.com' },
  { label: 'Amazon Search Query Performance (upload export)', domain: 'amazon.com' }, { label: 'Any other file', icon: 'file' },
] }
const MARKETS = { list: ['Reddit', 'Quora', 'Amazon', 'Target', 'Walmart'].map((n) => ({ label: n, domain: `${n.toLowerCase()}.com` })) }
const BOTS = { list: [{ label: 'WordPress (plugin)', domain: 'wordpress.org' }, { label: 'Cloudflare', domain: 'cloudflare.com' }, { label: 'Server logs', icon: 'server' }] }
const BOARD = { list: [{ label: 'Slack', domain: 'slack.com' }, { label: 'Email', icon: 'mail' }] }
const daily = { text: 'Weekly', muted: ', then daily' }

// as live (owner, 2026-11-28): "Customized" / "Self-serve" (was "Done for you")
export const GROUPS = [{ id: 'dfy', label: 'Customized' }, { id: 'self', label: 'Self-serve' }]

// rank orders plans for Upgrade / Switch: prompts tracked, then competitors, then logins
// for: who the plan is for, one short line (the checkout's plan cards; mock copy, billing round 2 — the app reads it
// from the sheet like every other plan field)
export const PLANS = [
  { id: 'visibility', group: 'dfy', name: 'Visibility', for: 'For brands starting to track their AI answers', prompts: 100, competitors: 3, logins: 2, refresh: 'Weekly refresh', engines: e4, enginesLabel: '4 AI engines', call: 'Monthly scorecard' },
  { id: 'growth', group: 'dfy', name: 'Growth', tag: 'Most chosen', for: 'For teams growing their share of AI answers', prompts: 200, competitors: 5, logins: 3, refresh: 'Weekly refresh, then daily', engines: e5, enginesLabel: '5 AI engines', call: 'Monthly call' },
  { id: 'authority', group: 'dfy', name: 'Authority', for: 'For category leaders in crowded AI answers', prompts: 300, competitors: 10, logins: 5, refresh: 'Weekly refresh, then daily', engines: e7, enginesLabel: '7 AI engines', call: 'Bi-weekly call' },
  { id: 'enterprise', group: 'dfy', name: 'Enterprise', for: 'For groups with many brands or custom needs', prompts: 500, promptsPlus: true, competitors: null, logins: null, refresh: 'Weekly refresh, then daily', engines: e7, enginesLabel: 'All AI engines', call: 'Bi-weekly call', custom: true },
  // self-serve: the packages sheet's own numbers (owner, 2026-11-30: "the sheet is the source of truth for every plan
  // number in the mock"; its copy in the app repo, scripts/fixtures/packages-sheet-local.csv): prompts 10 / 30 / 75,
  // competitors 1 / 3 / 3, logins 1 / 1 / 1, engines 2 / 4 / 4, weekly refresh. `for` and `call` are the mock's own copy
  // (the sheet has neither for these plans)
  { id: 'starter', group: 'self', name: 'Starter', for: 'For one brand getting a first read on AI search', prompts: 10, competitors: 1, logins: 1, refresh: 'Weekly refresh', engines: e2, enginesLabel: '2 AI engines', call: 'Email support' },
  { id: 'plus', group: 'self', name: 'Plus', tag: 'Most chosen', for: 'For small teams tracking a focused prompt set', prompts: 30, competitors: 3, logins: 1, refresh: 'Weekly refresh', engines: e4, enginesLabel: '4 AI engines', call: 'Email support' },
  { id: 'pro', group: 'self', name: 'Pro', for: 'For in-house teams doing GEO work themselves', prompts: 75, competitors: 3, logins: 1, refresh: 'Weekly refresh', engines: e4, enginesLabel: '4 AI engines', call: 'Email support' },
]

const by = (dfy, self) => ({ visibility: dfy[0], growth: dfy[1], authority: dfy[2], enterprise: dfy[3], starter: self[0], plus: self[1], pro: self[2] })
const all = (v) => by([v, v, v, v], [v, v, v])
const dfyOnly = (v) => by([v, v, v, v], [null, null, null])
export const SECTIONS = [
  { title: 'Tracking', rows: [
    { label: 'Competition level in your category’s AI answers', values: by(['Low', 'Medium', 'High', 'Any'], ['Low', 'Low', 'Medium']) },
    { label: 'Refresh', values: by(['Weekly', daily, daily, daily], ['Weekly', 'Weekly', 'Weekly']) },
    { label: 'Competitors tracked (included)', values: by(['3', '5', '10', { plain: 'As agreed' }], ['1', '3', '3']) },
    { label: 'AI engines tracked', values: by([{ list: e4 }, { list: e5 }, { list: e7 }, { list: e7, more: 'and more' }], [{ list: e2 }, { list: e4 }, { list: e4 }]) },
    { label: 'Users login', values: by(['2', '3', '5', null], ['1', '1', '1']) },
  ] },
  { title: 'Integrations', rows: [
    { label: 'Connect your data', sub: 'Sources that feed prompt research', values: all(SOURCES) },
  ] },
  { title: 'Insights', rows: [
    { label: 'AI Visibility', sub: 'Brand AI Visibility Score; Competitors AI Visibility Score; Visible and Missed Prompts; Competitor Share of Voice', values: all(true) },
    { label: 'AI Visibility History', sub: 'Historical Visibility Score; Visibility Trends; Historical Competitor Comparison', values: all(true) },
    { label: 'Share of Voice', sub: 'Overall Share of Voice; Brand Mentions Share; Competitor Share of Voice; Historical SOV', values: all(true) },
    { label: 'Citations & Mentions', sub: 'Total Brand Mentions; Total Website Citations; Citations and Mentions by AI Engine; Cited and Mentioned URLs; Historical Citations and Mentions', values: all(true) },
    { label: 'Marketplace and 3rd Party Citations Visibility', sub: 'Brand Visibility; Product Mentions; Competitors Visibility', values: all(MARKETS) },
    { label: 'Website Citation Coverage', sub: 'Cited Pages by Folder; Most Cited Pages; Citation Distribution by AI Engine', values: all(true) },
    { label: 'Weekly Sync History', sub: 'Newly Gained Prompts; Lost Prompts; Improved and Declining Prompts; New and Lost Citations; New and Lost Mentions', values: all(true) },
    { label: 'Sentiment Analysis', sub: 'Overall brand sentiment score; Weekly sentiment changes; Positive, Neutral and Negative sentiment classification; Sentiment score by AI engine; Historical sentiment tracking; Newly detected negative sentiment', values: all(true) },
    { label: 'Competitors Sentiment Analysis', values: by([null, '1', '3', '5'], [null, null, null]) },
    { label: 'Fact Check', values: all(true) },
  ] },
  { title: 'GEO work', rows: [
    { label: 'GEO Title Audit', sub: 'Recommended GEO title suggestions; Title duplication analysis; Clarity and descriptive accuracy; Search intent and prompt relevance; Topic and entity inclusion in titles', values: all(true) },
    { label: 'GEO strategy & recommended prompts', values: all(true) },
    { label: 'AI-crawler log from your server (plugin or server access)', values: all(BOTS) },
    { label: 'Staging server: every change tested before it goes live', values: dfyOnly(true) },
    { label: 'Technical GEO fixes (crawler access, llms.txt, entity consistency)', values: by(['Basic', 'Full', 'Full', 'Full'], [null, null, null]) },
    { label: 'Missed prompts content', values: by([{ plain: 'For all AI visibility prompts' }, { plain: 'For all AI visibility prompts' }, { plain: 'For all AI visibility prompts' }, 'Scoped'], [null, null, null]) },
    { label: 'Existing pages optimised / month', values: by([true, true, true, 'Scoped'], [null, null, null]) },
    { label: 'Original data / research page', values: by([null, { text: '1', muted: ' per 6 months' }, { text: '2', muted: ' per 6 months' }, 'Scoped'], [null, null, null]) },
  ] },
  { title: 'Service', rows: [
    { label: 'Weekly evidence board (Slack + email): named · cited · not yet, per engine', values: dfyOnly(BOARD) },
    { label: 'Review call', values: by(['Monthly scorecard', 'Monthly call', 'Bi-weekly call', 'Bi-weekly call'], [null, null, null]) },
    { label: 'Included engineering hours per month', values: by(['10', '20', '30', null], [null, null, null]) },
  ] },
  { title: 'Add-ons', rows: [
    { label: 'Citation PR · Digital PR · extra content · extra competitors', values: all('Add-on') },
    { label: 'Additional prompts packages (additional 100)', values: by(['Add-on', 'Add-on', 'Add-on', 'Custom'], ['Add-on', 'Add-on', 'Add-on']) },
    { label: 'Additional competitors (per competitor)', values: by(['Add-on', 'Add-on', 'Add-on', 'Custom'], ['Add-on', 'Add-on', 'Add-on']) },
  ] },
  { title: 'Other', rows: [
    { label: 'Auden Agents', values: all(true) },
  ] },
]
export const FOOT_NOTE = 'No guaranteed placements or AI rankings. We commit to the work and the reporting above; how AI assistants answer is decided by them and can change from one week to the next.'

// clients shown in the "Trusted by" strip (the brand being viewed is left out). darkTile: a near-black logo tile gets a
// 1px hairline in dark mode so it doesn't vanish
export const TRUSTED = [
  { name: 'Eco Pet Kind', domain: 'ecopetkind.com' }, { name: 'ASAP Tickets', domain: 'asaptickets.com' },
  { name: 'Skylux Travel', domain: 'skyluxtravel.com' }, { name: 'Northfield', domain: 'northfield.example', darkTile: true },
]

const rank = (p) => [p.promptsPlus ? Infinity : p.prompts, p.competitors ?? Infinity, p.logins ?? Infinity]
const cmp = (a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1; return 0 }
// the button on a plan's card, never by price: "Current plan"; "Talk to us" (Enterprise, or an account with no package
// of its own); "Upgrade" / "Switch" by prompts tracked, then competitors, then logins
export function planAction(plan, current) {
  if (current && plan.id === current.id) return 'Current plan'
  if (!current || plan.custom) return 'Talk to us'
  return cmp(plan, current) > 0 ? 'Upgrade' : 'Switch'
}
// The note in a card's note slot, as the app words it (owner, 2026-11-25 / 28; app: lib/plans.js planDiff and
// lib/plans-display.js cardNote, pinned by scripts/mock-unit/plans-request.test.mjs and plans-note-slot.test.mjs):
// "Your plan" on the current plan; a bigger plan lists only its LARGER limits, in order ("+100 prompts · +5 competitors
// · +2 logins"); a smaller one says the first smaller limit ("Fewer prompts than your plan"); equal limits "Same limits
// as your plan"; nothing comparable "Custom limits"; "" with no plan to compare with. Each " · " part is drawn as a chip.
const DIFF_FIELDS = [['prompts', 'prompt', 'prompts'], ['competitors', 'competitor', 'competitors'], ['logins', 'login', 'logins']]
export function planNote(plan, current) {
  if (!current) return ''
  if (plan.id === current.id) return 'Your plan'
  const known = DIFF_FIELDS.map(([key, one, many]) => ({ one, many, a: plan[key], b: current[key] }))
    .filter((f) => f.a != null && f.b != null).map((f) => ({ ...f, d: f.a - f.b }))
  if (!known.length) return 'Custom limits'
  const more = known.filter((f) => f.d > 0)
  if (more.length) return more.map((f) => `+${f.d.toLocaleString('en-US')} ${f.d === 1 ? f.one : f.many}`).join(' · ')
  const fewer = known.find((f) => f.d < 0)
  return fewer ? `Fewer ${fewer.many} than your plan` : 'Same limits as your plan'
}
