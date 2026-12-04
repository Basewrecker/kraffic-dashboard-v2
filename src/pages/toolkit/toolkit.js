// Toolkit index view model: per tool, its latest result, date and next action, plus the "Needs attention" rows.
// Built from the summaries in data/mock.js (toolkitSummaries[state]); the app feeds the same shapes from its adapter.
//
// A result is one of two things, never a sentence (owner, 2026-12-04: the bold / regular formula of Sentiment, Trends
// and Fact Check):
//   { parts: [{ n, label }] }        the number bold, its label regular and muted: "3 wrong claims", "12 verified"
//   { status, dot: 'idle' | 'broken' }   a status word, muted, after a small dot: grey, red only for a broken connection
//   { loading: true }                the numbers are still being read: a small skeleton in the cell, never words
import { toolkitSummaries, toolkitTools } from '../../data/mock.js'

export const SECTIONS = ['Connect', 'Analyze', 'Improve', 'Report']
const fmt = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const nf = new Intl.NumberFormat('en-US')
// a part's number as it is shown: 1828 → "1,828"; a string ("64%") as it is
export const showN = (v) => (typeof v === 'number' ? nf.format(v) : String(v))
const part = (v, one, many = `${one}s`) => ({ n: v, label: v === 1 ? one : many })
const status = (text, dot = 'idle') => ({ status: text, dot })
// the result as one plain string (screen readers, the tooltip): "3 wrong claims, 12 verified"
export const resultText = (r) => (r.loading ? 'Loading' : r.status ?? r.parts.map((p) => `${showN(p.n)} ${p.label}`).join(', '))

// what each tool says when it hasn't run yet (the attention sentence) and the button beside it
const NEVER = {
  'fact-check': { sentence: 'Fact Check hasn’t checked what AI engines say about you against your site yet.', button: 'Run check' },
  sentiment: { sentence: 'Sentiment hasn’t read the pages AI engines cite about you yet.', button: 'Run check' },
  'instant-reports': { sentence: 'You haven’t created a report yet. Instant reports makes one in seconds.', button: 'Create report' },
}
const CONNECT_SENTENCE = {
  integrations: 'Connect Search Console to see Google clicks next to your AI visibility.',
}
const BROKEN_SENTENCE = {
  integrations: 'Search Console stopped syncing. Reconnect it to keep your Google clicks up to date.',
}

// → { kind: 'soon' | 'connect' | 'broken' | 'never' | 'ok', result, when (a date) }
export function summarize(t, s) {
  if (s.soon) return { kind: 'soon', result: status('Coming soon'), when: null }
  switch (t.id) {
    case 'integrations': {
      // canConnect false: nothing to connect from here, so the row just opens the page (no Connect, no attention row)
      if (!s.connectedProviders.length) return { kind: s.canConnect === false ? 'ok' : 'connect', result: status('Not connected'), when: null }
      if (s.connectedProviders.some((p) => p.status === 'ERROR')) return { kind: 'broken', result: status('Connection broken', 'broken'), when: s.lastSyncAt }
      return { kind: 'ok', result: s.totalClicks == null ? status('Connected') : { parts: [part(s.totalClicks, 'Google click')] }, when: s.lastSyncAt }
    }
    case 'fact-check':
      if (s.failed) return { kind: 'ok', result: status('Couldn’t load'), when: null }
      if (!s.lastRunAt) return { kind: 'never', result: status('Not run yet'), when: null }
      return { kind: 'ok', result: { parts: s.parts ?? [part(s.wrong, 'wrong claim'), { n: s.verified, label: 'verified' }] }, when: s.lastRunAt }
    case 'sentiment':
      if (s.failed) return { kind: 'ok', result: status('Couldn’t load'), when: null }
      if (!s.lastRunAt) return { kind: 'never', result: status('Not run yet'), when: null }
      return { kind: 'ok', result: { parts: s.parts ?? [{ n: `${s.positivePct}%`, label: 'positive' }, part(s.negativeSources, 'negative source')] }, when: s.lastRunAt }
    case 'content':
      if (s.loading) return { kind: 'ok', result: { loading: true }, when: null }
      if (s.failed) return { kind: 'ok', result: status('Couldn’t load'), when: null }
      return { kind: 'ok', result: { parts: s.parts ?? [part(s.opportunities, 'opportunity', 'opportunities'), part(s.drafts, 'draft')] }, when: s.lastRunAt ?? null }
    // what Trends opens on: its Rising list for the default range (Google Trends: nothing to connect)
    case 'trending-prompts':
      if (s.failed) return { kind: 'ok', result: status('Couldn’t load'), when: null }
      if (!s.rising && !s.parts) return { kind: 'ok', result: status('Nothing rising right now'), when: s.lastReadAt ?? null }
      return { kind: 'ok', result: { parts: s.parts ?? [part(s.rising, 'rising search', 'rising searches')] }, when: s.lastReadAt ?? null }
    case 'instant-reports':
      if (!s.reports) return { kind: 'never', result: status('No reports yet'), when: null }
      return { kind: 'ok', result: { parts: s.parts ?? [part(s.reports, 'report')] }, when: s.lastReportAt }
    default:
      if (!s.lastRunAt) return { kind: 'never', result: status('Not run yet'), when: null }
      return { kind: 'ok', result: s.parts ? { parts: s.parts } : status('Ready'), when: s.lastRunAt }
  }
}

const ACTION = { connect: 'Connect', broken: 'Reconnect', never: 'Run', ok: 'Open' }

// rows: the tools that are live. A tool that is still "Coming soon" has no row (owner, 2026-12-04).
export function toolkitRows(tools, sums) {
  return tools.flatMap((t) => {
    const s = summarize(t, sums[t.id] ?? { soon: true })
    if (s.kind === 'soon') return []
    const action = t.id === 'instant-reports' && s.kind === 'never' ? 'Create' : ACTION[s.kind]
    // Connect and Reconnect go where the connection is made
    const href = (s.kind === 'connect' || s.kind === 'broken') && t.connectHref ? t.connectHref : t.href
    return [{ ...t, ...s, href, when: s.when ? fmt(s.when) : null, action }]
  })
}

export function toolkitView(state) {
  const tools = toolkitRows(toolkitTools, toolkitSummaries[state] ?? toolkitSummaries.full)
  // a broken connection → not connected → never run; at most 3
  const attention = [
    ...tools.filter((t) => t.kind === 'broken').map((t) => ({ tool: t, sentence: BROKEN_SENTENCE[t.id], button: 'Reconnect' })),
    ...tools.filter((t) => t.kind === 'connect').map((t) => ({ tool: t, sentence: CONNECT_SENTENCE[t.id], button: 'Connect' })),
    ...tools.filter((t) => t.kind === 'never').map((t) => ({ tool: t, sentence: NEVER[t.id]?.sentence, button: NEVER[t.id]?.button })),
  ].filter((r) => r.sentence).slice(0, 3)
  return { tools, attention }
}
