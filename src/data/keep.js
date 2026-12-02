// Choose what to keep: what the account tracks today, per limit (mock data, built from the mock's own samples so every
// page agrees). The app's adapter must return the same shape (plan/keep.js):
//   prompts      every tracked prompt across the account's brands: id, text, topic, since (when tracking started; the
//                mock uses addedAt), visibility (0–100: the share of the account's engines that named the brand for it in
//                the latest sync; the mock works it out from the prompt's engines; the app should send its own number)
//   engines      the engines that are on (Tracking), in Tracking's order
//   competitors  the busiest brand's competitors (Brand Setup) and how many answers named each in the latest sync
//                (the Citations & mentions card's counts, summed over engines)
//   logins       the team's active members (Team). invites: the pending invites, not counted as logins; on a downgrade
//                they're cancelled at the renewal (owner, 2026-12-02)
// The engine ids are Tracking's and the plans catalogue's (aio, aimode, gemini, chatgpt, claude, grok, perplexity).
import { account, appInitialTracking, citationsMentions, platforms, setupBrands, trackedPrompts } from './mock.js'
import { seedMembers } from '../pages/team/team.js'

// a fixed "now" for the members' last-active times, so the order never depends on the clock
const NOW = Date.parse('2026-11-29T12:00:00Z')

export function keepItems({ enginesOn = null } = {}) {
  const on = appInitialTracking.platforms.filter((p) => (enginesOn ? enginesOn.includes(p.id) : p.enabled))
  // named: the prompts whose answers named the brand on that engine, latest sync (the Overview's Platform visibility)
  const engines = on.map((p) => ({ id: p.id, label: p.name, named: platforms.find((x) => x.id === p.id)?.visible ?? null }))
  const prompts = trackedPrompts.map((r) => ({
    id: r.id, label: r.prompt, topic: r.category ?? null, since: r.addedAt,
    visibility: engines.length ? Math.round((100 * new Set(r.platforms).size) / Math.max(engines.length, new Set(r.platforms).size)) : 0,
  }))
  const brand = setupBrands[0]
  const mentions = (domain) => Object.values(citationsMentions[domain] ?? {}).reduce((n, [m]) => n + m, 0)
  const competitors = brand.competitors.map((c) => ({ id: c.id, label: c.name, domain: c.domain, mentions: mentions(c.domain), brand: account.name }))
  const logins = seedMembers('normal', NOW).filter((m) => m.status === 'active')
    .map((m) => ({ id: m.id, label: m.name, email: m.email, owner: m.role === 'owner', you: Boolean(m.you), lastActiveAt: m.lastActiveAt ?? null }))
  const invites = seedMembers('normal', NOW).filter((m) => m.status === 'pending').map((m) => ({ id: m.id, label: m.name, email: m.email }))
  return { prompts, engines, competitors, logins, invites }
}
