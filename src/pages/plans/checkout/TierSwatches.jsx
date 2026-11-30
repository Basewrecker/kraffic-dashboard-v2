import { PLANS } from '../../../plan/catalog.js'
import { T, TierMark, tierPast, tierSoft } from '../BillingParts'
import PlanCard, { tierColor } from './PlanCard'

// DESIGN REFERENCE, NOT A PRODUCT PAGE (/plans/checkout?step=tiers): the tier colours, as applied everywhere.
// The owner (2026-11-30): "Tier colours: not sky blue / indigo / lavender. Three unrelated hues don't read as a ladder.
// Use one ramp of a single hue (our indigo), lightest for the lowest tier to deepest for the top tier, four steps, all
// muted. It should match the tier mark's ascending bars." Approved the same day with two fixes: "darker Visibility
// (tier mark ≥3:1 on white), deeper Enterprise so it's clearly apart from Authority, light and dark".
// The values are --tier-* in index.css (light and dark); this page draws the real tier mark, plan chip, chart fills and
// plan card with them. One hue (243°, the brand indigo's); Authority in light is the brand indigo itself.
// Contrast is WCAG relative luminance (the numbers below were computed, not measured on screen).
const VALUES = {
  visibility: { light: '#8984EB', dark: '#C7C4FB', ratios: 'Light 3.20 on white, 3.06 on the page · dark 11.44 on the surface', was: '#38BDF8 / #5FCAF9 (sky)' },
  growth: { light: '#6C65E8', dark: '#9F9BF6', ratios: 'Light 4.50 on white · dark 7.64 · from Visibility 1.41 / 1.50', was: '#818CF8 / #A8AFFA (soft indigo)' },
  authority: { light: '#4F46E5', dark: '#7B75F1', ratios: 'Light 6.29 on white · dark 5.09 · from Growth 1.40 / 1.50', was: '#4F46E5 / #716AEA (indigo)' },
  enterprise: { light: '#261FB0', dark: '#5750E9', ratios: 'Light 11.02 on white · dark 3.35 · from Authority 1.75 / 1.52', was: '#A78BFA / #C5B2FC (lavender)' },
}

export default function TierSwatches() {
  const tiers = PLANS.filter((p) => p.group === 'dfy')
  return (
    <div className="min-h-screen bg-[var(--color-page)] px-4 py-8 font-sans text-stone-900 md:px-8">
      <div className="mx-auto max-w-[1376px]">
        <h1 className={T.page}>Tier colours: one indigo ramp</h1>
        <p className="mt-1 max-w-[860px] text-[13px] leading-[18px] text-stone-600 text-pretty">Lightest for the lowest tier, deepest for the top, as the tier mark’s bars rise. These are the values every billing screen uses.</p>
        <div aria-hidden className="mt-6 flex h-10 overflow-hidden rounded-[10px]">{tiers.map((p) => <span key={p.id} className="flex-1" style={{ background: tierColor(p.id) }} />)}</div>
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {tiers.map((p, i) => {
            const v = VALUES[p.id]
            const c = tierColor(p.id)
            return (
              <li key={p.id} data-tier-swatch={p.id} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-baseline justify-between gap-3"><h2 className={T.title}>{p.name}</h2><span className={`${T.label} tabular-nums`}>Level {i + 1} of {tiers.length}</span></div>
                <span aria-hidden className="block h-[72px] rounded-xl" style={{ background: c }} />
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px] leading-[18px] tabular-nums">
                  <dt className="text-stone-500">Token</dt><dd className="font-medium">--tier-{p.id}</dd>
                  <dt className="text-stone-500">Light</dt><dd className="font-medium">{v.light}</dd>
                  <dt className="text-stone-500">Dark</dt><dd className="font-medium">{v.dark}</dd>
                  <dt className="text-stone-500">Contrast</dt><dd className="text-stone-600 text-pretty">{v.ratios}</dd>
                  <dt className="text-stone-500">Before</dt><dd className="text-stone-600">{v.was}</dd>
                </dl>
                <div className="flex flex-wrap items-center gap-3">
                  <TierMark planId={p.id} />
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[13px] leading-[18px] font-medium" style={{ background: tierSoft(p.id) }}><TierMark planId={p.id} />{p.name}</span>
                </div>
                {/* a past month, this month, the limit's line: the Billing chart's own fills */}
                <div aria-hidden className="flex h-[120px] items-end gap-2.5 border-b border-line">
                  <span className="flex h-full w-11 items-end rounded-t-md" style={{ background: tierSoft(p.id, 12) }}><span className="block w-full rounded-t-md" style={{ height: `${46 + i * 10}%`, background: tierPast(p.id) }} /></span>
                  <span className="flex h-full w-11 items-end rounded-t-md" style={{ background: tierSoft(p.id, 12) }}><span className="block w-full rounded-t-md" style={{ height: `${56 + i * 10}%`, background: c }} /></span>
                  <span className="mt-2 flex-1 self-start border-t-2" style={{ borderColor: c }} />
                </div>
                {/* the plan card at its own width (340px), scaled to the column, so its lines never clip here */}
                <div className="relative mt-auto h-[152px] w-full overflow-hidden rounded-[14px]" style={{ '--done-card-shadow': 'inset 0 1px 0 rgb(255 255 255 / 0.14)' }}>
                  <div className="absolute left-0 top-0 w-[360px] origin-top-left" style={{ transform: 'scale(var(--fit))' }} ref={(el) => { if (el?.parentElement) el.style.setProperty('--fit', String(el.parentElement.clientWidth / 360)) }}><PlanCard plan={p} /></div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
