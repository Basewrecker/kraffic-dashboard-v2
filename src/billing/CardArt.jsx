import { useRef } from 'react'
import { reducedMotion } from '../lib/motionTokens'

// The premium card picture (billing round 2): ink, a fine grain (an SVG noise texture, no gradient), a chip and the
// contactless mark, the brand logo arriving once the number tells us which, the last 4, the name and the expiry.
//   size 'lg' (the checkout's hero, tilts toward the pointer, flips for the security code) · 'sm' (the Billing tab)
//   number: the digits typed so far ('' for none) · name · exp ('MM/YY') · flipped: show the back (CVC focused) · cvc
export const brandOf = (n = '') => (/^4/.test(n) ? 'visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'mastercard' : /^3[47]/.test(n) ? 'amex' : null)

export function BrandMark({ brand, light = true, size = 'md' }) {
  const big = size === 'lg'
  if (brand === 'visa') return <span className={`${big ? 'text-[26px]' : 'text-[17px]'} font-extrabold italic leading-none tracking-[-0.03em] ${light ? 'text-[var(--moment-fg)]' : 'text-stone-900'}`}>VISA</span>
  if (brand === 'mastercard') return <span aria-label="Mastercard" className={`relative inline-flex ${big ? 'h-7 w-11' : 'h-5 w-8'}`}><span className={`absolute left-0 rounded-full bg-[#EB001B] ${big ? 'h-7 w-7' : 'h-5 w-5'}`} /><span className={`absolute right-0 rounded-full bg-[#F79E1B] opacity-90 ${big ? 'h-7 w-7' : 'h-5 w-5'}`} /></span>
  if (brand === 'amex') return <span className={`${big ? 'text-[18px]' : 'text-[13px]'} font-extrabold leading-none tracking-[0.04em] ${light ? 'text-[var(--moment-fg)]' : 'text-stone-900'}`}>AMEX</span>
  return null
}

const Grain = ({ id }) => (
  <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.10] mix-blend-overlay">
    <filter id={id}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" /></filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
)
const Chip = ({ big }) => (
  <span aria-hidden className={`relative block overflow-hidden rounded-[6px] bg-[rgb(255_255_255/0.24)] ${big ? 'h-9 w-12' : 'h-6 w-8'}`}>
    <span className="absolute inset-x-0 top-1/3 h-px bg-[rgb(255_255_255/0.32)]" /><span className="absolute inset-x-0 top-2/3 h-px bg-[rgb(255_255_255/0.32)]" />
    <span className="absolute inset-y-0 left-1/2 w-px bg-[rgb(255_255_255/0.32)]" /><span className="absolute left-1/3 top-1/3 h-1/3 w-1/3 rounded-sm border border-[rgb(255_255_255/0.32)]" />
  </span>
)
const Contactless = () => (
  <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="rgb(255 255 255 / 0.7)" strokeWidth="1.6" strokeLinecap="round"><path d="M8.5 7.5a7 7 0 0 1 0 9" /><path d="M12 5a10.5 10.5 0 0 1 0 14" /><path d="M15.5 2.5a14 14 0 0 1 0 19" /></svg>
)

export default function CardArt({ number = '', name = '', exp = '', cvc = '', flipped = false, size = 'lg', tilt = false, last4 = null, brand: forced = null, className = '' }) {
  const big = size === 'lg'
  const body = useRef(null)
  const n = number.replace(/\D/g, '')
  const brand = forced ?? brandOf(n)
  const four = last4 ?? (n.length >= (brand === 'amex' ? 15 : 16) ? n.slice(-4) : null)
  const groups = (n + '•'.repeat(Math.max(0, 16 - n.length))).slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
  // a gentle tilt toward the pointer, back to flat when it leaves; never while flipped or with reduced motion
  const onMove = (e) => {
    if (!tilt || flipped || reducedMotion() || !body.current) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    body.current.style.transition = 'transform 120ms linear'
    body.current.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`
  }
  const onLeave = () => { if (!body.current) return; body.current.style.transition = ''; body.current.style.transform = flipped ? 'rotateY(180deg)' : '' }
  const face = `card3d-face absolute inset-0 overflow-hidden rounded-[18px] border border-[var(--moment-edge)] bg-[var(--moment-bg)] text-[var(--moment-fg)] ${big ? 'p-6' : 'p-3.5'}`
  return (
    <div aria-hidden className={`card3d ${big ? 'w-full max-w-[400px]' : 'w-[184px] shrink-0'} ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div ref={body} className="card3d-body relative aspect-[1.586] w-full rounded-[18px] shadow-[0_24px_48px_-20px_rgb(0_0_0/0.55)]" style={{ transform: flipped ? 'rotateY(180deg)' : undefined }}>
        {/* front */}
        <div className={face}>
          <Grain id={`grain-f-${size}`} />
          <div className="relative flex h-full flex-col">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3"><Chip big={big} />{big && <Contactless />}</div>
              <span key={brand ?? 'none'} className="card-brand-in">{brand && <BrandMark brand={brand} size={big ? 'lg' : 'md'} />}</span>
            </div>
            {/* sm (the Billing tab, 184px wide): only the last group, so the number stays on one line */}
            <p className={`mt-auto whitespace-nowrap font-medium tabular-nums ${big ? 'text-[22px] leading-7 tracking-[0.14em]' : 'text-[14px] leading-5 tracking-[0.12em]'}`}>{big ? (four ? <>•••• •••• •••• <span className="tracking-[0.08em]">{four}</span></> : groups) : <>•••• {four ?? '••••'}</>}</p>
            {big && (
              <div className="mt-4 flex items-end justify-between gap-4">
                <span className="min-w-0"><span className="block text-[11px] leading-4 text-[var(--moment-muted)]">Card holder</span><span className="block truncate text-[15px] leading-5 font-medium">{name || 'Your name'}</span></span>
                <span className="shrink-0 text-right"><span className="block text-[11px] leading-4 text-[var(--moment-muted)]">Expires</span><span className="block text-[15px] leading-5 font-medium tabular-nums">{exp || 'MM/YY'}</span></span>
              </div>
            )}
            {!big && exp && <p className="mt-1 text-[11px] leading-4 text-[var(--moment-muted)] tabular-nums">{exp}</p>}
          </div>
        </div>
        {/* back: the strip and the security code */}
        <div className={`${face} card3d-back !p-0`}>
          <Grain id={`grain-b-${size}`} />
          <div className={`relative ${big ? 'mt-7 h-11' : 'mt-4 h-7'} bg-[rgb(0_0_0/0.55)]`} />
          <div className={`relative flex items-center gap-3 ${big ? 'mt-5 px-6' : 'mt-3 px-3.5'}`}>
            <span className={`flex-1 rounded bg-[rgb(255_255_255/0.85)] ${big ? 'h-9' : 'h-6'}`} />
            <span className={`grid place-items-center rounded border-2 border-[var(--moment-fg)] font-semibold tabular-nums ${big ? 'h-9 w-16 text-[16px]' : 'h-6 w-10 text-[11px]'}`}>{cvc ? cvc.replace(/./g, '•') : 'CVC'}</span>
          </div>
          {big && <p className="relative mt-4 px-6 text-[11px] leading-4 text-[var(--moment-muted)]">The 3 digits on the back of your card</p>}
        </div>
      </div>
    </div>
  )
}
