// The comment box: "Comment or add others with @". Typing @ lists the workspace's team (↑ ↓ move, Enter or Tab picks,
// Esc closes the list); ⌘/Ctrl + Enter posts; Esc cancels. The text grows with what you write (up to 8 lines).
// onSubmit may return a promise (the save). While it runs the button reads "Saving…"; when it fails the text stays, the
// box says "Couldn’t save." and the button becomes Retry (the app's rule: an inline error with Retry on a failed save).
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { insertMention, matchMembers, mentionQuery } from './logic'
import { Avatar } from './parts'
import { useComments } from './CommentsProvider'

const btnBase = 'inline-flex h-8 items-center rounded-lg px-3 text-[13px] leading-[18px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus'
export const inkSm = `${btnBase} bg-ink text-on-ink hover:bg-ink-hover disabled:pointer-events-none disabled:opacity-40`
export const ghostSm = `${btnBase} text-stone-600 hover:bg-tint hover:text-stone-900`
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function Composer({ initial = '', initialPicked = [], placeholder = 'Comment or add others with @', submitLabel = 'Comment', onSubmit, onCancel, autoFocus = false, quiet = false, label = 'Comment', initialError = false }) {
  const { mentionable } = useComments()
  const [text, setText] = useState(initial)
  const [caret, setCaret] = useState(initial.length)
  const [picked, setPicked] = useState(initialPicked)
  const [hi, setHi] = useState(0)
  const [closedAt, setClosedAt] = useState(null) // Esc closed the list for the @ at this position
  const [focused, setFocused] = useState(autoFocus)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const ta = useRef(null)
  const id = useId()
  const q = mentionQuery(text, caret)
  const list = q && q.start !== closedAt ? matchMembers(mentionable, q.query) : null
  const open = !!list
  useEffect(() => setHi(0), [q?.query])
  useLayoutEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 8 * 20 + 16)}px`
  }, [text])
  useEffect(() => {
    if (!autoFocus || !ta.current) return
    ta.current.focus({ preventScroll: true })
    ta.current.setSelectionRange(initial.length, initial.length)
  }, [autoFocus]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (p) => {
    const r = insertMention(text, q, p)
    setText(r.text); setPicked((x) => [...x, p]); setCaret(r.caret)
    requestAnimationFrame(() => { ta.current?.focus(); ta.current?.setSelectionRange(r.caret, r.caret) })
  }
  // the text is cleared only once the save has gone through
  const submit = () => {
    if (!text.trim() || busy) return
    setBusy(true); setError(false)
    Promise.resolve().then(() => onSubmit(text, picked)).then(
      () => { if (alive.current) { setBusy(false); setText(''); setPicked([]); setCaret(0) } },
      () => { if (alive.current) { setBusy(false); setError(true) } },
    )
  }
  const onKeyDown = (e) => {
    if (open && list.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => (h + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length); return }
      if ((e.key === 'Enter' && !e.metaKey && !e.ctrlKey) || e.key === 'Tab') { e.preventDefault(); pick(list[hi]); return }
    }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation()
      if (open) setClosedAt(q.start)
      else { setText(''); setError(false); onCancel?.(); ta.current?.blur() }
      return
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit() }
  }
  const sync = (e) => setCaret(e.target.selectionStart ?? e.target.value.length)
  const showButtons = !quiet || focused || text.trim() || error
  return (
    <div className="relative" data-cm-ignore>
      <textarea ref={ta} value={text} rows={1} placeholder={placeholder} aria-label={label} aria-invalid={error || undefined} readOnly={busy}
        role="combobox" aria-expanded={open} aria-autocomplete="list" aria-controls={`${id}-people`} aria-activedescendant={open && list.length ? `${id}-p${hi}` : undefined}
        onChange={(e) => { setText(e.target.value); setError(false); sync(e) }} onSelect={sync} onKeyDown={onKeyDown} onKeyUp={sync} onClick={sync}
        onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 120)}
        className="block w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-[14px] leading-5 text-stone-900 outline-none transition-colors duration-150 placeholder:text-stone-500 hover:border-[var(--color-line-strong)] focus:border-[var(--color-line-strong)] focus-visible:ring-2 focus-visible:ring-focus aria-invalid:border-negative aria-invalid:hover:border-negative aria-invalid:focus:border-negative" />
      {open && (
        <ul id={`${id}-people`} role="listbox" aria-label="Team members"
          className="cm-pop absolute left-0 right-0 top-full z-40 mt-1 rounded-lg border border-line bg-raised p-1 shadow-md">
          {list.length ? list.map((p, i) => (
            <li key={p.id} id={`${id}-p${i}`} role="option" aria-selected={i === hi}
              onMouseDown={(e) => { e.preventDefault(); pick(p) }} onMouseEnter={() => setHi(i)}
              className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 ${i === hi ? 'bg-tint' : ''}`}>
              <Avatar person={p} size={24} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] leading-[18px] font-medium text-stone-900">{p.name}</span>
                <span className="block truncate text-[12px] leading-4 text-stone-500">{p.status === 'pending' ? `${p.email} · invite pending, email only` : p.email}</span>
              </span>
            </li>
          )) : <li role="option" aria-selected="false" aria-disabled="true" className="px-2 py-2 text-[13px] leading-[18px] text-stone-500">No one on your team matches “{q.query}”</li>}
        </ul>
      )}
      {showButtons && (
        <div className="mt-2 flex items-center justify-end gap-1.5">
          {error && <p role="alert" data-cm-save-error className="mr-auto min-w-0 text-[12px] leading-4 font-medium text-negative">Couldn’t save.</p>}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setText(''); setPicked([]); setError(false); onCancel?.() }} className={ghostSm}>Cancel</button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit} disabled={!text.trim() || busy} title={`${error ? 'Retry' : submitLabel} (${mac ? '⌘' : 'Ctrl'} Enter)`} className={inkSm}>{busy ? 'Saving…' : error ? 'Retry' : submitLabel}</button>
        </div>
      )}
    </div>
  )
}
