// Ask AI's inputs (mock): the selected anchor → what the page already knows about it, as a "fact" (see ai.js). Pure:
// each page passes its own data in. In the app the same facts go to the model with the question.
//   reportFact(view, anchor)        a report (pages/reports/v5/model.js's view)
//   benchFact(bench, anchor)        Benchmarking: { brands: leaderboard rows, grid: engineGrid, weeks, crossings, failed, engineName }
const parseNum = (s) => { const m = /−?-?\d[\d,]*(\.\d+)?/.exec(String(s ?? '')); return m ? Number(m[0].replace(/[−,]/g, (c) => (c === '−' ? '-' : ''))) : null }

// ---- reports ----------------------------------------------------------------------------------------------------------
const PANEL_WHAT = {
  engines: { Named: 'How many of your tracked prompts this engine named you on, in the latest sync', Share: 'Your share of the brands this engine named, in the latest sync' },
  brands: { Share: 'This brand’s share of the brands named across the engines that ran, in the latest sync' },
  pages: { Cited: 'How many answers linked to this page of yours, in the latest sync' },
}
const LATEST_ONLY = 'This table shows the latest sync only, so there’s no earlier value to compare with. The trend is in the chart above'
const cellValue = (v) => (!v ? null : v.v ?? (v.text != null ? parseNum(v.text) : null))

function historyFact(view, k, series, date) {
  const rows = k?.ds?.weekly ?? []
  const i = date == null ? rows.length - 1 : rows.findIndex((r) => r.date === date)
  if (!k || i < 0 || rows[i]?.[series] == null) return null
  const latest = i === rows.length - 1
  const prevRow = rows.slice(0, i).reverse().find((r) => r[series] != null)
  const moved = (view.blocks ?? []).find((b) => b.moved)?.moved
  const drivers = latest && moved ? moved.rows.map((m) => ({ text: m.topic, delta: m.net })) : []
  const unit = k.unit === '%' ? '%' : ''
  return {
    label: k.title ?? k.label, value: rows[i][series], unit, at: rows[i].date, prev: prevRow?.[series] ?? null, prevLabel: prevRow?.date ?? null,
    what: k.subtitle ? `${k.subtitle.replace(/, by sync$/, '')}, at each sync` : null,
    drivers, note: !latest && moved ? 'Topic by topic changes are kept for the latest sync only' : null,
    none: 'Not enough history yet: this is the first sync in the report', source: `the ${k.label} chart`,
  }
}
export function reportFact(view, anchor) {
  if (!view || !anchor) return null
  const key = anchor.key ?? ''
  let m
  if ((m = /^report\.history\.([^.]+)\.([^.]+)\.(.+)$/.exec(key))) return historyFact(view, view.kpis?.find((x) => x.id === m[1]), m[2], m[3])
  if ((m = /^report\.snapshot\.(.+)$/.exec(key))) {
    const s = view.snapshot?.shares?.find((x) => x.domain === m[1])
    return s ? { label: `${s.name}’s share`, value: s.share, unit: '%', at: 'this sync', what: 'Its share of the brands named across the engines that ran', none: 'History starts with the next sync: one sync so far', source: 'Share this sync' } : null
  }
  if ((m = /^report\.competitors\.(.+)\.share$/.exec(key))) {
    const b = (view.blocks ?? []).find((x) => x.table)?.table.rows.find((r) => r.domain === m[1])
    if (!b) return null
    return { label: `${b.name}’s share of voice`, value: b.share, unit: '%', at: 'the latest sync', prev: b.change == null ? null : b.share - b.change, prevLabel: 'the sync before', what: b.leads ? `It leads on ${b.leads}` : null, none: 'No earlier sync to compare with', source: 'the Competitors table' }
  }
  if ((m = /^report\.panel\.([^.]+)\.([^.]+)\.(.+)\.([^.]+)$/.exec(key))) {
    const def = (view.blocks ?? []).find((b) => b.panel?.id === m[1])?.panel
    const tab = def?.tabs.find((t) => t.key === m[2])
    const row = tab?.rows.find((r) => r.t === m[3])
    const col = tab ? tab.cols.findIndex((c) => c.label === m[4]) : -1
    if (!row || col < 0) return null
    const value = cellValue(row.vals?.[col])
    if (value == null) return null
    return { label: `${row.t} · ${m[4]}`, value, unit: /share/i.test(m[4]) ? '%' : '', at: 'the latest sync', what: PANEL_WHAT[m[1]]?.[m[4]] ?? `${m[4]} for ${row.t}`, none: LATEST_ONLY, source: `the ${tab.label} table` }
  }
  // text: the report's answer sentence (or any selection with the headline number) explains the headline KPI
  const k = view.kpis?.find((x) => x.id === view.defaultKpi) ?? view.kpis?.[0]
  const n = parseNum(anchor.quote)
  if (key === 'report.answer' || key === 'report.question' || (n != null && k && String(k.value).includes(String(n)))) return historyFact(view, k, k?.ds?.focal?.key ?? k?.ds?.series?.[0]?.key, null)
  return null
}

// ---- Benchmarking ---------------------------------------------------------------------------------------------------
export function benchFact(bench, anchor) {
  if (!bench || !anchor) return null
  const key = anchor.key ?? ''
  const brand = (k) => bench.brands.find((b) => b.key === k)
  let m
  if ((m = /^bench\.engine\.([^.]+)\.([^.]+)$/.exec(key))) {
    const b = brand(m[1]), g = bench.grid.find((x) => x.engine === m[2])
    const v = b && g ? g.values[b.domain] : null
    if (v == null) return null
    const best = g.best.includes(b.domain)
    return { label: `${b.name}’s visibility on ${bench.engineName(m[2])}`, value: v, unit: '%', at: 'the latest sync', what: best ? `The best on ${bench.engineName(m[2])} among the brands you track` : null, none: 'By engine shows the latest sync only, so there’s no earlier value here. Over time has the trend', source: 'By engine' }
  }
  if ((m = /^bench\.rank\.([^.]+)\.(.+)$/.exec(key))) {
    const b = brand(m[1])
    const i = bench.weeks.findIndex((w) => w.iso === m[2])
    const w = bench.weeks[i]
    if (!b || !w || w.values[m[1]] == null) return null
    const p = bench.weeks[i - 1]
    const passes = bench.crossings.filter((c) => c.week === i && (c.ahead === m[1] || c.behind === m[1]))
    const drivers = passes.map((c) => (c.ahead === m[1] ? { text: `passed ${brand(c.behind)?.name ?? c.behind}`, delta: 1 } : { text: `${brand(c.ahead)?.name ?? c.ahead} passed it`, delta: -1 }))
    const rank = `#${w.ranks[m[1]]}${p?.ranks[m[1]] && p.ranks[m[1]] !== w.ranks[m[1]] ? ` (was #${p.ranks[m[1]]})` : ''}`
    const failed = Object.entries(bench.failed ?? {}).filter(([, days]) => days.includes(m[2])).map(([e]) => bench.engineName(e))
    return {
      label: `${b.name}’s visibility`, value: w.values[m[1]], unit: '%', at: w.date, prev: p?.values[m[1]] ?? null, prevLabel: p?.date ?? null,
      what: `It was ${rank} of ${Object.keys(w.ranks).length} that week`, drivers,
      note: failed.length ? `${failed.join(' and ')} didn’t answer in that scan, so it’s left out of that week’s score` : null,
      none: 'This is the first sync in the range', source: 'Over time',
    }
  }
  if (key === 'bench.rankline') {
    const you = bench.brands.find((x) => x.you)
    return you ? { label: `${you.name}’s visibility`, value: you.visibility, unit: '%', at: 'the latest sync', prev: you.change == null ? null : you.visibility - you.change, prevLabel: 'the sync before', what: `#${you.rank ?? 1} of ${bench.brands.length} brands you track`, none: 'No earlier sync to compare with', source: 'the Leaderboard' } : null
  }
  return null
}
