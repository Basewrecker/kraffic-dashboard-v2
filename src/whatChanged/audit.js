// GEO Audit's "What changed": the number of findings (the page's main count) from the audits the page loads: the latest
// audit, the one before (its findings, matched by id: new, fixed, still open) and the older audits' counts (the trend).
// Finding-level changes go back to the audit before only; an older compared audit shows its count and, for the
// findings, the audit before with a note. One config per state (auditChanges(first)), so the button's memo stays stable.
import { geoAuditSample, getGeoAudit } from '../data/audit.js'
import { AREAS, CHECKS, PRIORITY } from '../data/auditReference.js'
import { B, DAY, DAYS, baseIndex, delta, fmtDay, fmtWeekday, heroOf, plural, preview } from './util.js'

const areaOfCheck = (check) => CHECKS[check]?.area

function build(first, period) {
  const a = getGeoAudit(first)
  const footer = [`${plural(a.pagesSampled, 'page')} sampled`, `last audit ${fmtWeekday(a.finishedAt)}`]
  const rs = (first ? [] : a.history).map((h) => ({ iso: h.finishedAt, t: Date.parse(h.finishedAt), value: h.count }))
  const list = preview() === 'one' ? rs.slice(0, 1) : rs
  if (list.length < 2 || !a.since) return { state: 'one', footer, latestIso: a.finishedAt, trigger: { delta: null }, oneText: 'Only one audit so far. Changes show after the next one.' }
  const bi = baseIndex(list, period)
  const now = list[0], then = list[bi]
  if (period !== 'scan' && now.t - then.t < (DAYS[period] * DAY) / 2) {
    return { state: 'one', footer, latestIso: a.finishedAt, trigger: { delta: null }, oneText: `Audits go back to ${fmtDay(list.at(-1).iso)}, not ${DAYS[period]} days yet. Compare with the last audit instead.` }
  }
  const since = fmtDay(then.iso)
  const d = now.value - then.value
  const s = a.since
  const notes = bi === 1 ? [] : [`Finding detail from ${s.date}, the oldest audit with it`]
  const byId = new Map(a.findings.map((f) => [f.id, f]))
  const added = s.added.map((id) => byId.get(id))

  const glance = [
    { label: 'Findings', value: `${now.value}`, delta: delta(d, { higherIsBetter: false }) },
    { label: 'New', value: `${s.added.length}`, delta: null },
    { label: 'Fixed', value: `${s.fixed.length}`, delta: null },
    { label: 'Still open', value: `${s.stillOpen.length}`, delta: null },
  ]
  const headline = d === 0
    ? [B(`${plural(now.value, 'finding')}, as on ${since}`), `: ${s.fixed.length} fixed, ${s.added.length} new.`]
    : [B(`${plural(Math.abs(d), 'finding')} ${d > 0 ? 'more' : 'fewer'} than on ${since}`), `: ${s.fixed.length} fixed, ${s.added.length} new.`]

  // by area: findings now, change against the audit before (its findings' areas come from the catalog)
  const prev = geoAuditSample.audits[1].findings
  const breakdown = AREAS.map((ar) => {
    const v = a.findings.filter((f) => f.area === ar.id).length
    const p = prev.filter((f) => areaOfCheck(f.check) === ar.id).length
    return { id: ar.id, mark: { status: v === 0 ? 'good' : 'neutral' }, name: ar.label, value: v, valueText: `${v}`, share: v / Math.max(1, a.findings.length), d: v - p, delta: delta(v - p, { higherIsBetter: false }) }
  }).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))

  const rows = [
    ...added.map((f) => ({ id: `new-${f.id}`, mark: { status: 'bad' }, open: { drawer: ['open', f.id] }, text: [B(f.title), ` is new · ${PRIORITY[f.priority].label}`], delta: { text: 'New', good: false } })),
    ...s.fixed.map((f) => ({ id: `fixed-${f.id}`, mark: { status: 'good' }, text: [B(f.title), ' is fixed'], delta: { text: 'Fixed', good: true } })),
  ]
  const next = added.filter((f) => f.priority === 'high').slice(0, 2).map((f) => ({
    id: `fix-${f.id}`, mark: { status: 'bad' }, action: 'See the fix', open: { drawer: ['open', f.id] }, text: [B(f.title), ` on ${plural(f.pages.length, 'page')}`],
  }))

  return {
    state: 'changed', since, flat: d === 0,
    headline, glance,
    hero: heroOf(list, bi, period, (n, g) => `Findings per audit, ${period === 'scan' ? `last ${n} audits` : `the last ${DAYS[period]} days`}.${g ? ` Grey: the ${g} audits before.` : ''}`),
    breakdown: { title: 'Findings by area', rows: breakdown },
    lists: [{ id: 'findings', title: 'Findings that changed', count: rows.length, rows: rows.slice(0, 6) }],
    next, footer: [...footer, ...notes],
    latestIso: a.finishedAt,
    trigger: { delta: d === 0 ? null : { text: plural(Math.abs(d), 'finding'), up: d > 0, good: d < 0 }, flatText: `No change since ${since}` },
  }
}

const cache = {}
export const auditChanges = (first = false) => (cache[first ? 'first' : 'report'] ??= { page: 'audit', title: 'GEO Audit', build: (period) => build(first, period) })
