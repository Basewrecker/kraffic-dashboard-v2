import { PLANS } from '../../../plan/catalog.js'
import { T, TierMark, tierPast, tierSoft } from '../BillingParts'
import PlanCard, { tierColor } from './PlanCard'

// DESIGN PREVIEW, NOT A PRODUCT PAGE (/plans/checkout?step=tiers). The owner's ask (2026-11-30): "Tier colours: not sky
// blue / indigo / lavender. Three unrelated hues don't read as a ladder. Use one ramp of a single hue (our indigo),
// lightest for the lowest tier to deepest for the top tier, four steps, all muted. It should match the tier mark's
// ascending bars. Send me a swatch strip with the four tiers labelled before applying it everywhere."
// PROPOSED, NOT APPLIED: the live pages keep today's --tier-* until the owner approves. The proposal lives in
// --tier-next-* (index.css, light and dark); this page alone maps --tier-* to them, so the real tier mark, plan chip,
// chart colours and plan card draw with the proposed values here and nowhere else.
// The mock has no indigo scale, only the one indigo (utils/brandColors.js BRAND_PALETTE[0] #4F46E5, dark step
// #716AEA), so the four steps are derived from it by mixing in sRGB toward white and black (VALUES below).
// To apply after approval: copy the --tier-next-* values over --tier-* in index.css's three blocks and delete this file.
const VALUES = {
  visibility: { light: '#BCB9F5', dark: '#C3C0F6', how: 'indigo 38% + white (dark: 42%)', now: '#38BDF8 / #5FCAF9' },
  growth: { light: '#8E89EE', dark: '#9C97F0', how: 'indigo 64% + white (dark: 70%)', now: '#818CF8 / #A8AFFA' },
  authority: { light: '#4F46E5', dark: '#716AEA', how: 'our indigo, as it is', now: '#4F46E5 / #716AEA' },
  enterprise: { light: '#3731A0', dark: '#5A55BB', how: 'indigo 70% + black (dark: 80%)', now: '#A78BFA / #C5B2FC' },
}
const NEXT = Object.fromEntries(Object.keys(VALUES).map((id) => [`--tier-${id}`, `var(--tier-next-${id})`]))

export default function TierSwatches() {
  const tiers = PLANS.filter((p) => p.group === 'dfy')
  return (
    <div className="min-h-screen bg-[var(--color-page)] px-4 py-8 font-sans text-stone-900 md:px-8" style={NEXT}>
      <div className="mx-auto max-w-[1376px]">
        <h1 className={T.page}>Tier colours, proposed: one indigo ramp</h1>
        <p className="mt-1 max-w-[860px] text-[13px] leading-[18px] text-stone-600 text-pretty">For approval. Not applied: every other page keeps today’s sky, soft indigo, indigo and lavender. Lightest for the lowest tier, deepest for the top, as the tier mark’s bars rise.</p>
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
                  <dt className="text-stone-500">From</dt><dd className="text-stone-600">{v.how}</dd>
                  <dt className="text-stone-500">Today</dt><dd className="text-stone-600">{v.now}</dd>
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
                <PlanCard plan={p} />
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
