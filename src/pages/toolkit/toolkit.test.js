// Run with: npm test. Toolkit (owner, 2026-12-04): the rows are the live tools, and a result is numbers with labels
// (the bold / regular formula) or one status word with a dot; never a middle-dot sentence.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resultText, showN, summarize, toolkitRows, toolkitView } from './toolkit.js'
import { toolkitTools } from '../../data/mock.js'

const page = readFileSync(new URL('./ToolkitPage.jsx', import.meta.url), 'utf8')
const row = (state, id) => toolkitView(state).tools.find((t) => t.id === id)

test('the rows: Site Kit, Fact Check, Sentiment, Content, Trending prompts, Instant reports; the old names are gone', () => {
  assert.deepEqual(toolkitView('full').tools.map((t) => t.name), ['Site Kit', 'Fact Check', 'Sentiment', 'Content', 'Trending prompts', 'Instant reports'])
  const text = JSON.stringify(toolkitTools)
  for (const old of ['Evidence Vault', 'Entity & Hallucinations', 'Action Mappings', 'Executive Reports', 'Content Intelligence']) assert.ok(!text.includes(old), old)
})

test('a tool that is still Coming soon has no row', () => {
  const tools = [{ id: 'fact-check', name: 'Fact Check' }, { id: 'later', name: 'Later' }, { id: 'unknown', name: 'No summary' }]
  const rows = toolkitRows(tools, { 'fact-check': { lastRunAt: '2026-10-09', wrong: 0, verified: 3 }, later: { soon: true } })
  assert.deepEqual(rows.map((t) => t.id), ['fact-check'])
})

test('results are parts: the number and its label apart, singular and plural', () => {
  assert.deepEqual(row('full', 'fact-check').result, { parts: [{ n: 3, label: 'wrong claims' }, { n: 12, label: 'verified' }] })
  assert.deepEqual(row('healthy', 'fact-check').result, { parts: [{ n: 0, label: 'wrong claims' }, { n: 3, label: 'verified' }] })
  assert.deepEqual(summarize({ id: 'fact-check' }, { lastRunAt: '2026-10-09', wrong: 1, verified: 4 }).result.parts[0], { n: 1, label: 'wrong claim' })
  assert.deepEqual(row('full', 'trending-prompts').result, { parts: [{ n: 8, label: 'rising searches' }] })
  assert.deepEqual(row('healthy', 'trending-prompts').result, { parts: [{ n: 1, label: 'rising search' }] })
  assert.deepEqual(row('full', 'content').result, { parts: [{ n: 53, label: 'opportunities' }, { n: 2, label: 'drafts' }] })
  assert.deepEqual(summarize({ id: 'content' }, { opportunities: 1, drafts: 1 }).result, { parts: [{ n: 1, label: 'opportunity' }, { n: 1, label: 'draft' }] })
  assert.deepEqual(row('full', 'instant-reports').result, { parts: [{ n: 4, label: 'reports' }] })
  assert.deepEqual(row('broken', 'instant-reports').result, { parts: [{ n: 1, label: 'report' }] })
  assert.deepEqual(row('healthy', 'integrations').result, { parts: [{ n: 1828, label: 'Google clicks' }] })
  assert.equal(showN(1828), '1,828')
  assert.equal(showN('64%'), '64%')
  // owner, 2026-12-04: "72% positive · 3 negative sources"
  assert.deepEqual(row('full', 'sentiment').result, { parts: [{ n: '72%', label: 'positive' }, { n: 3, label: 'negative sources' }] })
  assert.deepEqual(row('healthy', 'sentiment').result.parts[1], { n: 1, label: 'negative source' })
})

test('the app can send the parts itself', () => {
  const parts = [{ n: 5, label: 'wrong claims' }, { n: 40, label: 'verified' }]
  assert.deepEqual(summarize({ id: 'fact-check' }, { lastRunAt: '2026-10-09', parts }).result, { parts })
})

test('no result is a middle-dot string', () => {
  for (const state of ['full', 'new', 'healthy', 'broken']) for (const t of toolkitView(state).tools) assert.ok(!resultText(t.result).includes('·'), `${state} ${t.id}`)
  assert.equal(resultText(row('full', 'fact-check').result), '3 wrong claims, 12 verified')
})

test('status words carry a grey dot; red only for a broken connection', () => {
  assert.deepEqual(row('full', 'integrations').result, { status: 'Not connected', dot: 'idle' })
  assert.deepEqual(row('new', 'fact-check').result, { status: 'Not run yet', dot: 'idle' })
  assert.deepEqual(row('broken', 'fact-check').result, { status: 'Couldn’t load', dot: 'idle' })
  assert.deepEqual(row('broken', 'integrations').result, { status: 'Connection broken', dot: 'broken' })
  const red = ['full', 'new', 'healthy', 'broken'].flatMap((s) => toolkitView(s).tools.filter((t) => t.result.dot === 'broken').map((t) => `${s}:${t.id}`))
  assert.deepEqual(red, ['broken:integrations'])
})

test('when: the date of the last run, read or update', () => {
  assert.equal(row('full', 'fact-check').when, 'Oct 9')
  assert.equal(row('full', 'instant-reports').when, 'Oct 2')
  assert.equal(row('full', 'trending-prompts').when, 'Oct 14') // the day Google Trends was last read
  assert.equal(row('full', 'content').when, 'Oct 13')
  assert.equal(row('new', 'content').when, null)
})

test('actions and where they go', () => {
  assert.deepEqual(toolkitView('full').tools.map((t) => t.action), ['Connect', 'Open', 'Open', 'Open', 'Open', 'Open'])
  assert.deepEqual(toolkitView('new').tools.map((t) => t.action), ['Connect', 'Run', 'Run', 'Open', 'Open', 'Create'])
  assert.equal(row('broken', 'integrations').action, 'Reconnect')
  // Trending prompts is Google Trends data: nothing to connect; it opens Trends with the Rising list in view
  assert.equal(row('full', 'trending-prompts').href, '/trends#rising')
  assert.equal(row('full', 'content').href, '/opportunities/content')
  assert.equal(row('full', 'fact-check').href, '/website-facts')
  assert.equal(row('full', 'instant-reports').href, '/reports')
})

test('Content shows a skeleton while its numbers load, and Trending prompts says when nothing is rising', () => {
  assert.deepEqual(row('new', 'content').result, { loading: true })
  assert.equal(resultText(row('new', 'content').result), 'Loading')
  assert.match(page, /data-tk-loading/)
  assert.doesNotMatch(page + JSON.stringify(toolkitView('new')), /Open to see/)
  assert.deepEqual(row('new', 'trending-prompts').result, { status: 'Nothing rising right now', dot: 'idle' })
})

test('needs attention: broken first, one Connect row for Search Console, then what has never run; none when healthy', () => {
  assert.deepEqual(toolkitView('full').attention.map((r) => [r.tool.id, r.button]), [['integrations', 'Connect']])
  assert.deepEqual(toolkitView('new').attention.map((r) => [r.tool.id, r.button]), [['integrations', 'Connect'], ['fact-check', 'Run check'], ['sentiment', 'Run check']])
  assert.deepEqual(toolkitView('broken').attention.map((r) => [r.tool.id, r.button]), [['integrations', 'Reconnect']])
  assert.deepEqual(toolkitView('healthy').attention, [])
})

test('the table: muted regular headers, one-line description with its tooltip, one secondary button of a fixed width', () => {
  const head = page.slice(page.indexOf('<thead>'), page.indexOf('</thead>'))
  assert.doesNotMatch(head, /font-(medium|semibold|bold)/)
  assert.match(head, /text-\[13px\] leading-5 font-normal \$\{t3\}/)
  assert.match(page, /<td className=\{`truncate px-3 text-\[13px\] leading-\[18px\] font-normal \$\{t3\}`\} title=\{t\.desc\}>/)
  assert.match(page, /const rowBtn = `\$\{lineBtn\} w-\[92px\] px-0`/)
  assert.match(page, /<span className="font-semibold text-stone-900">\{showN\(p\.n\)\}<\/span> <span className=\{t3\}>\{p\.label\}<\/span>/)
  assert.match(page, /result\.dot === 'broken' \? 'bg-negative' : 'bg-stone-400'/)
  assert.doesNotMatch(page, /text-negative/, 'no red text: red is the broken connection’s dot alone')
  for (const icon of new Set(toolkitTools.map((t) => t.icon))) assert.match(page, new RegExp(`['"]?${icon}['"]?: `), icon)
})
