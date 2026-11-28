import { useState } from 'react'
import { money } from '../../../billing/format.js'
import { PLAN_ORDER, compactMoney, monthLabel, planColor, sum } from '../../../billing/consoleMetrics.js'

// Screen 8's charts. Plain HTML / SVG with tokens only; every chart has a text equivalent (aria-label or a tooltip a
// keyboard can reach) and moves with the --motion tokens (index.css .spark-draw, .bar-rise, .bar-grow, .wb-dot), with
// the reduced-motion fallbacks there.

// A faint area sparkline that fills its box (the KPI strip's background, a plan card's trend). values: numbers
export function Sparkline({ values, className = '', delay = 0 }) {
  if (values.length < 2) return null
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 36 - ((v - min) / span) * 30])
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  return (
    <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className={`spark-draw pointer-events-none ${className}`} style={{ '--d': `${delay}ms` }}>
      <path d={`${line} L100,40 L0,40 Z`} fill="var(--wb-spark-fill)" />
      <path d={line} fill="none" stroke="var(--wb-spark-line)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

// a plan's dot: a small rounded square, as Walbox's plan column
export const PlanDot = ({ plan, className = '' }) => <span aria-hidden className={`inline-block h-2 w-2 shrink-0 rounded-[2px] ${className}`} style={{ background: planColor(plan) }} />

// The segmented bar: one segment per plan, its width the plan's share (2px gaps, rounded ends)
export function PlanBar({ rows, field = 'count', className = 'h-2.5' }) {
  const total = sum(rows, (r) => r[field])
  if (!total) return <div aria-hidden className={`${className} rounded-full bg-tint`} />
  return (
    <div aria-hidden className={`flex gap-[3px] ${className}`}>
      {rows.filter((r) => r[field]).map((r, i) => (
        <span key={r.plan} className="bar-grow h-full rounded-full first:rounded-l-full" style={{ width: `${(r[field] / total) * 100}%`, background: planColor(r.plan), '--d': `${200 + i * 80}ms` }} />
      ))}
    </div>
  )
}

// The hero's right side (in place of Walbox's globe): one dot per paying account, a column per month, stacked by plan
// (Growth at the bottom); hollow rings on top are the accounts that ended that month. Each column is focusable and
// names its month in the dark tip.
export function AccountDots({ months }) {
  const [on, setOn] = useState(null)
  const tallest = Math.max(...months.map((m) => m.paying + m.churned), 1)
  const pitch = tallest > 22 ? 10 : 13
  const size = pitch - 3
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 items-end justify-between gap-1" style={{ minHeight: tallest * pitch + 28 }} onMouseLeave={() => setOn(null)}>
        {months.map((m, c) => {
          const last = c === months.length - 1
          const dots = PLAN_ORDER.flatMap((p) => Array.from({ length: m.plans[p] ?? 0 }, () => p))
          const label = `${monthLabel(m.month, true)}: ${m.paying} paying, ${m.churned} ended, ${money(m.mrr)} MRR`
          return (
            <div key={m.month} tabIndex={0} aria-label={label} onMouseEnter={() => setOn(c)} onFocus={() => setOn(c)} onBlur={() => setOn(null)}
              className="group/col relative flex min-w-0 flex-1 flex-col items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus">
              <span className={`mb-1.5 text-[12px] leading-4 tabular-nums transition-colors duration-150 ${last || on === c ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>{m.paying}</span>
              <div className={`flex flex-col-reverse items-center transition-opacity duration-150 ${on != null && on !== c ? 'opacity-40' : ''}`} style={{ gap: pitch - size }}>
                {dots.map((p, i) => <span key={`p${i}`} className="wb-dot rounded-full" style={{ width: size, height: size, background: planColor(p), '--i': c * 2 + i * 0.4 }} />)}
                {Array.from({ length: m.churned }, (_, i) => <span key={`x${i}`} className="wb-dot rounded-full border-[1.5px] border-dashed" style={{ width: size, height: size, borderColor: 'var(--wb-ended)', '--i': c * 2 + (dots.length + i) * 0.4 }} />)}
              </div>
              {on === c && (
                <span role="tooltip" className={`tip-dark pointer-events-none absolute bottom-full z-30 mb-1 w-max text-left ${c > months.length / 2 ? 'right-0' : 'left-0'}`}>
                  <span className="block font-semibold">{monthLabel(m.month, true)}</span>
                  <span className="block tabular-nums">{m.paying} paying · {money(m.mrr)} MRR</span>
                  <span className="tip-muted block tabular-nums">{m.fresh != null ? `${m.fresh} new · ` : ''}{m.churned} ended</span>
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between gap-1 border-t border-[var(--div)] pt-2">
        {months.map((m, c) => <span key={m.month} className={`flex-1 text-center text-[12px] leading-4 ${c === months.length - 1 ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>{monthLabel(m.month)}</span>)}
      </div>
    </div>
  )
}

// MRR by month: graphite bars, this month in ink, three gridlines with their amounts; the dark tip on hover / focus
export function MrrBars({ months, height = 232 }) {
  const [on, setOn] = useState(null)
  const max = Math.max(...months.map((m) => m.mrr), 1)
  const top = Math.ceil(max / 20000) * 20000
  const ticks = [top, top / 2, 0]
  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between pb-6 text-right text-[12px] leading-4 text-stone-500 tabular-nums" style={{ height }}>{ticks.map((t) => <span key={t} className="-translate-y-2">{compactMoney(t)}</span>)}</div>
      <div className="relative min-w-0 flex-1" onMouseLeave={() => setOn(null)}>
        <div aria-hidden className="absolute inset-x-0 top-0 flex flex-col justify-between pb-6" style={{ height }}>{ticks.map((t) => <span key={t} className={`h-px w-full ${t === 0 ? 'bg-line' : 'bg-[var(--div)]'}`} />)}</div>
        <div className="relative flex items-end gap-2" style={{ height: height - 24 }}>
          {months.map((m, i) => {
            const last = i === months.length - 1
            return (
              <div key={m.month} tabIndex={0} aria-label={`${monthLabel(m.month, true)}: ${money(m.mrr)} MRR, ${m.paying} paying`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}
                className="relative flex h-full min-w-0 flex-1 items-end justify-center rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-focus">
                <span className="bar-rise w-full max-w-[44px] rounded-t-[5px] transition-colors duration-150" style={{ height: `${(m.mrr / top) * 100}%`, background: last ? 'var(--ink)' : on === i ? 'var(--bill-bar-hover)' : 'var(--bill-bar)', '--i': i, '--d': '120ms' }} />
                {on === i && (
                  <span role="tooltip" className={`tip-dark pointer-events-none absolute z-30 w-max ${i > months.length / 2 ? 'right-0' : 'left-0'}`} style={{ bottom: `calc(${(m.mrr / top) * 100}% + 8px)` }}>
                    <span className="block font-semibold">{monthLabel(m.month, true)}</span>
                    <span className="block tabular-nums">{money(m.mrr)} MRR</span>
                    <span className="tip-muted block tabular-nums">{m.paying} paying</span>
                  </span>
                )}
              </div>
            )
          })}
        </div>
        <div className="mt-2 flex gap-2">{months.map((m, i) => <span key={m.month} className={`flex-1 text-center text-[12px] leading-4 ${i === months.length - 1 ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>{monthLabel(m.month)}</span>)}</div>
      </div>
    </div>
  )
}
