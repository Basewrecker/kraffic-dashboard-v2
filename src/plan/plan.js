// The account's plan and how much of it is used (mock data). The app: lib/plans.js (planOf, roomPill, shownLimits).
// Plan names, counts and feature rows are data in the app (the GEO Packages sheet), never fixed copy.
// ?usage= previews the states the local data can't reach: warn (85% used, amber ring) · near (96%, red ring and
// "· Upgrade") · limit (at the limit: adding is off, with the reason) · over (over the limit: a client still sees the
// limit, never "210 of 200"; ?as=superadmin shows how far over).
import { kpis } from '../data/mock.js'
import { PLANS } from './catalog.js'
import { pausedState } from './keepState.js' // used inside promptUsage only (the modules import each other)

const q = () => new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
export const PLAN = { id: 'growth', name: 'Growth', prompts: 200, competitors: 5, logins: 3 }
// a demo runs on the smaller Visibility plan in the sample, so subscribing to Growth is an upgrade (100 → 200 prompts)
export const DEMO_PLAN = { id: 'visibility', name: 'Visibility', prompts: 100, competitors: 3, logins: 2 }
// the subscription state the billing previews set (billing/state.js keeps it for the tab; read here without importing
// it, which would be a loop)
const saved = (k) => { const u = q().get(k); if (u) return u; try { return JSON.parse(sessionStorage.getItem('auden:billing:preview') ?? '{}')[k] ?? null } catch { return null } }
const subNow = () => saved('sub')
// ?now=<plan id>: the account's plan after a change in the checkout (billing round 2: an upgrade starts at once), so
// Plans, the sidebar meter and the limits show the new plan. Sticky like the other billing switches; a new ?sub= clears it
const nowPlan = () => { const u = q(); if ((u.has('sub') || u.has('billing')) && !u.has('now')) return null; const id = saved('now'); const p = id && PLANS.find((x) => x.id === id && !x.custom); return p ? { id: p.id, name: p.name, prompts: p.prompts, competitors: p.competitors, logins: p.logins } : null }
// Billing page rebuild (owner, 2026-11-29: "Nov 29 Authority $6,000 (300)"): where billing is live, the subscribed
// account is on Authority (it upgraded today). Past due stays on Growth (its Nov 27 renewal failed, so it never
// upgraded); ?now=growth shows the account before the upgrade (the checkout's Growth → Authority demo starts there).
// Where billing isn't live nothing changes: the mock's account is on Growth.
// Processing (final pass, 2026-11-30) stays on Growth too: the upgrade was paid from a bank account and the plan
// changes only once that payment clears (the app's rule: docs/billing/DECISIONS-USED.md, "Delayed payments").
export const LIVE_PLAN = { id: 'authority', name: 'Authority', prompts: 300, competitors: 10, logins: 5 }
const ON_LIVE_PLAN = ['active', 'scheduled', 'cancelling', 'ended']
const livePlan = () => (saved('billing') === 'live' && ON_LIVE_PLAN.includes(subNow() ?? 'active') ? LIVE_PLAN : null)
export const activePlan = () => nowPlan() ?? (subNow() === 'demo' ? DEMO_PLAN : livePlan() ?? PLAN)
// shares of the plan's limit, so a preview reads the same on any plan (Growth's 200: 170, 192, 200, 221)
const PREVIEW = { warn: 0.85, near: 0.96, limit: 1, over: 1.105 }

export const isSuperadmin = () => q().get('as') === 'superadmin'
// prompts are counted across all the account's brands
export function promptUsage() {
  const limit = activePlan().prompts
  // ?usage=<a number> (round 7: "Near limit: prompts 282/300"): that many prompts in use
  const asked = q().get('usage')
  const share = PREVIEW[asked]
  // after a downgrade paused some prompts (Choose what to keep, owner 2026-12-02), only the active ones count
  const paused = pausedState()
  const real = share ? Math.round(limit * share) : /^\d+$/.test(asked ?? '') ? Number(asked) : paused ? paused.active.prompts : kpis.total
  const used = Math.min(real, limit) // a client never sees a count above the limit
  return { used, limit, real, over: Math.max(0, real - limit), left: Math.max(0, limit - real), pct: Math.min(1, real / limit), atLimit: real >= limit }
}
// competitors on the brand in view; ?competitors=limit previews a brand at its plan's limit
export function competitorRoom(count) {
  const limit = activePlan().competitors
  const real = q().get('competitors') === 'limit' ? Math.max(count, limit) : count
  return { used: Math.min(real, limit), limit, real, over: Math.max(0, real - limit), atLimit: real >= limit }
}
// the ring's colour: ink, amber from 75% used, red from 90%, as every Billing meter (owner, 2026-12-01; was 80 / 95).
// The number beside it is always grey
export const ringTone = (pct) => (pct >= 0.9 ? 'full' : pct >= 0.75 ? 'warn' : 'ok')
// the plan pill's words: "79 prompts left", and from 90% used (the ring's red) "30 prompts left · Upgrade"
export function roomPill() {
  const u = promptUsage()
  return { ...u, upgrade: u.pct >= 0.9, tip: `${u.used} of ${u.limit} used, counted across all your brands.` }
}
export const PLANS_HREF = '/plans'
// why adding is off at the limit (Prompt Hub's Add prompt, Import and Research; Brand Setup's Add competitor)
export const LIMIT_REASON = {
  prompts: (u) => `Your plan tracks ${u.limit} prompts and all ${u.limit} are in use. Remove a prompt or upgrade to add more.`,
  competitors: (u) => `Your plan includes ${u.limit} competitors and this brand has ${u.limit}. Remove one or upgrade to add more.`,
}
