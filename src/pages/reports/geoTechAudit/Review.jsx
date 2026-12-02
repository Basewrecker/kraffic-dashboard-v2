import { useEffect, useState } from 'react'
import { Check, EyeOff, SkipForward } from 'lucide-react'
import Card from '../../../components/dashboard/Card'
import Switch from '../../../components/ui/Switch'
import { AREA, isOpen, plural, reviewOrder, reviewProgress, statusOf } from '../../../data/geoTechAudit'
import { FixSteps, PriorityPill, affectedLabel, anchor, inkBtn, lineBtn, t2, t3 } from './parts'
import { AreaIcon, FaviconStack } from './bits'
import FindingVisual from './Previews'

// Review mode: the findings as a stacked deck, High first. One card per finding (its preview, the pages, the fix);
// Mark fixed (F) or Ignore (I), Skip (S) leaves it open for later. Progress segments on top; the card leaves to the
// side and the next one rises into place (a spring; reduced motion: no movement). Under the card, when the finding
// has pages: "Ignore this check on these pages in future audits".
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const SEG = { review: 'var(--color-stone-600)', fixed: 'var(--rep-up-fg)', ignored: 'var(--color-stone-400)', todo: 'var(--data-track)', progress: 'var(--data-track)' }

// pinned: a finding id to bring to the front (the side nav's area jump); onCurrent(finding | null): the card in front
export default function ReviewStack({ a, statuses, setStatus, future, setFuture, onDone, domain, pinned = null, onCurrent = () => {} }) {
  const progress = reviewProgress(a.findings, statuses)
  const order = reviewOrder(a.findings)
  const [skipped, setSkipped] = useState([])
  const [leaving, setLeaving] = useState(null) // { f, dir: -1 | 1 }
  const queue = order.filter((f) => isOpen(statusOf(f, statuses)) && f.id !== leaving?.f.id)
  const base = [...queue.filter((f) => !skipped.includes(f.id)), ...queue.filter((f) => skipped.includes(f.id))]
  const pin = base.find((f) => f.id === pinned)
  const deck = pin ? [pin, ...base.filter((f) => f !== pin)] : base
  const cur = deck[0]
  useEffect(() => { onCurrent(cur ?? null) }, [cur?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const decide = (s) => {
    if (!cur || leaving) return
    if (s === 'skip') { setSkipped((x) => [...x.filter((id) => id !== cur.id), cur.id]); return }
    setLeaving({ f: cur, dir: s === 'fixed' ? 1 : -1 })
    setStatus(cur.id, s, cur)
    setTimeout(() => setLeaving(null), reduced() ? 0 : 320)
  }
  useEffect(() => {
    const on = (e) => {
      if (e.target.closest?.('input, textarea, [role="menu"], [role="dialog"]') || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'f') { e.preventDefault(); decide('fixed') } else if (k === 'i') { e.preventDefault(); decide('ignored') } else if (k === 's') { e.preventDefault(); decide('skip') }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  return (
    <section aria-label="Review findings" {...anchor('review')} className="flex flex-col items-center">
      {/* progress: one segment per finding, in review order */}
      <div className="w-full max-w-[720px]">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[14px] leading-5 text-stone-700"><span className="text-[20px] leading-6 font-semibold tabular-nums text-stone-900">{progress.reviewed}</span> of {progress.total} reviewed</p>
          <p className={`hidden text-[12px] leading-4 sm:block ${t3}`}><Kbd>F</Kbd> mark fixed · <Kbd>I</Kbd> ignore · <Kbd>S</Kbd> skip</p>
        </div>
        <div className="mt-2 flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.reviewed} aria-label="Findings reviewed">
          {order.map((f, i) => (
            <span key={f.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${cur?.id === f.id ? 'ring-1 ring-ink ring-offset-1 ring-offset-[var(--color-page)]' : ''}`} style={{ background: SEG[progress.segments[i]] }} title={f.title} />
          ))}
        </div>
      </div>

      {/* the deck */}
      {/* the front card sets the deck's height; the cards behind are the same box, lower and smaller, their content
          hidden, so only their edges show under it */}
      <div className={`relative mt-6 w-full max-w-[720px] ${cur ? 'mb-7' : ''}`}>
        {[...(leaving ? [leaving.f] : []), ...deck.slice(0, 3)].map((f, i) => {
          const out = leaving?.f.id === f.id
          const pos = out ? 0 : leaving ? i - 1 : i
          const front = pos === 0 && !out
          const style = out
            ? { transform: `translateX(${leaving.dir * 110}%) rotate(${leaving.dir * 4}deg)`, opacity: 0, zIndex: 10 }
            : { transform: `translateY(${pos * 14}px) scale(${1 - pos * 0.04})`, opacity: pos > 2 ? 0 : 1, zIndex: 5 - pos }
          return (
            <Card key={f.id} data-review-card={f.id} aria-hidden={!front} className={`gta-spring ${front ? 'relative' : 'absolute inset-0'} overflow-hidden shadow-[0_8px_24px_rgb(0_0_0_/_0.06)]`} style={style}>
              <div className={front || out ? '' : 'invisible'}><ReviewCard f={f} a={a} domain={domain} inert={!front} /></div>
            </Card>
          )
        })}
        {!cur && !leaving && (
          <Card className="px-6 py-12 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--rep-up-bg)]"><Check size={22} className="text-[var(--rep-up-fg)]" aria-hidden /></span>
            <p className="mt-4 text-[18px] leading-[26px] font-semibold text-stone-900">All {progress.total} findings reviewed</p>
            <p className={`mt-1 text-[14px] leading-5 ${t2}`}>{progress.segments.filter((s) => s === 'review' || s === 'fixed').length} marked fixed · {progress.segments.filter((s) => s === 'ignored').length} ignored</p>
            <button type="button" onClick={onDone} className={`${lineBtn} mt-5`}>Back to the list</button>
          </Card>
        )}
      </div>

      {cur && (
        <div className="mt-4 flex w-full max-w-[720px] flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          {cur.pages.length > 0 ? (
            <Switch checked={!!future[cur.id]} onChange={(on) => setFuture(cur.id, on)} className="text-[13px] leading-[18px]">
              Ignore this check on these pages in future audits
            </Switch>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={() => decide('skip')} className={`${lineBtn} max-sm:flex-1`}><SkipForward size={14} aria-hidden />Skip</button>
            <button type="button" onClick={() => decide('ignored')} className={`${lineBtn} max-sm:flex-1`}><EyeOff size={14} aria-hidden />Ignore</button>
            <button type="button" onClick={() => decide('fixed')} className={`${inkBtn} max-sm:flex-1`}><Check size={14} aria-hidden />Mark fixed</button>
          </div>
        </div>
      )}
    </section>
  )
}

const Kbd = ({ children }) => <kbd className="inline-grid h-5 min-w-5 place-items-center rounded border border-line bg-surface px-1 font-sans text-[11px] font-semibold text-stone-700">{children}</kbd>

function ReviewCard({ f, a, domain, inert }) {
  return (
    <div className="flex flex-col gap-4 p-5 max-md:p-4" inert={inert ? '' : undefined}>
      <div className="flex items-center gap-2">
        <PriorityPill priority={f.priority} verify={f.verify} />
        <span className={`inline-flex items-center gap-1.5 text-[13px] leading-[18px] ${t3}`}><AreaIcon id={f.area} size={20} />{AREA[f.area].short} · No. {f.n}</span>
      </div>
      <h3 className="text-[20px] leading-7 font-semibold tracking-[-0.01em] text-stone-900">{f.title}</h3>
      <FindingVisual f={f} mini />
      <div className="flex items-center gap-2 text-[13px] leading-[18px] text-stone-600">
        {f.pages.length > 0 && <FaviconStack pages={f.pages} domain={domain} />}<span>{affectedLabel(f)}{a.isNew(f.id) ? ' · new since the last audit' : ''}</span>
      </div>
      <div>
        <p className="text-[14px] leading-5 font-semibold text-stone-900">How to fix</p>
        <FixSteps finding={f} />
      </div>
    </div>
  )
}
