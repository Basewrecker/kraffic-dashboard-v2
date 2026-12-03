// Choose what to keep: what the account tracks today, per limit (mock data, built from the mock's own samples so every
// page agrees). The app's adapter must return the same shape (plan/keep.js):
//   prompts      every tracked prompt across the account's brands: id, text, topic, since (when tracking started; the
//                mock uses addedAt), visibility (0–100: the share of the account's engines that named the brand for it in
//                the latest sync; the mock works it out from the prompt's engines; the app should send its own number)
//   engines      the engines that are on (Tracking), in Tracking's order
//   competitors  the busiest brand's competitors (Brand Setup) and how many answers named each in the latest sync
//                (the Citations & mentions card's counts, summed over engines); `together`: answers naming both
//   logins       the team's members, pending invites included (owner, 2026-12-02: "Pending invites count toward the
//                limit; extra ones are cancelled at renewal"): pending: true on an invite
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
  // together: answers that named the competitor AND the brand ("In N answers with you"). The mock has no such count, so
  // it is a sample share of the competitor's mentions; the app sends its own
  const competitors = brand.competitors.map((c) => ({ id: c.id, label: c.name, domain: c.domain, mentions: mentions(c.domain), together: Math.round(mentions(c.domain) * TOGETHER), brand: account.name }))
  const logins = seedMembers('normal', NOW).filter((m) => m.status === 'active' || m.status === 'pending')
    .map((m) => ({ id: m.id, label: m.name, email: m.email, owner: m.role === 'owner', you: Boolean(m.you), lastActiveAt: m.lastActiveAt ?? null, pending: m.status === 'pending' }))
  return { prompts, engines, competitors, logins }
}

// What a step can add (the step-by-step flow, owner 2026-12-03). The app's hook returns the same:
//   suggestions.competitors  from the brand's own data (research candidates and brands named next to it in answers):
//                            { id, label, domain, together, note }, the most shared answers first. note: the row's
//                            count line as the data words it (owner, 2026-12-03: "Named in N answers")
//   roles                    the roles an invite can have: [{ id, label }] (one role: shown as text, no menu)
//   own                      the brand's own domain (it can't be added as its own competitor)
const TOGETHER = 0.6
const SUGGESTED_TOGETHER = { 'laroche-posay.us': 41, 'neutrogena.com': 33, 'cetaphil.com': 27, 'aveeno.com': 14 }
export function keepExtras() {
  const brand = setupBrands[0]
  const more = [{ id: 's3', name: 'Cetaphil', domain: 'cetaphil.com' }, { id: 's4', name: 'Aveeno', domain: 'aveeno.com' }]
  const competitors = [...(brand.suggested ?? []), ...more]
    .map((s) => ({ id: s.id, label: s.name, domain: s.domain, together: SUGGESTED_TOGETHER[s.domain] ?? 0, note: `Named in ${SUGGESTED_TOGETHER[s.domain] ?? 0} ${SUGGESTED_TOGETHER[s.domain] === 1 ? 'answer' : 'answers'}` }))
    .sort((a, b) => b.together - a.together)
  return { suggestions: { competitors }, roles: [{ id: 'member', label: 'Member' }], own: account.domain }
}
