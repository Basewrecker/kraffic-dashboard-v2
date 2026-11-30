import Logo from '../../../components/ui/Logo'
import { PlatformIcon } from '../../../components/dashboard/icons'
import { PLANS } from '../../../plan/catalog.js'

// The plan card (the Done moment's centrepiece; owner's round 2, 2026-11-29: "keep the layout and text exactly as now;
// add material and one meaningful visual. Restraint: tone-on-tone, nothing bright"). One card per plan, all from the
// catalogue; only the engraved bars and the tier mark change between plans.
//   material   dark brushed metal: a very fine horizontal brush (stretched noise + 1px lines, ~2–3% contrast), a light
//              falloff (lighter top-left, darker bottom-right) and a bevel (a 1px inner edge, light along the top,
//              fading out by the bottom). The falloff, the bevel, the specular and the sheen are gradients: allowed on
//              this card only.
//   pattern    the Auden waveform mark extended across the right half: one engraved bar per AI engine on the plan
//              (Visibility 4, Growth 5, Authority 7), a few % lighter than the card, heights following the logo's own
//              rhythm (barHeights: deterministic per count). They rise in one by one on landing (40ms; DoneMoment).
//   tier mark  top right: short bars filled up to the plan's level in its group (Visibility 1 … Enterprise 4 of 4; the
//              self-serve group has its own levels); title + aria-label "Plan level 3 of 4"
//   bottom     the limits line left; the plan's engine marks right, 14px, all white at 50% (card only)
//   name       a faint engraved edge on the letters (1px lighter top edge), same size and weight
//   light      a soft specular highlight that follows the cursor (DoneMoment's pointer listener moves [data-d="spec"]),
//              plus the one sheen on landing; nothing else moves
// Billing round 7 (owner, 2026-11-30): the tier mark takes its plan's tier colour (index.css --tier-*; a muted tint on
// the mark only, on every screen that draws the card). rich (the Billing hero): the waveform is visible at rest and on
// hover the engine marks go to their own colours; badge: a small status ("Active") in the top row beside the Auden
// mark, clear of the engraved bars (which start at the card's middle), so it never sits on them.
// The bottom block is two rows tall on every card (final pass, 2026-11-30): the engine marks sit beside the limits line
// when they fit (Visibility, Growth) and step up a line when they don't (Authority's 7, Enterprise's long line), and
// the plan's name stays on the same line on all four.
// animateIn: the Done moment's card (sheen, specular, bars that rise). Off: a still card (the design preview).
// Reduced motion: DoneMoment shows it still (no rise, no highlight).

// SAMPLE brand for the card (owner's polish): a neutral made-up name and monogram, not a client and not a real
// company's logo. The whole mock uses it since 2026-11-30 (data/mock.js). The app puts the workspace's brand here.
export const SAMPLE_BRAND = { name: 'Northfield' }
const Monogram = () => (
  <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0">
    <rect width="20" height="20" rx="5" fill="var(--done-faint)" />
    <path d="M6.5 14V6l7 8V6" fill="none" stroke="var(--done-fg)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
// Perplexity's mark, light on the ink (an approximation drawn here, like the other engine marks in icons.jsx)
export const PerplexityMark = ({ size = 24 }) => (
  <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="done-pplx shrink-0">
    <g fill="none" stroke="var(--done-fg)" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 2v20M5 4.5l7 6.5 7-6.5M5 8.5h14v7l-7-6-7 6v-7zM5 15.5V20l7-6 7 6v-4.5" /></g>
  </svg>
)

// the Auden mark's five bar heights (components/ui/Logo.jsx BARS: 6, 13, 18, 10, 14 of 18), stretched to n bars by
// linear interpolation along the logo; 5 bars is the logo itself
const LOGO_RHYTHM = [6, 13, 18, 10, 14]
export function barHeights(n) {
  if (n <= 1) return [1]
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (LOGO_RHYTHM.length - 1)
    const a = Math.floor(t)
    const b = Math.min(LOGO_RHYTHM.length - 1, a + 1)
    return (LOGO_RHYTHM[a] + (LOGO_RHYTHM[b] - LOGO_RHYTHM[a]) * (t - a)) / 18
  })
}
// the plan's level within its group (Visibility 1 … Enterprise 4; Starter 1 … Pro 3)
export function tierOf(plan) {
  const group = PLANS.filter((p) => p.group === plan.group)
  return { level: group.findIndex((p) => p.id === plan.id) + 1, of: group.length }
}
// the plan's tier colour (Billing round 7): one token per level in its group (index.css --tier-*)
const TIER_VARS = ['var(--tier-visibility)', 'var(--tier-growth)', 'var(--tier-authority)', 'var(--tier-enterprise)']
// the text colour inside a bar of that tier colour (index.css --tier-on-*; billing/tierText.js decides, tested)
const TIER_ON = ['var(--tier-on-visibility)', 'var(--tier-on-growth)', 'var(--tier-on-authority)', 'var(--tier-on-enterprise)']
export const tierOn = (planId) => { const plan = PLANS.find((p) => p.id === planId); return plan ? TIER_ON[tierOf(plan).level - 1] ?? 'var(--on-ink)' : 'var(--on-ink)' }
export const tierColor = (planId) => { const plan = PLANS.find((p) => p.id === planId); return plan ? TIER_VARS[tierOf(plan).level - 1] ?? 'var(--ink)' : 'var(--ink)' }
// the limits line, from what the plan has; a custom limit reads "Custom" (as the Plans cards word it)
export const limitsLine = (p) => [
  `${p.prompts}${p.promptsPlus ? '+' : ''} prompts`,
  p.competitors != null ? `${p.competitors} competitor${p.competitors === 1 ? '' : 's'}` : 'Custom competitors',
  p.logins != null ? `${p.logins} login${p.logins === 1 ? '' : 's'}` : 'Custom logins',
].join(' · ')

export const Brush = ({ id }) => (
  <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full mix-blend-overlay opacity-[0.12]">
    {/* noise stretched sideways: long, fine horizontal strands */}
    <filter id={id}><feTurbulence type="fractalNoise" baseFrequency="0.004 0.9" numOctaves="2" seed="7" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 0" /></filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
)

const MiniMark = ({ e, i }) => (
  <span className="grid size-3.5 place-items-center opacity-50" style={{ '--i': i }}>
    {e.engine ? <span className="done-mono grid place-items-center"><PlatformIcon id={e.engine} size={14} /></span> : <PerplexityMark size={14} />}
  </span>
)

// outline: the same card faded to its outline (the cancel screen's "Access ends")
export default function PlanCard({ plan, brand = SAMPLE_BRAND, animateIn = false, outline = false, rich = false, badge = null }) {
  const bars = barHeights(plan.engines.length)
  const tier = tierOf(plan)
  const d = (name) => (animateIn ? name : undefined)
  return (
    <div data-d={d('face')} data-tier={tier.level} style={{ '--tier': tierColor(plan.id) }} className={`done-metal ${outline ? 'done-outline' : ''} ${rich ? 'done-rich' : ''} relative aspect-[1.586] w-full overflow-hidden rounded-[20px] text-left text-[var(--done-fg)] shadow-[var(--done-card-shadow)]`}>
      {!outline && <Brush id={`done-brush-${plan.id}${animateIn ? '-a' : ''}`} />}
      {/* the engraved waveform: one bar per engine, across the right half */}
      <div aria-hidden className="pointer-events-none absolute bottom-[30%] right-[7%] top-[14%] flex w-[44%] items-center justify-between">
        {bars.map((h, i) => (
          <span key={i} data-d={d('bar')} className="done-engrave block rounded-full" style={{ height: `${Math.round(h * 100)}%`, width: `${Math.round(46 / bars.length)}%`, '--i': i }} />
        ))}
      </div>
      {animateIn && <span data-d="spec" aria-hidden className="done-spec pointer-events-none absolute left-0 top-0 size-[280px] rounded-full opacity-0" />}
      {animateIn && <span data-d="sheen" aria-hidden className="done-sheen pointer-events-none absolute inset-0 opacity-0" />}
      {!outline && <span aria-hidden className="done-bevel pointer-events-none absolute inset-0 rounded-[20px]" />}
      <div className={`relative flex h-full flex-col justify-between p-7 ${outline ? 'opacity-45' : ''}`}>
        <div className="flex items-start justify-between">
          <span className="flex items-center gap-2.5"><Logo size={24} />{badge}</span>
          <span role="img" title={`Plan level ${tier.level} of ${tier.of}`} aria-label={`Plan level ${tier.level} of ${tier.of}`} className="flex gap-[3px] pt-1">
            {Array.from({ length: tier.of }, (_, i) => <span key={i} className={`block h-[3px] w-2.5 rounded-full ${i < tier.level ? 'bg-[var(--done-tier-on)]' : 'bg-[var(--done-tier-off)]'}`} />)}
          </span>
        </div>
        <div>
          <p><span className="done-engraved text-headline">{plan.name}</span></p>
          <p className="mt-2 flex items-center gap-2 text-body font-medium"><Monogram />{brand.name}</p>
        </div>
        {/* one row when it fits; on a narrower card the marks step up a line, still on the right (wrap-reverse), so the
            limits line never breaks */}
        <div className="flex min-h-[45px] flex-wrap-reverse content-start items-end justify-between gap-x-3 gap-y-2">
          <p className="whitespace-nowrap text-small text-[var(--done-muted)] tabular-nums">{limitsLine(plan)}</p>
          <span className="sr-only">{plan.engines.length} AI engines included</span>
          <span aria-hidden className="done-marks ml-auto flex shrink-0 items-center gap-1 pb-[3px]">{plan.engines.map((e, i) => <MiniMark key={e.label} e={e} i={i} />)}</span>
        </div>
      </div>
    </div>
  )
}

// design preview (/plans/checkout?step=cards): the group's cards side by side on the ink, still, to compare
export function CardsPreview() {
  const group = new URLSearchParams(window.location.search).get('group') === 'self' ? 'self' : 'dfy'
  return (
    <div className="fixed inset-0 overflow-auto font-sans text-[var(--done-fg)]" style={{ background: 'var(--done-ink)' }}>
      <div className="grid min-h-full grid-cols-1 content-center gap-6 p-10 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.filter((p) => p.group === group).map((p) => (
          <PlanCard key={p.id} plan={p} />
        ))}
      </div>
    </div>
  )
}
