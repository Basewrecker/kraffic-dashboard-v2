import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'

// A trigger button + a small menu of actions (the ⋯ on /audit, Export ▾ on /structured-data).
// items: [{ label, onClick, checked?, danger? }] (danger: a destructive action, in the negative colour; checked: a choice, ticked when it's the current one; the first ticked item
// gets focus). heading: a small title over the items. ↓/↑ move, Esc closes and refocuses the trigger, click-outside closes.
// side: 'bottom' (default) or 'top' (opens upward, e.g. from a footer at a panel's bottom edge)
// floating: the menu is drawn over the page (fixed, in a portal) so a scrolling or clipped parent can't cut it off; it
// opens upward when there is no room under the trigger and closes when anything scrolls.
export default function ActionMenu({ label, items, heading, className, align = 'right', side = 'bottom', floating = false, children }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const btn = useRef(null)
  const menu = useRef(null)
  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    if (!open || !floating) { setPos(null); return undefined }
    const b = btn.current.getBoundingClientRect(), m = menu.current.getBoundingClientRect()
    const up = side === 'top' || b.bottom + 4 + m.height > window.innerHeight - 8
    setPos({ top: Math.round(up ? b.top - 4 - m.height : b.bottom + 4), left: Math.round(Math.max(8, Math.min(align === 'right' ? b.right - m.width : b.left, window.innerWidth - m.width - 8))) })
    const opened = performance.now()
    const shut = (e) => { if (!menu.current?.contains(e.target) && performance.now() - opened > 150) setOpen(false) }
    window.addEventListener('scroll', shut, true)
    window.addEventListener('resize', shut)
    return () => { window.removeEventListener('scroll', shut, true); window.removeEventListener('resize', shut) }
  }, [open, floating, side, align])
  useEffect(() => {
    if (!open) return
    const first = menu.current?.querySelector('[aria-checked=true]') ?? menu.current?.querySelector('[role^=menuitem]')
    first?.focus()
    const out = (e) => { if (!wrap.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', out)
    return () => document.removeEventListener('mousedown', out)
  }, [open])
  const pick = (fn) => { setOpen(false); btn.current?.focus(); fn() }
  const onKey = (e) => {
    const els = [...menu.current.querySelectorAll('[role^=menuitem]')]
    const i = els.indexOf(document.activeElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus() }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }
  const item = 'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] leading-[18px] outline-none transition-colors duration-150 hover:bg-tint focus-visible:bg-tint'
  const list = open && (
    <div ref={menu} role="menu" aria-label={label} 
      style={floating ? (pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }) : undefined}
      className={`${floating ? 'fixed z-[80]' : `absolute ${align === 'right' ? 'right-0' : 'left-0'} ${side === 'top' ? 'bottom-full mb-1' : 'top-full mt-1'} z-30`} w-48 rounded-lg border border-line bg-raised p-1 shadow-md`}>
      {heading && <div className="px-2 pb-1 pt-1.5 text-[12px] leading-4 font-medium text-stone-500">{heading}</div>}
      {items.map((it) => (
        <button key={it.label} type="button" role={it.checked == null ? 'menuitem' : 'menuitemradio'} aria-checked={it.checked ?? undefined} onClick={() => pick(it.onClick)} className={`${item} ${it.danger ? 'font-medium text-negative' : 'text-stone-900'}`}>
          {it.checked != null && <Check size={14} className={it.checked ? 'text-ink' : 'invisible'} aria-hidden />}{it.label}
        </button>
      ))}
    </div>
  )
  return (
    <div ref={wrap} className="relative" onKeyDown={open ? onKey : undefined}>
      <button ref={btn} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={className}>
        {children}
      </button>
      {floating ? list && createPortal(list, document.body) : list}
    </div>
  )
}
