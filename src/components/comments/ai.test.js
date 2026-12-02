import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMark, diffReading, diffWords, explainAnswer, findInMarkdown, plainMap, replaceText, safeUrl, suggest, whyAnswer } from './ai.js'
import { benchFact, reportFact } from './facts.js'

const MD = '# How to fix damaged skin barrier\n\nUse a **gentle** cleanser twice a day. Keep the rest simple.\n\n- Look for ceramides.\n- Use a gentle cleanser.\n'

test('the plain text a reader sees maps back to the Markdown', () => {
  const { plain, at } = plainMap('a **b** [c](https://x.io) `d`')
  assert.equal(plain, 'a b c d')
  assert.equal('a **b** [c](https://x.io) `d`'[at[2]], 'b')
  assert.deepEqual(findInMarkdown(MD, 'gentle cleanser'), { start: MD.indexOf('gentle'), end: MD.indexOf('** cleanser') + 11 })
  assert.equal(findInMarkdown(MD, 'nope'), null)
  // the second time it appears; past the last, the last
  assert.equal(findInMarkdown(MD, 'Use a gentle cleanser', 1).start, MD.lastIndexOf('Use a gentle'))
  assert.equal(findInMarkdown(MD, 'Use a gentle cleanser', 9).start, MD.lastIndexOf('Use a gentle'))
})
test('Bold and Italic wrap the selection, and unwrap it when it is already wrapped', () => {
  const b = applyMark(MD, 'Keep the rest simple', 0, 'bold')
  assert.ok(b.includes('**Keep the rest simple**.'))
  assert.equal(applyMark(b, 'Keep the rest simple', 0, 'bold'), MD)
  const i = applyMark(MD, 'twice a day', 0, 'italic')
  assert.ok(i.includes('*twice a day*.'))
  assert.equal(applyMark(i, 'twice a day', 0, 'italic'), MD)
  // italic inside bold isn't read as already italic
  assert.ok(applyMark(MD, 'gentle', 0, 'italic').includes('***gentle***'))
  assert.equal(applyMark(MD, 'missing words', 0, 'bold'), null)
})
test('Link wraps the selection with an http(s) address only', () => {
  assert.ok(applyMark(MD, 'ceramides', 0, 'link', 'dermasuri.com/ceramides').includes('[ceramides](https://dermasuri.com/ceramides)'))
  assert.equal(applyMark(MD, 'ceramides', 0, 'link', 'javascript:alert(1)'), null)
  assert.equal(safeUrl('https://a.io/x'), 'https://a.io/x')
  assert.equal(safeUrl('mailto:a@b.io'), null)
  assert.equal(safeUrl('not a url'), null)
})
test('Accept replaces the selected text in the Markdown', () => {
  assert.ok(replaceText(MD, 'Keep the rest simple.', 0, 'Keep it simple.').includes('twice a day. Keep it simple.\n'))
  assert.equal(replaceText(MD, 'absent', 0, 'x'), null)
})

test('suggestions: Shorten cuts filler and long tails, ending the way the text did', () => {
  const s = suggest('shorten', 'Most people see the best results when they really use it consistently rather than heavily: a gentle cleanser and a ceramide moisturiser twice a day.')
  assert.equal(s.after, 'A gentle cleanser and a ceramide moisturiser twice a day.')
  assert.ok(s.after.endsWith('.'))
  assert.ok(!/really/.test(s.after))
  assert.match(s.note, /words shorter/)
  assert.equal(suggest('shorten', 'Short.').note, 'Already short')
})
test('suggestions: clearer, rewrite and brand guidelines', () => {
  const c = suggest('clearer', 'Utilise a cleanser in order to remove irritants; then moisturise.')
  assert.equal(c.after, 'Use a cleanser to remove things that irritate it. Then moisturise.')
  const r = suggest('rewrite', 'Use a gentle cleanser and keep the rest simple.')
  assert.equal(r.after, 'Choose a mild cleanser and leave the rest simple.')
  const b = suggest('brand', 'Most people fix damaged skin with a miracle cream.')
  assert.equal(b.after, 'You repair stressed skin with a reliable cream.')
  assert.equal(suggest('brand', 'Most people see results when they use it.').after, 'You see results when you use it.')
  assert.match(b.note, /“repair” for “fix”/)
  const own = suggest('brand', 'Our cream will cure it.', { never: 'cure', tone: '' })
  assert.equal(own.after, 'Our cream will calm it.')
  assert.equal(suggest('brand', 'Plain words.', { never: 'cure' }).note, 'Already matches your guidelines')
  assert.equal(suggest('rewrite', '').after, '')
})
test('a word diff marks what goes and what comes, with a space between a struck word and its replacement', () => {
  assert.deepEqual(diffWords('use a gentle cleanser', 'use a mild cleanser'), [{ t: 'same', v: 'use a ' }, { t: 'del', v: 'gentle' }, { t: 'gap', v: ' ' }, { t: 'add', v: 'mild' }, { t: 'same', v: ' cleanser' }])
})
// owner, 2026-12-02: Shorten showed "aA gentle cleanser" (the struck "a" glued to the inserted "A")
test('no suggestion kind glues deleted and inserted text together', () => {
  const glued = (parts) => parts.some((p, i) => i > 0 && ['del', 'add'].includes(p.t) && ['del', 'add'].includes(parts[i - 1].t) && p.t !== parts[i - 1].t && !/\s$/.test(parts[i - 1].v) && !/^\s/.test(p.v))
  const LONG = 'Most people see the best results when they use it consistently rather than heavily: a gentle cleanser and a ceramide moisturiser twice a day.'
  const shorten = suggest('shorten', LONG)
  const parts = diffWords(LONG, shorten.after)
  assert.equal(glued(parts), false)
  assert.ok(diffReading(parts).includes('-] {+A+} gentle cleanser'), diffReading(parts))
  for (const [kind, text] of [['rewrite', 'Use a gentle cleanser and keep the rest simple.'], ['clearer', 'Utilise a cleanser in order to remove irritants; then moisturise.'], ['brand', LONG], ['brand', 'Most people fix damaged skin with a miracle cream.'], ['shorten', LONG]]) {
    const d = diffWords(text, suggest(kind, text).after)
    assert.equal(glued(d), false, `${kind}: ${diffReading(d)}`)
  }
})

test('Explain this and Why did this change? read the page’s own numbers', () => {
  const fact = { label: 'Prompts named', value: 111, at: 'Oct 26', prev: 104, prevLabel: 'Oct 19', what: 'Of your 152 prompts, at each sync', drivers: [{ text: 'Keratosis pilaris', delta: 4 }, { text: 'Sensitive skin', delta: -2 }, { text: 'Exfoliation tools', delta: 3 }, { text: 'Flat', delta: 0 }], source: 'the chart' }
  assert.equal(explainAnswer(fact).body, 'Prompts named is 111 on Oct 26. Of your 152 prompts, at each sync. It was 104 on Oct 19.')
  assert.equal(whyAnswer(fact).body, 'Prompts named went up by 7 since Oct 19, from 104 to 111. The biggest moves behind it: Keratosis pilaris (+4), Exfoliation tools (+3), Sensitive skin (−2).')
  assert.equal(whyAnswer({ ...fact, prev: 111 }).body.startsWith('Prompts named didn’t change since Oct 19'), true)
  assert.equal(whyAnswer({ label: 'X', value: 3, none: 'One sync so far' }).body, 'One sync so far.')
  assert.equal(whyAnswer({ label: 'Share', value: 27, unit: '%', prev: 30, prevLabel: 'the sync before' }).body, 'Share went down by 3 points since the sync before, from 30% to 27%.')
  assert.match(explainAnswer(null).body, /no number/)
})

const VIEW = {
  defaultKpi: 'named',
  kpis: [{ id: 'named', label: 'Prompts named', value: '111', title: 'Prompts named', subtitle: 'Of your 152 prompts, by sync', ds: { focal: { key: 'you' }, series: [{ key: 'you' }], weekly: [{ date: 'Oct 12', you: 101 }, { date: 'Oct 19', you: 104 }, { date: 'Oct 26', you: 111 }] } }],
  blocks: [
    { moved: { rows: [{ topic: 'Keratosis pilaris', net: 4 }, { topic: 'Sensitive skin', net: -2 }] } },
    { panel: { id: 'engines', tabs: [{ key: 'engines', label: 'Engines', cols: [{ label: 'Named' }, { label: 'Share' }], rows: [{ t: 'ChatGPT', vals: [{ v: 88 }, { v: 58, pie: 58 }] }] }] } },
    { table: { rows: [{ domain: 'rocket.com', name: 'Rocket', share: 27, change: -2 }] } },
  ],
  snapshot: { shares: [{ domain: 'aag.com', name: 'AAG', share: 14 }] },
}
test('a report’s facts: a chart point, a table cell, a share, the answer sentence', () => {
  const p = reportFact(VIEW, { kind: 'chart-point', key: 'report.history.named.you.Oct 26' })
  assert.deepEqual([p.value, p.prev, p.prevLabel, p.drivers.length], [111, 104, 'Oct 19', 2])
  const older = reportFact(VIEW, { kind: 'chart-point', key: 'report.history.named.you.Oct 19' })
  assert.deepEqual([older.value, older.prev, older.drivers.length], [104, 101, 0])
  assert.match(older.note, /latest sync only/)
  const cell = reportFact(VIEW, { kind: 'cell', key: 'report.panel.engines.engines.ChatGPT.Share' })
  assert.deepEqual([cell.value, cell.unit, cell.prev], [58, '%', undefined])
  assert.match(whyAnswer(cell).body, /latest sync only/)
  const comp = reportFact(VIEW, { kind: 'cell', key: 'report.competitors.rocket.com.share' })
  assert.equal(whyAnswer(comp).body, 'Rocket’s share of voice went down by 2 points since the sync before, from 29% to 27%.')
  assert.equal(reportFact(VIEW, { kind: 'chart-point', key: 'report.snapshot.aag.com' }).value, 14)
  assert.equal(reportFact(VIEW, { kind: 'text', key: 'report.answer', quote: 'up 7 since Oct 19' }).value, 111)
  assert.equal(reportFact(VIEW, { kind: 'text', key: 'report', quote: 'Next moves' }), null)
})
test('Benchmarking’s facts: a By engine cell and an Over time point', () => {
  const bench = {
    engineName: (e) => ({ gemini: 'Gemini' })[e] ?? e,
    brands: [{ key: 'you', name: 'Dermasuri', domain: 'd.com', you: true, visibility: 73, change: 7, rank: 1 }, { key: 'cv', name: 'CeraVe', domain: 'c.com', visibility: 18 }, { key: 'or', name: 'The Ordinary', domain: 'o.com' }],
    grid: [{ engine: 'gemini', values: { 'd.com': 59, 'c.com': 10 }, best: ['d.com'] }],
    weeks: [{ iso: '2026-09-16', date: 'Sep 16', values: { or: 4, cv: 18 }, ranks: { cv: 1, or: 2 } }, { iso: '2026-09-21', date: 'Sep 21', values: { or: 3, cv: 17 }, ranks: { cv: 1, or: 2 } }],
    crossings: [], failed: { gemini: ['2026-09-21'] },
  }
  const c = benchFact(bench, { key: 'bench.engine.cv.gemini' })
  assert.deepEqual([c.label, c.value, c.prev], ['CeraVe’s visibility on Gemini', 10, undefined])
  const p = benchFact(bench, { key: 'bench.rank.or.2026-09-21' })
  assert.equal(whyAnswer(p).body, 'The Ordinary’s visibility went down by 1 point since Sep 16, from 4% to 3%. Gemini didn’t answer in that scan, so it’s left out of that week’s score.')
  assert.equal(benchFact(bench, { key: 'bench.rankline' }).prev, 66)
  assert.equal(benchFact(bench, { key: 'bench.engine.zz.gemini' }), null)
})
