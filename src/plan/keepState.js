// Choose what to keep: the account's state in the mock (the app keeps it on the server). Three moments:
//   scheduled  a downgrade is booked (?sub=scheduled&to=<plan>) and some limit of that plan is under what the account
//              uses: the choice can change until the renewal ("Change what you keep, until Dec 27")
//   after      the downgrade took effect: ?paused=<plan the items were paused for> with ?now=<the plan now>. Items
//              over that plan's limits are paused ("Paused: not in your plan"); swap and turn on within the limit
//   restore    the same, after an upgrade (?now= a bigger plan than ?paused=): "Turn paused items back on"
// The choice: saved per plan in this tab's session (sessionStorage); never saved = the pre-selection, which is also
// what applies at the renewal if the client never confirms.
// Sample switch (mock only): ?tracked=4 — an account with 4 engines on (Claude off on Tracking), so a downgrade to
// Visibility is over on prompts only.
import { useEffect, useState } from 'react'
import { PLANS, planAction } from './catalog.js'
import { activePlan } from './plan.js'
import { billingState } from '../billing/state.js'
import { keepExtras, keepItems } from '../data/keep.js'
import { KINDS, limitsOf, lockedIds, overKinds, pausedFrom, preselectAll, ranked, roomLeft, activeCount } from './keep.js'
import { emptyAdd } from './keepFlow.js'

const STORE = 'auden:keep'
const EVENT = 'auden:keep'
const q = () => new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
// the billing switches are sticky for the tab (billing/state.js); ?paused= and ?tracked= ride with them
const sticky = (k) => { const u = q().get(k); if (u) return u; try { return JSON.parse(sessionStorage.getItem('auden:billing:preview') ?? '{}')[k] ?? null } catch { return null } }
const read = () => { try { return JSON.parse(sessionStorage.getItem(STORE) ?? '{}') } catch { return {} } }
const write = (s) => { try { sessionStorage.setItem(STORE, JSON.stringify(s)) } catch { /* private window: the page only */ } window.dispatchEvent(new Event(EVENT)) }

export const planById = (id) => PLANS.find((p) => p.id === id) ?? null
export const items = () => keepItems({ enginesOn: sticky('tracked') === '4' ? ['aio', 'aimode', 'gemini', 'chatgpt'] : null })

// what a move to `plan` asks for: the kinds over its limits, the pre-selection, and the saved choice (if any).
// The step-by-step flow (owner, 2026-12-03) shows every kind, so `pre` and `choice` hold all four (a kind within its
// limit keeps everything) and `add` is what the flow added (saved with the choice by its last button, never before)
export function keepFor(plan) {
  const all = items()
  const limits = limitsOf(plan)
  const over = overKinds(all, limits)
  const pre = preselectAll(all, plan, KINDS)
  const saved = read().choice?.[plan.id] ?? null
  const choice = Object.fromEntries(KINDS.map((k) => [k, saved?.[k] ?? pre[k]]))
  return { plan, items: all, limits, over, pre, choice, add: { ...emptyAdd(), ...saved?.add }, saved: Boolean(saved) }
}
// the flow's four steps for a move to `plan`, as the app's read returns them: [{ kind, limit, count, items }] in the
// steps' order, each list in the pre-selection's order; with what a step can add (data/keep.js keepExtras)
export function flowFor(plan) {
  const k = keepFor(plan)
  const tabs = KINDS.map((kind) => { const list = ranked(kind, k.items[kind], plan); return { kind, limit: k.limits[kind], count: list.length, items: list } })
  return { ...k, tabs, ...keepExtras() }
}
// the flow's last button: the choice and the adds, in one save
export function saveChoice(planId, selection, add = null) {
  const s = read()
  write({ ...s, choice: { ...s.choice, [planId]: add ? { ...selection, add } : selection } })
}

// the booked downgrade, when it is over a limit (the "Change what you keep" entries); else null
export function scheduledKeep(b = billingState()) {
  if (!b.scheduled) return null
  const k = keepFor(b.scheduled.plan)
  return k.over.length ? { ...k, starts: b.scheduled.starts } : null
}

// after the change: what is paused now, per kind, and how much room the plan in use leaves
export function pausedState() {
  const forId = sticky('paused')
  const pausedFor = forId && planById(forId)
  if (!pausedFor) return null
  const base = keepFor(pausedFor)
  const stored = read().paused?.[pausedFor.id] ?? null
  const paused = Object.fromEntries(KINDS.map((k) => [k, stored?.[k] ?? (base.over.includes(k) ? pausedFrom(base.items[k], base.choice[k]) : [])]))
  const now = planById(activePlan().id) ?? pausedFor
  const limits = limitsOf(now)
  const active = Object.fromEntries(KINDS.map((k) => [k, activeCount(base.items[k], paused[k])]))
  const room = Object.fromEntries(KINDS.map((k) => [k, roomLeft(base.items[k], paused[k], limits[k])]))
  const kinds = KINDS.filter((k) => paused[k].length > 0)
  return {
    pausedFor, plan: now, items: base.items, limits, paused, active, room, kinds,
    // an upgrade gave room back: "Turn paused items back on"
    restorable: kinds.filter((k) => room[k] > 0),
    isPaused: (kind, id) => paused[kind].includes(id),
    locked: (kind) => lockedIds(kind, base.items[kind]),
  }
}
export function setPaused(kind, ids) {
  const st = pausedState()
  if (!st) return
  const s = read()
  const mine = { ...Object.fromEntries(KINDS.map((k) => [k, st.paused[k]])), [kind]: ids }
  write({ ...s, paused: { ...s.paused, [st.pausedFor.id]: mine } })
}

// re-draw when the choice or the paused items change (this tab), or the address does
export function useKeep() {
  const [, bump] = useState(0)
  useEffect(() => {
    const on = () => bump((n) => n + 1)
    window.addEventListener(EVENT, on)
    window.addEventListener('popstate', on)
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('popstate', on) }
  }, [])
  return pausedState()
}

// the picker's address
// Where a plan change goes first (owner, 2026-12-03): an account with a plan walks the four steps whichever way it
// moves (a bigger plan: mode upgrade, then the payment; a smaller one: mode downgrade, then it is scheduled). A first
// subscription has nothing to keep or add to yet: straight to the checkout
export function changeHref(plan, current, { hasSub = false, back = null, next = null } = {}) {
  if (!hasSub || !current || current.id === plan.id) return `/plans/checkout?plan=${plan.id}${current ? `&from=${current.id}` : ''}`
  return keepHref({ mode: planAction(plan, current) === 'Upgrade' ? 'upgrade' : 'downgrade', plan: plan.id, from: current.id, back, next })
}
export const keepHref = (params) => `/plans/keep?${new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString()}`
// where the "Change what you keep" / "Turn paused items back on" links come back to
export const here = () => (typeof window === 'undefined' ? '/' : window.location.pathname + window.location.search)
