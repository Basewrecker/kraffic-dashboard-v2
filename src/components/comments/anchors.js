// Comments: anchors in the page (DOM side). A page marks what can be commented on with anchorProps():
//   <td {...anchorProps('cell', 'bench.engine.cerave.gemini', 'CeraVe · Gemini · 10%')}>
//   <circle {...anchorProps('chart-point', 'report.history.score.you.2026-10-19', 'Dermasuri · 70 · Oct 19')} />
//   <p {...anchorProps('text', 'report.answer')}>   (text: any selection inside it is anchored to this key + the quote)
// The surface's root is itself a text anchor, so a selection anywhere in the content can be commented on.
// An anchor, as stored with a thread: { kind: 'text' | 'cell' | 'chart-point', key, quote, occurrence? }
import { findQuote, mapOffsets, occurrenceAt } from './logic'

export const anchorProps = (kind, key, label) => ({ 'data-ck': key, 'data-ck-kind': kind, ...(label ? { 'data-ck-label': label } : {}) })
const css = (s) => (window.CSS?.escape ? window.CSS.escape(s) : s.replace(/"/g, '\\"'))
const find = (root, key) => (root.getAttribute('data-ck') === key ? root : root.querySelector(`[data-ck="${css(key)}"]`))

// the text nodes under an element, in order (skipping hidden ones and the comments layer's own nodes)
function textNodes(el) {
  const out = []
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('[data-cm-ignore],[aria-hidden="true"]:not(svg *)') || !n.nodeValue ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  })
  while (walk.nextNode()) out.push(walk.currentNode)
  return out
}

// an anchor → what's on the page: { el, range (text), rects (viewport) } or null when it isn't there any more
export function resolveAnchor(root, anchor) {
  if (!root || !anchor) return null
  const el = find(root, anchor.key)
  if (!el) return null
  if (anchor.kind !== 'text') {
    const r = el.getBoundingClientRect()
    if (!r.width && !r.height) return null
    return { el, rects: [r], box: r }
  }
  const nodes = textNodes(el)
  const text = nodes.map((n) => n.nodeValue).join('')
  const hit = findQuote(text, anchor.quote, anchor.occurrence ?? 0)
  if (hit.start < 0) return null
  const m = mapOffsets(nodes.map((n) => n.nodeValue.length), hit.start, hit.end)
  if (!m) return null
  const range = document.createRange()
  range.setStart(nodes[m.start.node], m.start.offset)
  range.setEnd(nodes[m.end.node], m.end.offset)
  const rects = [...range.getClientRects()].filter((r) => r.width > 0)
  if (!rects.length) return null
  return { el, range, rects, box: range.getBoundingClientRect() }
}

// the current selection → an anchor (or null when it's empty or outside the root)
export function anchorFromSelection(root) {
  const sel = window.getSelection()
  if (!root || !sel || sel.isCollapsed || !sel.rangeCount) return null
  const range = sel.getRangeAt(0)
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null
  if (range.startContainer.parentElement?.closest('[data-cm-ignore]')) return null
  const quote = sel.toString().replace(/\s+/g, ' ').trim()
  if (!quote) return null
  const common = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement
  const host = common.closest('[data-ck]')
  const el = host && root.contains(host) ? host : root
  const kind = el.getAttribute('data-ck-kind') === 'cell' ? 'cell' : 'text'
  if (kind === 'cell') return { anchor: { kind, key: el.getAttribute('data-ck'), quote: el.getAttribute('data-ck-label') ?? quote }, rect: range.getBoundingClientRect() }
  // the quote's place among its repeats in the anchor element's text
  const nodes = textNodes(el)
  const pre = document.createRange()
  pre.setStart(el, 0)
  pre.setEnd(range.startContainer, range.startOffset)
  const before = nodes.filter((n) => pre.intersectsNode(n) && n !== range.startContainer).reduce((a, n) => a + n.nodeValue.length, 0)
    + (range.startContainer.nodeType === 3 ? range.startOffset : 0)
  const text = nodes.map((n) => n.nodeValue).join('')
  const capped = quote.length > 400 ? quote.slice(0, 400) : quote
  return { anchor: { kind: 'text', key: el.getAttribute('data-ck'), quote: capped, occurrence: occurrenceAt(text, capped, findStart(text, capped, before)) }, rect: range.getBoundingClientRect(), rects: [...range.getClientRects()] }
}
// the start of the quote's match closest to where the selection began
function findStart(text, quote, near) {
  let best = -1
  for (let i = 0; i < 50; i++) {
    const h = findQuote(text, quote, i)
    if (h.start < 0) break
    if (best < 0 || Math.abs(h.start - near) < Math.abs(best - near)) best = h.start
  }
  return best < 0 ? near : best
}

// a commentable cell or chart point under the pointer
export const pointTarget = (root, target) => {
  const el = target?.closest?.('[data-ck-kind="cell"],[data-ck-kind="chart-point"]')
  return el && root?.contains(el) ? el : null
}
export const anchorOfElement = (el) => ({ kind: el.getAttribute('data-ck-kind'), key: el.getAttribute('data-ck'), quote: el.getAttribute('data-ck-label') ?? el.textContent.trim().slice(0, 120) })
// a point inside any of the rects (viewport coordinates)
export const inRects = (rects, x, y, pad = 2) => rects.some((r) => x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad)
