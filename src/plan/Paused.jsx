import { Info } from 'lucide-react'
import { navigate } from '../router'
import { shortDate } from '../billing/format.js'
import { CHIP } from '../components/ui/chips'
import { activeNote, turnOn, word } from './keep.js'
import { here, keepHref, scheduledKeep, setPaused, useKeep } from './keepState.js'

// Choose what to keep, on the pages (owner, 2026-12-02). After the downgrade takes effect, what wasn't kept stays
// listed, greyed, with this tag; it can be swapped or turned back on within the limit.
export const PAUSED_TAG = 'Paused: not in your plan'
export function PausedTag({ className = '' }) {
  return <span data-paused-tag className={`${CHIP} shrink-0 border border-line bg-surface font-medium text-stone-600 ${className}`}>{PAUSED_TAG}</span>
}
// the paused row's one action (owner: "swap or reactivate within the limit"): "Turn on" while the plan has room;
// at the limit "Swap", which opens Choose what's active on this tab (tick this one, untick another)
const linkCls = 'inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 text-[13px] leading-[18px] font-medium text-stone-900 outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus'
export function PausedAction({ kind, id, name, ariaName = name, keep, onDone }) {
  const room = keep.room[kind] > 0
  const act = () => {
    if (!room) { navigate(keepHref({ mode: 'swap', tab: kind, back: here() })); return }
    const t = turnOn(keep.items[kind], keep.paused[kind], id, keep.limits[kind])
    if (t.ok) { setPaused(kind, t.paused); onDone?.(`${name} turned on`) }
  }
  return (
    <button type="button" onClick={act} data-paused-action={room ? 'on' : 'swap'} className={linkCls}
      aria-label={room ? `Turn on ${ariaName}` : `Swap ${ariaName} in: your plan's ${keep.limits[kind]} ${word(kind, keep.limits[kind])} are all active`}
>
      {room ? 'Turn on' : 'Swap'}
    </button>
  )
}

const link = 'rounded font-medium text-stone-900 underline decoration-[var(--color-line-strong)] underline-offset-[3px] outline-none transition-colors duration-150 hover:decoration-current focus-visible:ring-2 focus-visible:ring-focus'
// The entries, one quiet line under a page's header:
//   scheduled  "You’re switching to Starter. Change what you keep, until Dec 27" (Prompt Hub; Billing has it in its
//              banner; scheduled={false} on the other pages, which only get the after / restore lines)
//   after      "Some {prompts} are paused: not in your plan. Choose what’s active" (swap in bulk; rows swap one by one)
//   restore    "Your plan has room for paused {prompts}. Turn paused items back on"
export function KeepEntry({ kind, className = '', scheduled = true }) {
  const st = useKeep()
  const sched = scheduledKeep()
  const go = (params) => navigate(keepHref({ ...params, back: here(), tab: kind }))
  if (scheduled && sched && sched.over.includes(kind)) {
    return (
      <p className={`text-[13px] leading-[18px] text-stone-600 ${className}`} data-keep-entry="scheduled">
        You’re switching to {sched.plan.name}. <button type="button" className={link} onClick={() => go({ mode: 'change', plan: sched.plan.id })}>Change what you keep, until {shortDate(sched.starts)}</button>
      </p>
    )
  }
  if (!st || !st.paused[kind].length) return null
  if (st.restorable.includes(kind)) {
    return (
      <p className={`text-[13px] leading-[18px] text-stone-600 ${className}`} data-keep-entry="restore">
        {st.plan.name} has room for paused {word(kind, 2)}. <button type="button" className={link} onClick={() => go({ mode: 'restore' })}>Turn paused items back on</button>
      </p>
    )
  }
  return (
    <p className={`text-[13px] leading-[18px] text-stone-600 ${className}`} data-keep-entry="after">
      Some {word(kind, 2)} are paused: not in your plan. <button type="button" className={link} onClick={() => go({ mode: 'swap' })}>Choose what’s active</button>
    </p>
  )
}

// "Based on 10 active prompts" (owner, 2026-12-02): small and muted, in a data page's subtitle, only while something
// is paused. withEngines: the page's numbers depend on the engines (the score averages them), so a paused engine is
// named too. The dark tip says what is left out.
export function ActiveNote({ withEngines = false, lead = ' · ' }) {
  const st = useKeep()
  if (!st) return null
  const text = activeNote({
    prompts: { active: st.active.prompts, paused: st.paused.prompts.length },
    engines: { active: st.active.engines, paused: st.paused.engines.length },
  }, { withEngines })
  if (!text) return null
  const left = [st.paused.prompts.length && `${st.paused.prompts.length} ${word('prompts', st.paused.prompts.length)}`, withEngines && st.paused.engines.length && st.items.engines.filter((e) => st.paused.engines.includes(e.id)).map((e) => e.label).join(', ')].filter(Boolean)
  return (
    <span className="whitespace-nowrap text-stone-500 tabular-nums" data-active-note>
      {lead}
      <span tabIndex={0} className="group/an relative inline-flex items-center gap-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-focus">
        {text}<Info size={13} strokeWidth={1.75} aria-hidden />
        <span role="tooltip" className="tip-dark pointer-events-none absolute left-0 top-full z-30 mt-2 w-max max-w-[min(20rem,calc(100vw-2rem))] whitespace-normal text-left opacity-0 transition-opacity duration-150 group-hover/an:opacity-100 group-focus-visible/an:opacity-100">
          Paused, not in your plan: {left.join(' · ')}. They aren’t counted here.
        </span>
      </span>
    </span>
  )
}
