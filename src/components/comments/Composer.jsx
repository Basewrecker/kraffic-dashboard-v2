// The comment box (owner, 2026-12-03: "one input, auto-growing, with small icon buttons on the right"): one rounded
// field with the text and, at its right, @ (mention someone) and the send arrow. Enter sends, Shift + Enter starts a
// new line, Esc closes. On a touch keyboard Enter is a new line and the arrow sends. Typing @ lists the workspace's
// team (↑ ↓ move, Enter or Tab picks, Esc closes the list). The text grows with what you write (up to 8 lines).
// onSubmit may return a promise (the save). While it runs the arrow spins; when it fails the text stays, the box says
// "Couldn’t save." and the arrow sends again (the app's rule: an inline error with a retry on a failed save).
// onText(text): told what is typed (the popover keeps a typed draft open). cancel: an ✕ beside the arrow (an edit).
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUp, AtSign, Loader2, X } from 'lucide-react'
import { insertMention, matchMembers, mentionQuery } from './logic'
import { Avatar } from './parts'
import { useComments } from './CommentsProvider'

const btnBase = 'inline-flex h-8 items-center rounded-lg px-3 text-[13px] leading-[18px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus'
export const inkSm = `${btnBase} bg-ink text-on-ink hover:bg-ink-hover disabled:pointer-events-none disabled:opacity-40`
export const ghostSm = `${btnBase} text-stone-600 hover:bg-tint hover:text-stone-900`
const touch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const mini = 'grid h-7 w-7 shrink-0 place-items-center rounded-md outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus'

export default function Composer({ initial = '', initialPicked = [], placeholder = 'Add a comment', submitLabel = 'Send', onSubmit, onCancel, onText, autoFocus = false, cancel = false, label = 'Comment', initialError = false }) {
  const { mentionable } = useComments()
  const [text, setText] = useState(initial)
  const [caret, setCaret] = useState(initial.length)
  const [picked, setPicked] = useState(initialPicked)
  const [hi, setHi] = useState(0)
  const [closedAt, setClosedAt] = useState(null) // Esc closed the list for the @ at this position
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
  useEffect(() => { onText?.(text) }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 8 * 20)}px`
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
      e.preventDefault(); e.stopPropagation(); e.nativeEvent?.stopImmediatePropagation?.()
      if (open) setClosedAt(q.start)
      else { setText(''); setError(false); onCancel?.(); ta.current?.blur() }
      return
    }
    // Enter sends (⌘/Ctrl + Enter too); Shift + Enter, and Enter on a touch keyboard, start a new line
    if (e.key === 'Enter' && !e.nativeEvent?.isComposing && (e.metaKey || e.ctrlKey || (!e.shiftKey && !touch()))) { e.preventDefault(); submit() }
  }
  const sync = (e) => setCaret(e.target.selectionStart ?? e.target.value.length)
  // the @ button: starts a mention at the caret (a space first when it would touch a word)
  const at = () => {
    const el = ta.current
    const i = el?.selectionStart ?? text.length
    const add = `${i > 0 && !/\s/.test(text[i - 1]) ? ' ' : ''}@`
    const next = text.slice(0, i) + add + text.slice(i)
    setText(next); setCaret(i + add.length); setClosedAt(null)
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(i + add.length, i + add.length) })
  }
  const can = !!text.trim() && !busy
  return (
    <div className="relative" data-cm-ignore data-cm-composer>
      <div className={`flex items-end gap-0.5 rounded-xl border bg-surface py-1 pl-3 pr-1 transition-colors duration-150 focus-within:border-[var(--color-line-strong)] focus-within:ring-2 focus-within:ring-focus ${error ? 'border-negative' : 'border-line hover:border-[var(--color-line-strong)]'}`}>
        <textarea ref={ta} value={text} rows={1} placeholder={placeholder} aria-label={label} aria-invalid={error || undefined} readOnly={busy}
          role="combobox" aria-expanded={open} aria-autocomplete="list" aria-controls={`${id}-people`} aria-activedescendant={open && list.length ? `${id}-p${hi}` : undefined}
          onChange={(e) => { setText(e.target.value); setError(false); sync(e) }} onSelect={sync} onKeyDown={onKeyDown} onKeyUp={sync} onClick={sync}
          className="my-1 block min-w-0 flex-1 resize-none bg-transparent text-[14px] leading-5 text-stone-900 outline-none placeholder:text-stone-500" />
        {mentionable.length > 0 && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={at} aria-label="Mention someone" title="Mention someone (@)" className={`${mini} text-stone-500 hover:bg-tint hover:text-stone-900`}><AtSign size={15} aria-hidden /></button>}
        {cancel && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setText(''); setPicked([]); setError(false); onCancel?.() }} aria-label="Cancel" title="Cancel (Esc)" className={`${mini} text-stone-500 hover:bg-tint hover:text-stone-900`}><X size={15} aria-hidden /></button>}
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit} disabled={!can} data-cm-send
          aria-label={busy ? 'Saving' : error ? `${submitLabel} again` : submitLabel} title={`${error ? 'Try again' : submitLabel} (Enter)`}
          className={`${mini} ${can || busy ? 'bg-ink text-on-ink hover:bg-ink-hover' : 'text-stone-400'} disabled:pointer-events-none`}>
          {busy ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ArrowUp size={15} strokeWidth={2.25} aria-hidden />}
        </button>
      </div>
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
      {error && <p role="alert" data-cm-save-error className="mt-1.5 text-[12px] leading-4 font-medium text-negative">Couldn’t save. Your words are kept: send again.</p>}
    </div>
  )
}
