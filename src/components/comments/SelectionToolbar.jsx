// The floating selection toolbar (owner, 2026-12-02, after UI Stacks' "Floating toolbar", rebuilt with our tokens).
// Select text (or point at / click a commentable cell or chart point): a small bar appears just above the selection and
// follows it while the page scrolls. Read-only pages: Copy | Comment | Ask AI ("Explain this", "Why did this change?").
// The content draft (editable): Bold · Italic · Link | Comment | Ask AI (Rewrite, Shorten, Make it clearer, Match brand
// guidelines). Ask AI is the one accent button; the live selection is the soft blue.
// Comments (owner, 2026-12-03): from 768px a selection opens the comment popover itself, right under it
// (CommentPopover.jsx), and a click on a cell or chart point does the same, so the bar has no Comment button there and
// shows only when it has something else to offer (format, Ask AI). Narrower: the bar keeps Copy | Comment, and Comment
// opens the box in the Comments sheet.
// Keyboard: Tab from a selection moves into the bar; ← → move between buttons; Enter acts; Esc closes (a menu first).
// ⌘/Ctrl + B / I format the draft; ⌘/Ctrl + Alt + M comments.
// The bar's size and surface are the menus' (ActionMenu): 32px buttons in a 4px-padded rounded-lg raised box.
// A page that passes no `ai` adapter has no Ask AI at all: the bar is Copy | Comment (no second separator, no button, no
// ?ask= state). No new threads (cm.canStart false: read only, reply-and-resolve only, an older version): no Comment button and no ⌘/Ctrl + Alt + M either, so the bar is Copy.
// ?select=<quote> | cell:<key> | text:<key>|<quote> opens it on load; &ask=menu|explain|why|rewrite|shorten|clearer|brand|link
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bold, Check, Copy, Italic, Link2, MessageSquarePlus, Sparkles, X } from 'lucide-react'
import { useComments } from './CommentsProvider'
import { anchorFromSelection, anchorOfElement, pointTarget, resolveAnchor } from './anchors'
import { EDIT_ACTIONS, READ_ACTIONS, diffWords, explainAnswer, safeUrl, suggest, whyAnswer } from './ai'
import { ghostSm, inkSm } from './Composer'

const GAP = 8
const btn = 'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-[13px] leading-[18px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus'
const plain = `${btn} px-2 text-stone-700 hover:bg-tint hover:text-stone-900`
const icon = `${btn} w-8 text-stone-700 hover:bg-tint hover:text-stone-900`
const accent = `${btn} px-2.5 bg-[var(--ai)] text-[var(--ai-fg)] hover:bg-[var(--ai-hover)] aria-expanded:bg-[var(--ai-hover)]`
const Sep = () => <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-[var(--color-line)]" />
const KINDS = { menu: 1, explain: 1, why: 1, rewrite: 1, shorten: 1, clearer: 1, brand: 1, link: 1 }

export default function SelectionToolbar({ rootRef }) {
  const cm = useComments()
  const edit = cm.ai?.variant === 'edit'
  const hasAi = !!cm.ai
  const canComment = cm.canStart
  // the popover comes with the selection (wide): the bar is for what else can be done, and is left out when that is nothing
  const inline = canComment && cm.wide
  const showBar = edit || hasAi || !cm.wide
  const [cand, setCand] = useState(null) // { anchor, range?, el?, from: 'select' | 'hover' | 'click' | 'url' }
  const [mode, setMode] = useState('bar') // bar · menu · link · answer · suggest
  const [result, setResult] = useState(null)
  const [, setTick] = useState(0)
  const bar = useRef(null)
  const card = useRef(null)
  const hideT = useRef(0)
  const live = useRef(null)
  live.current = { cand, mode }
  const close = () => { setCand(null); setMode('bar'); setResult(null); paintLive(null) }

  // the selection → a candidate; a collapsed selection closes the bar (unless a menu, field or card is open)
  useEffect(() => {
    let t = 0
    let down = false // the mouse is still dragging the selection out: wait for it to be let go
    const onSel = () => {
      clearTimeout(t)
      if (down) return
      t = setTimeout(() => {
        const s = anchorFromSelection(rootRef.current)
        const { mode: m, cand: c } = live.current
        const f = fns.current
        const inPop = !!document.activeElement?.closest?.('[data-cm-popover]')
        if (s) {
          const r = window.getSelection().getRangeAt(0).cloneRange()
          if (c?.from === 'select' && m !== 'bar' && sameAnchor(c.anchor, s.anchor)) return
          setCand({ anchor: s.anchor, range: r, from: 'select' }); setMode('bar'); setResult(null)
          // the comment popover opens with the selection, without taking the keyboard; a comment being typed stays
          if (f.inline && !f.dirty.current && !sameAnchor(f.draft?.anchor, s.anchor)) f.startDraft(s.anchor, { focus: false, live: true })
        } else {
          if (c && m === 'bar' && c.from !== 'hover' && !bar.current?.contains(document.activeElement)) close()
          // the selection is gone and its popover was never clicked into: it goes too
          if (f.draft?.live && !f.dirty.current && !inPop) f.cancelDraft()
        }
      }, 160)
    }
    const onPointer = (e) => { down = e.type === 'pointerdown' && !e.target.closest?.('[data-cm-popover], [data-cm-keep]'); if (e.type !== 'pointerdown') onSel() }
    const onKey = (e) => {
      const { cand: c, mode: m } = live.current
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.altKey && e.code === 'KeyM') { const a = fns.current.canComment ? anchorFromSelection(rootRef.current) : null; if (a) { e.preventDefault(); fns.current.comment(a.anchor, true) } return }
      if (edit && mod && !e.altKey && (e.key === 'b' || e.key === 'i')) {
        const a = anchorFromSelection(rootRef.current)
        if (a) { e.preventDefault(); fns.current.format(a.anchor, e.key === 'b' ? 'bold' : 'italic') }
        return
      }
      if (e.key === 'Escape' && c) {
        if (m === 'menu' || m === 'link') { e.preventDefault(); setMode('bar'); bar.current?.querySelector('[data-ask], [data-link]')?.focus(); return }
        e.preventDefault(); close()
        return
      }
      if (e.key === 'Tab' && !e.shiftKey && c && m === 'bar' && bar.current && !bar.current.contains(document.activeElement) && !window.getSelection()?.isCollapsed) {
        e.preventDefault(); bar.current.querySelector('button')?.focus()
      }
    }
    // click away: anywhere outside the bar, the card and the selection
    const onDown = (e) => {
      const { cand: c } = live.current
      if (!c || bar.current?.contains(e.target) || card.current?.contains(e.target) || e.target.closest?.('[data-cm-keep]')) return
      if (live.current.mode !== 'bar') close()
    }
    // heard first, so a dialog the page sits in doesn't also close on this Esc (menus and fields take their own)
    const onEsc = (e) => { const { cand: c, mode: m } = live.current; if (e.key === 'Escape' && c && m !== 'menu' && m !== 'link') { e.preventDefault(); close() } }
    document.addEventListener('keydown', onEsc, true)
    const follow = () => setTick((x) => x + 1)
    document.addEventListener('selectionchange', onSel)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('pointerup', onPointer, true)
    document.addEventListener('pointercancel', onPointer, true)
    window.addEventListener('scroll', follow, true)
    window.addEventListener('resize', follow)
    return () => { clearTimeout(t); document.removeEventListener('keydown', onEsc, true); document.removeEventListener('selectionchange', onSel); document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('pointerdown', onPointer, true); document.removeEventListener('pointerup', onPointer, true); document.removeEventListener('pointercancel', onPointer, true); window.removeEventListener('scroll', follow, true); window.removeEventListener('resize', follow) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // a commentable cell or chart point: pointing at it (or clicking it) opens the read-only bar on it
  useEffect(() => {
    const r = rootRef.current
    if (!r || edit) return undefined
    const over = (e) => {
      if (!window.getSelection()?.isCollapsed || (live.current.cand && live.current.mode !== 'bar')) return
      const el = pointTarget(r, e.target)
      if (!el) return
      clearTimeout(hideT.current)
      if (live.current.cand?.el !== el) setCand({ anchor: anchorOfElement(el), el, from: 'hover' })
    }
    const out = (e) => {
      const el = pointTarget(r, e.target)
      if (!el || pointTarget(r, e.relatedTarget) === el) return
      clearTimeout(hideT.current)
      hideT.current = setTimeout(() => { const { cand: c, mode: m } = live.current; if (c?.from === 'hover' && m === 'bar' && !bar.current?.matches(':hover,:focus-within')) close() }, 350)
    }
    const click = (e) => {
      const el = pointTarget(r, e.target)
      if (!el || cm.here.some((t) => t.status !== 'resolved' && t.anchor.key === el.getAttribute('data-ck'))) return
      // a click on a cell or chart point with no thread yet: the comment popover (wide), else the bar
      if (fns.current.inline) { if (!fns.current.dirty.current) fns.current.comment(anchorOfElement(el)) } else setCand({ anchor: anchorOfElement(el), el, from: 'click' })
    }
    r.addEventListener('pointerover', over)
    r.addEventListener('pointerout', out)
    r.addEventListener('click', click)
    return () => { r.removeEventListener('pointerover', over); r.removeEventListener('pointerout', out); r.removeEventListener('click', click) }
  }, [rootRef, edit, cm.here])

  // ?select= / &ask=: open a state on load (the states index and the screenshots)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const sel = q.get('select')
    if (!sel) return undefined
    const t = setTimeout(() => {
      const root = rootRef.current
      if (!root) return
      const [kind, rest] = /^(cell|point|text):/.test(sel) ? [sel.slice(0, sel.indexOf(':')), sel.slice(sel.indexOf(':') + 1)] : ['text', `|${sel}`]
      let anchor
      if (kind === 'cell' || kind === 'point') {
        const el = root.querySelector(`[data-ck="${CSS.escape(rest)}"]`)
        if (!el) return
        el.scrollIntoView({ block: 'center' })
        anchor = anchorOfElement(el)
        setCand({ anchor, el, from: 'url' })
      } else {
        const [key, quote] = rest.split('|')
        anchor = { kind: 'text', key: key || root.getAttribute('data-ck') || '', quote, occurrence: 0 }
        if (!key) { const host = [...root.querySelectorAll('[data-ck]')].reverse().find((x) => x.textContent.includes(quote)); anchor.key = host?.getAttribute('data-ck') ?? anchor.key }
        const hit = resolveAnchor(root, anchor)
        if (!hit?.range) return
        hit.range.startContainer.parentElement?.scrollIntoView({ block: 'center' })
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(hit.range)
        setCand({ anchor, range: hit.range.cloneRange(), from: 'url' })
      }
      const ask = q.get('ask')
      if (ask && KINDS[ask] && (fns.current.hasAi || (ask === 'link' && fns.current.edit))) setTimeout(() => fns.current.act(ask, anchor), 150)
    }, 1600)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // start a comment and put the keyboard in its box. keep: the selection stays (the shortcut on a selection whose
  // popover is already open)
  const comment = (anchor, keep = false) => { if (!canComment) return; if (!keep || !cm.wide) window.getSelection()?.removeAllRanges(); close(); cm.startDraft(anchor) }
  const format = (anchor, mark, href) => {
    const ok = cm.ai?.format?.(anchor, mark, href)
    if (!ok) cm.toast(mark === 'link' ? 'Couldn’t add the link here' : 'Couldn’t format this selection')
    window.getSelection()?.removeAllRanges(); close()
  }
  const act = (id, anchor = cand?.anchor) => {
    if (!anchor) return
    if (id === 'menu') { setMode('menu'); return }
    if (id === 'link') { setMode('link'); return }
    if (!hasAi) return
    if (id === 'explain' || id === 'why') {
      const fact = cm.ai?.fact?.(anchor) ?? null
      setResult({ id, ...(id === 'explain' ? explainAnswer(fact) : whyAnswer(fact)) }); setMode('answer'); return
    }
    const text = anchor.quote
    const s = cm.ai?.suggest ? cm.ai.suggest(id, text) : suggest(id, text)
    setResult({ id, label: EDIT_ACTIONS.find((x) => x.id === id)?.label, before: text, ...s }); setMode('suggest')
  }
  const fns = useRef({})
  fns.current = { comment, format, act, hasAi, edit, canComment, inline, draft: cm.draft, dirty: cm.dirty, startDraft: cm.startDraft, cancelDraft: cm.cancelDraft }
  const copy = () => {
    const text = cand.range ? cand.range.toString() : cand.anchor.quote
    try { navigator.clipboard?.writeText(text) } catch { /* no clipboard */ }
    cm.toast('Copied'); close()
  }
  const accept = () => {
    const r = result
    const undo = cm.ai?.apply?.(cand.anchor, r.after)
    close()
    cm.toast(undo ? `${r.label}: applied` : 'Couldn’t apply it here', undo ? { action: { label: 'Undo', onClick: undo } } : {})
  }
  const discard = () => {
    const keep = { cand, result }
    close()
    cm.toast('Suggestion discarded', { action: { label: 'Undo', onClick: () => { setCand(keep.cand); setResult(keep.result); setMode('suggest') } } })
  }

  // where it goes: centred over the selection (or the cell / point), 8px above; under it when there's no room above
  const rect = cand ? (cand.range ? cand.range.getBoundingClientRect() : cand.el?.isConnected ? cand.el.getBoundingClientRect() : null) : null
  useEffect(() => { paintLive(cand?.range && mode !== 'bar' ? cand.range : null, mode === 'suggest') }, [cand, mode])
  useEffect(() => () => paintLive(null), [])
  useEffect(() => { if (mode === 'answer' || mode === 'suggest') card.current?.focus({ preventScroll: true }) }, [mode])
  const [size, setSize] = useState({ w: 0, h: 40 })
  useLayoutEffect(() => {
    const el = bar.current
    if (el && (el.offsetWidth !== size.w || el.offsetHeight !== size.h)) setSize({ w: el.offsetWidth, h: el.offsetHeight })
  })
  if (!cand || !rect || (!rect.width && !rect.height)) return null
  const vw = window.innerWidth, vh = window.innerHeight
  const cx = rect.left + rect.width / 2
  const above = rect.top - size.h - GAP >= 8
  const x = Math.round(Math.min(vw - size.w - 8, Math.max(8, cx - size.w / 2)))
  const y = Math.round(above ? rect.top - size.h - GAP : rect.bottom + GAP)
  const offscreen = rect.bottom < 0 || rect.top > vh
  const CW = Math.min(360, vw - 16)
  const cardX = Math.round(Math.min(vw - CW - 8, Math.max(8, cx - CW / 2)))
  const cardY = Math.round(rect.bottom + GAP)
  const actions = edit ? EDIT_ACTIONS : READ_ACTIONS
  const onBarKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    const els = [...bar.current.querySelectorAll(':scope > [data-bar] > button')]
    if (!step && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const i = els.indexOf(document.activeElement)
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? els.length - 1 : (i + step + els.length) % els.length
    els[n]?.focus()
  }
  if (offscreen) return null
  return createPortal(
    <>
      {/* a cell or chart point being acted on: the soft accent with a ring (text has the selection itself) */}
      {!cand.range && <span aria-hidden className={`pointer-events-none fixed z-[74] ${cand.anchor.kind === 'chart-point' ? 'rounded-full' : 'rounded-[10px]'} bg-[var(--cm-sel)] ring-2 ring-[var(--cm-sel-ring)]`}
        style={{ left: rect.left - 3, top: rect.top - 3, width: rect.width + 6, height: rect.height + 6 }} />}
      {showBar && (mode === 'bar' || mode === 'menu' || mode === 'link') && (
        <div ref={bar} data-cm-keep data-cm-toolbar onMouseDown={(e) => { if (e.target.tagName !== 'INPUT') e.preventDefault() }}
          onMouseEnter={() => clearTimeout(hideT.current)}
          className="cm-pop fixed z-[75] rounded-lg border border-line bg-raised p-1 shadow-md" style={{ left: x, top: y }}>
          {mode === 'link' ? <LinkField onApply={(href) => format(cand.anchor, 'link', href)} onCancel={() => setMode('bar')} /> : (
            <div data-bar role="toolbar" aria-label={[edit ? 'Format' : 'Copy', canComment && !inline && 'comment', hasAi && 'ask AI'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' or $1')} onKeyDown={onBarKey} className="flex items-center gap-0.5">
              {edit ? (
                <>
                  <button type="button" onClick={() => format(cand.anchor, 'bold')} aria-label="Bold" title="Bold (⌘B)" className={icon} tabIndex={0}><Bold size={15} strokeWidth={2.25} aria-hidden /></button>
                  <button type="button" onClick={() => format(cand.anchor, 'italic')} aria-label="Italic" title="Italic (⌘I)" className={icon} tabIndex={-1}><Italic size={15} aria-hidden /></button>
                  <button type="button" data-link onClick={() => act('link')} aria-label="Link" title="Link" className={icon} tabIndex={-1}><Link2 size={15} aria-hidden /></button>
                </>
              ) : <button type="button" onClick={copy} className={plain} tabIndex={0}><Copy size={14} aria-hidden />Copy</button>}
              {canComment && !inline && <><Sep /><button type="button" onClick={() => comment(cand.anchor)} className={plain} tabIndex={-1} title="Comment (⌘⌥M)"><MessageSquarePlus size={15} aria-hidden />Comment</button></>}
              {hasAi && <><Sep /><button type="button" data-ask onClick={() => setMode(mode === 'menu' ? 'bar' : 'menu')} aria-haspopup="menu" aria-expanded={mode === 'menu'} className={accent} tabIndex={-1}><Sparkles size={14} aria-hidden />Ask AI</button></>}
            </div>
          )}
          {mode === 'menu' && hasAi && <AskMenu items={actions} above={above ? rect.top - size.h - GAP - 180 > 8 : false} onPick={(id) => act(id)} onClose={() => { setMode('bar'); bar.current?.querySelector('[data-ask]')?.focus() }} />}
        </div>
      )}
      {(mode === 'answer' || mode === 'suggest') && result && (
        <div ref={card} data-cm-keep role="dialog" tabIndex={-1} aria-label={`Ask AI: ${result.title ?? result.label}`}
          className="cm-pop fixed z-[75] rounded-xl border border-line bg-raised p-3.5 shadow-md outline-none" style={{ left: cardX, top: Math.min(cardY, vh - 220), width: CW }}>
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[var(--ai-soft)] text-[var(--ai-ink)]"><Sparkles size={13} aria-hidden /></span>
            <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px] font-semibold text-stone-900">{result.title ?? result.label}</span>
            <button type="button" onClick={mode === 'suggest' ? discard : close} aria-label="Close" className="-mr-1 grid h-7 w-7 place-items-center rounded-md text-stone-500 outline-none hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus"><X size={15} aria-hidden /></button>
          </div>
          {mode === 'answer' ? (
            <>
              <p className="mt-2 text-[14px] leading-5 text-stone-800 [text-wrap:pretty]">{result.body}</p>
              {result.basis && <p className="mt-2 text-[12px] leading-4 text-stone-500">{result.basis}</p>}
              <div className="mt-3 flex items-center gap-1.5">
                {canComment && <button type="button" onClick={() => comment(cand.anchor)} className={`${ghostSm} -ml-2 gap-1.5`}><MessageSquarePlus size={14} aria-hidden />Comment on this</button>}
                <span className="flex-1" />
                <button type="button" onClick={() => { try { navigator.clipboard?.writeText(result.body) } catch { /* no clipboard */ } cm.toast('Answer copied') }} className={`${ghostSm} gap-1.5`}><Copy size={13} aria-hidden />Copy</button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-[14px] leading-[22px] text-stone-800" aria-label={`Suggested: ${result.after}`}>
                {diffWords(result.before, result.after).map((p, i) => (p.t === 'same' || p.t === 'gap' ? <span key={i}>{p.v}</span>
                  : p.t === 'del' ? <del key={i} className="text-stone-500 decoration-[var(--color-stone-500)]">{p.v}</del>
                    : <ins key={i} className="rounded-[3px] bg-[var(--ai-soft)] px-0.5 text-stone-900 no-underline">{p.v}</ins>))}
              </p>
              {result.note && <p className="mt-2 text-[12px] leading-4 text-stone-500">{result.note}</p>}
              <div className="mt-3 flex items-center justify-end gap-1.5">
                <button type="button" onClick={discard} className={ghostSm}>Discard</button>
                <button type="button" onClick={accept} disabled={result.after === result.before} className={`${inkSm} gap-1.5`}><Check size={14} aria-hidden />Accept</button>
              </div>
            </>
          )}
        </div>
      )}
    </>,
    document.body,
  )
}

function AskMenu({ items, above, onPick, onClose }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.querySelector('[role=menuitem]')?.focus() }, [])
  const onKey = (e) => {
    const els = [...ref.current.querySelectorAll('[role=menuitem]')]
    const i = els.indexOf(document.activeElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus() }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() }
    else if (e.key === 'Tab') onClose()
  }
  return (
    <div ref={ref} role="menu" aria-label="Ask AI" onKeyDown={onKey}
      className={`cm-pop absolute right-0 z-10 w-56 rounded-lg border border-line bg-raised p-1 shadow-md ${above ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}>
      <div className="flex items-center gap-1.5 px-2 pb-1 pt-1.5 text-[12px] leading-4 font-medium text-stone-500"><Sparkles size={12} className="text-[var(--ai-ink)]" aria-hidden />Ask AI</div>
      {items.map((it) => (
        <button key={it.id} type="button" role="menuitem" onClick={() => onPick(it.id)}
          className="flex h-8 w-full items-center rounded-md px-2 text-left text-[13px] leading-[18px] text-stone-900 outline-none transition-colors duration-150 hover:bg-tint focus-visible:bg-tint">{it.label}</button>
      ))}
    </div>
  )
}

function LinkField({ onApply, onCancel }) {
  const [v, setV] = useState('')
  const [bad, setBad] = useState(false)
  const apply = () => { if (safeUrl(v)) onApply(v); else setBad(true) }
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1">
        <Link2 size={15} className="ml-1.5 shrink-0 text-stone-500" aria-hidden />
        <input autoFocus type="url" value={v} onChange={(e) => { setV(e.target.value); setBad(false) }} placeholder="Paste or type a link" aria-label="Link address" aria-invalid={bad}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply() } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() } }}
          className="h-8 w-56 rounded-md bg-transparent px-1.5 text-[13px] leading-[18px] text-stone-900 outline-none placeholder:text-stone-500" />
        <button type="button" onClick={apply} disabled={!v.trim()} className={inkSm}>Apply</button>
        <button type="button" onClick={onCancel} aria-label="Cancel" className="grid h-8 w-8 place-items-center rounded-md text-stone-500 outline-none hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus"><X size={15} aria-hidden /></button>
      </div>
      {bad && <p role="alert" className="px-2 pb-1 pt-0.5 text-[12px] leading-4 text-negative">Use a web address, like https://dermasuri.com/page</p>}
    </div>
  )
}

const sameAnchor = (a, b) => a && b && a.key === b.key && a.quote === b.quote
// the live selection, once focus has moved into a menu, a field or a card: the soft accent (and, for a suggestion, the
// text it would replace struck through)
function paintLive(range, struck = false) {
  const H = window.Highlight
  if (!H || !window.CSS?.highlights) return
  window.CSS.highlights.delete('cm-live'); window.CSS.highlights.delete('cm-del')
  if (range) window.CSS.highlights.set(struck ? 'cm-del' : 'cm-live', new H(range))
}
