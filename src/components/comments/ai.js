// Ask AI and the draft's formatting, mock side: pure functions, no network. In the app the answers and suggestions come
// from the model (with the same inputs: the selection, the page's numbers, the brand's guidelines); the formatting stays
// as it is here (it edits the draft's Markdown).
//
//   explainAnswer(fact) / whyAnswer(fact)   read-only pages: a short answer grounded in what the page already knows
//   suggest(kind, text, guidelines)         the draft: Rewrite · Shorten · Make it clearer · Match brand guidelines
//   applyMark(md, quote, occ, mark, href)   the draft: Bold · Italic · Link on the selected text, in its Markdown
//   replaceText(md, quote, occ, next)       the draft: Accept a suggestion
//
// A fact (what the page knows about the selected number): { label, value, unit?, at?, prev?, prevLabel?, what?,
//   drivers?: [{ text, delta }], note?, none? (why there's no earlier value) }

export const READ_ACTIONS = [{ id: 'explain', label: 'Explain this' }, { id: 'why', label: 'Why did this change?' }]
export const EDIT_ACTIONS = [{ id: 'rewrite', label: 'Rewrite' }, { id: 'shorten', label: 'Shorten' }, { id: 'clearer', label: 'Make it clearer' }, { id: 'brand', label: 'Match brand guidelines' }]

const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : String(v))
const signed = (d) => (d > 0 ? `+${num(d)}` : d < 0 ? `−${num(Math.abs(d))}` : '0')
const withUnit = (v, unit = '') => `${num(v)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`
const sentence = (s) => (s ? s.replace(/\s+/g, ' ').trim().replace(/([^.!?])$/, '$1.') : '')

// "Explain this": what the number is, when, and what it means here
export function explainAnswer(fact) {
  if (!fact) return { title: 'Explain this', body: 'There’s no number in this selection to explain. Select a value, a table cell or a chart point.', basis: null }
  const at = fact.at ? `${/^(the|this) /.test(fact.at) ? ' in' : ' on'} ${fact.at}` : ''
  const parts = [`${fact.label} is ${withUnit(fact.value, fact.unit)}${at}.`, sentence(fact.what)]
  if (fact.prev != null && fact.prevLabel) parts.push(`It was ${withUnit(fact.prev, fact.unit)} on ${fact.prevLabel}.`)
  return { title: 'Explain this', body: parts.filter(Boolean).join(' '), basis: basisOf(fact) }
}

// "Why did this change?": the move, then the page's own drivers (largest first), then a caveat the page knows about.
// No earlier value: says so (never a guess).
export function whyAnswer(fact) {
  const title = 'Why did this change?'
  if (!fact) return { title, body: 'There’s no number in this selection. Select a value, a table cell or a chart point.', basis: null }
  if (fact.prev == null) return { title, body: sentence(fact.none ?? 'Not enough history yet: one scan so far, so there’s nothing to compare with'), basis: basisOf(fact) }
  const d = Number(fact.value) - Number(fact.prev)
  const parts = []
  if (!d) parts.push(`${fact.label} didn’t change since ${fact.prevLabel} (${withUnit(fact.value, fact.unit)}).`)
  else parts.push(`${fact.label} went ${d > 0 ? 'up' : 'down'} by ${num(Math.abs(d))}${fact.unit === '%' ? (Math.abs(d) === 1 ? ' point' : ' points') : fact.unit ? ` ${fact.unit}` : ''} since ${fact.prevLabel}, from ${withUnit(fact.prev, fact.unit)} to ${withUnit(fact.value, fact.unit)}.`)
  const drivers = [...(fact.drivers ?? [])].filter((x) => x.delta).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3)
  if (drivers.length) parts.push(`${drivers.length === 1 ? 'The move behind it' : 'The biggest moves behind it'}: ${drivers.map((x) => `${x.text} (${signed(x.delta)})`).join(', ')}.`)
  if (fact.note) parts.push(sentence(fact.note))
  return { title, body: parts.join(' '), basis: basisOf(fact) }
}
const basisOf = (f) => (f.source ? `From ${f.source}` : null)

// ---- the draft's suggestions ----------------------------------------------------------------------------------------
const FILLER = /\b(really|very|just|actually|basically|simply|quite|truly|definitely|literally)\s+/gi
const WORDY = [[/\bin order to\b/gi, 'to'], [/\bmake sure (that )?/gi, ''], [/\bit is important to\b/gi, ''], [/\bat this point in time\b/gi, 'now'], [/\bdue to the fact that\b/gi, 'because'], [/\ba number of\b/gi, 'some'], [/\bthe majority of\b/gi, 'most']]
const PLAIN = [[/\butili[sz]e\b/gi, 'use'], [/\bapproximately\b/gi, 'about'], [/\bconsistently\b/gi, 'every day'], [/\bcommence\b/gi, 'start'], [/\bsubsequently\b/gi, 'then'], [/\bprior to\b/gi, 'before'], [/\bin addition\b/gi, 'also'], [/\birritants\b/gi, 'things that irritate it']]
const SWAP = [[/\bUse\b/g, 'Choose'], [/\buse\b/g, 'choose'], [/\bgentle\b/g, 'mild'], [/\bKeep\b/g, 'Leave'], [/\bkeep\b/g, 'leave'], [/\badd\b/g, 'finish with'], [/\bLook for\b/g, 'Pick'], [/\blook for\b/g, 'pick'], [/\bbest\b/g, 'strongest'], [/\bmost people\b/gi, 'you'], [/\bthink about\b/gi, 'consider']]
// the mock brand's guidelines, used when the brand hasn't saved any (data/brandGuidelines.js shape)
export const SAMPLE_GUIDELINES = { tone: 'Calm and plain-spoken, in the second person', always: 'skin barrier, moisturiser', never: 'fix, miracle, cure, guaranteed, damaged' }
const SOFTER = { fix: 'repair', fixes: 'repairs', fixing: 'repairing', miracle: 'reliable', cure: 'calm', cures: 'calms', guaranteed: 'expected', damaged: 'stressed' }
const words = (s) => String(s ?? '').split(/[,;\n]/).map((w) => w.trim().toLowerCase()).filter(Boolean)
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const endLike = (src, out) => { const e = /[.!?:]$/.exec(src.trim())?.[0] ?? ''; const t = out.trim().replace(/[.!?:,;]+$/, ''); return t ? `${t}${e}` : t }
const tidy = (s) => s.replace(/\s+([,.;:!?])/g, '$1').replace(/\s{2,}/g, ' ').replace(/\(\s*\)/g, '').trim()

// → { after, note } (note: one plain line on what changed, or why nothing did)
export function suggest(kind, text, guidelines = null) {
  const src = String(text ?? '').trim()
  if (!src) return { after: '', note: 'Nothing selected.' }
  let out = src
  let note = ''
  if (kind === 'shorten') {
    out = out.replace(/\s*\([^)]*\)/g, '').replace(FILLER, '')
    for (const [re, to] of WORDY) out = out.replace(re, to)
    const w = out.split(/\s+/)
    if (w.length > 14) {
      // "Most people do best when …: the point" → the point; else the first clause; else the first 14 words
      const colon = out.indexOf(': ')
      const tail = colon > 0 ? out.slice(colon + 2) : ''
      const cut = out.search(/[,;—–]\s/)
      if (tail.split(/\s+/).length >= 4) out = tail
      else if (cut > 20) out = out.slice(0, cut)
      else out = w.slice(0, 14).join(' ')
    }
    out = cap(endLike(src, tidy(out)))
    const saved = src.split(/\s+/).length - out.split(/\s+/).length
    note = saved > 0 ? `${saved} ${saved === 1 ? 'word' : 'words'} shorter` : 'Already short'
  } else if (kind === 'clearer') {
    for (const [re, to] of [...WORDY, ...PLAIN]) out = out.replace(re, to)
    out = out.replace(/;\s+/g, '. ').replace(/,\s+(and|but|so)\s+/i, (m, c) => `. ${cap(c)} `).replace(/\.\s+([a-z])/g, (m, c) => `. ${c.toUpperCase()}`)
    out = cap(endLike(src, tidy(out)))
    note = out === src ? 'Already clear' : 'Plainer words, shorter sentences'
  } else if (kind === 'rewrite') {
    for (const [re, to] of SWAP) out = out.replace(re, to)
    out = cap(endLike(src, tidy(out)))
    note = out === src ? 'No other way to say this that keeps its meaning' : 'Same meaning, different words'
  } else if (kind === 'brand') {
    const g = guidelines && (guidelines.never || guidelines.always || guidelines.tone) ? guidelines : SAMPLE_GUIDELINES
    const avoid = words(g.never)
    const changed = []
    for (const w of avoid) {
      const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi')
      if (!re.test(out)) continue
      const to = SOFTER[w] ?? ''
      out = out.replace(re, (m) => (to && m[0] === m[0].toUpperCase() ? cap(to) : to))
      changed.push(to ? `“${to}” for “${w}”` : `no “${w}”`)
    }
    if (/second person/i.test(g.tone ?? '')) {
      const before = out
      out = out.replace(/\bmost people\b/gi, 'you').replace(/\bpeople\b/gi, 'you').replace(/\bone should\b/gi, 'you should')
      if (out !== before) out = out.replace(/\bthey\b/g, 'you').replace(/\bthem\b/g, 'you').replace(/\btheir\b/g, 'your')
      if (out !== before) changed.push('speaks to “you”')
    }
    out = cap(endLike(src, tidy(out)))
    note = changed.length ? `Your guidelines: ${changed.join(', ')}` : 'Already matches your guidelines'
  }
  return { after: out, note }
}

// ---- the draft's Markdown -------------------------------------------------------------------------------------------
// the plain text a reader sees, with each character's place in the Markdown: **, *, _, ` and a link's [ and ](url) are
// skipped (the renderer hides them)
export function plainMap(md) {
  const s = String(md ?? '')
  let plain = ''
  const at = []
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === ']' && s[i + 1] === '(') { const close = s.indexOf(')', i); if (close > 0) { i = close; continue } }
    if (c === '*' || c === '`' || c === '[') continue
    if (c === '#' && (i === 0 || s[i - 1] === '\n')) { while (s[i] === '#' || s[i] === ' ') i++; i--; continue }
    plain += c
    at.push(i)
  }
  return { plain, at }
}
// the quote's place in the Markdown: [start, end) or null. occurrence: the n-th time it appears (capped at the last)
export function findInMarkdown(md, quote, occurrence = 0) {
  const { plain, at } = plainMap(md)
  const q = String(quote ?? '').replace(/\s+/g, ' ').trim()
  if (!q) return null
  const re = new RegExp(q.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'g')
  const hits = [...plain.matchAll(re)]
  if (!hits.length) return null
  const h = hits[Math.min(Math.max(0, occurrence), hits.length - 1)]
  return { start: at[h.index], end: at[h.index + h[0].length - 1] + 1 }
}
// Bold / Italic toggle (a span already wrapped is unwrapped), Link wraps it as [text](href) (http and https only)
export function applyMark(md, quote, occurrence, mark, href) {
  const pos = findInMarkdown(md, quote, occurrence)
  if (!pos) return null
  const s = String(md)
  const inner = s.slice(pos.start, pos.end)
  const before = s.slice(0, pos.start), after = s.slice(pos.end)
  if (mark === 'bold' || mark === 'italic') {
    const m = mark === 'bold' ? '**' : '*'
    const wrapped = before.endsWith(m) && after.startsWith(m) && (mark === 'bold' || (!before.endsWith('**') && !after.startsWith('**')))
    if (wrapped) return before.slice(0, -m.length) + inner + after.slice(m.length)
    return `${before}${m}${inner}${m}${after}`
  }
  if (mark === 'link') {
    const url = safeUrl(href)
    if (!url) return null
    return `${before}[${inner.replace(/[[\]]/g, '')}](${url})${after}`
  }
  return null
}
export function safeUrl(href) {
  let s = String(href ?? '').trim()
  if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`
  try { const u = new URL(s); return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.') ? u.href : null } catch { return null }
}
export function replaceText(md, quote, occurrence, next) {
  const pos = findInMarkdown(md, quote, occurrence)
  if (!pos) return null
  return String(md).slice(0, pos.start) + next + String(md).slice(pos.end)
}
// a word-level diff for the suggestion: [{ t: 'same' | 'del' | 'add', v }]
export function diffWords(a, b) {
  const A = String(a ?? '').split(/(\s+)/), B = String(b ?? '').split(/(\s+)/)
  const n = A.length, m = B.length
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out = []
  const push = (t, v) => { if (out.length && out.at(-1).t === t) out.at(-1).v += v; else out.push({ t, v }) }
  let i = 0, j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) { push('same', A[i]); i++; j++ } else if (L[i + 1][j] >= L[i][j + 1]) push('del', A[i++]); else push('add', B[j++])
  }
  while (i < n) push('del', A[i++])
  while (j < m) push('add', B[j++])
  // a replaced word (or a change of case) is one replacement: the old word struck through, a space, the new word. Never
  // glue deleted and inserted text together ("aA", "gentlemild")
  const spaced = []
  for (const p of out) {
    const prev = spaced.at(-1)
    if (prev && ((prev.t === 'del' && p.t === 'add') || (prev.t === 'add' && p.t === 'del')) && !/\s$/.test(prev.v) && !/^\s/.test(p.v)) spaced.push({ t: 'gap', v: ' ' })
    spaced.push(p)
  }
  return spaced
}
// the suggestion as a reader sees it in the card: struck words, then the new ones (for tests and screen readers)
export const diffReading = (parts) => parts.map((p) => (p.t === 'del' ? `[-${p.v}-]` : p.t === 'add' ? `{+${p.v}+}` : p.v)).join('')
