import { useEffect, useRef } from 'react'
import { reducedMotion } from '../lib/motionTokens'

// The premium card picture (billing round 2): ink, a fine grain (an SVG noise texture, no gradient), a chip and the
// contactless mark, the brand logo arriving once the number tells us which, the last 4, the name and the expiry.
//   size 'xl' (the checkout's payment hero) · 'lg' · 'sm' (the Billing tab)
//   number: the digits typed so far ('' for none) · name · exp ('MM/YY') · flipped: show the back (CVC focused) · cvc
//   tilt: lean toward the pointer · stage: a ref to a larger element whose pointer the card follows (else the card's own)
//   focus: 'number' | 'name' | 'exp' — the field being typed in; the card's other parts step back a little
//   seller (xl, round 3): the seller's mark, small and quiet, top right. On xl the network logo sits bottom right and
//   morphs in (clip-path + scale) once the number tells us which; when the number is complete one light band crosses
//   the card once (a low-opacity white band moved by transform, not a glow). 'sm' and 'lg' are unchanged
export const brandOf = (n = '') => (/^4/.test(n) ? 'visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'mastercard' : /^3[47]/.test(n) ? 'amex' : null)

export function BrandMark({ brand, light = true, size = 'md' }) {
  const big = size === 'lg'
  if (brand === 'visa') return <span className={`${big ? 'text-[26px]' : 'text-[17px]'} font-extrabold italic leading-none tracking-[-0.03em] ${light ? 'text-[var(--moment-fg)]' : 'text-stone-900'}`}>VISA</span>
  if (brand === 'mastercard') return <span aria-label="Mastercard" className={`relative inline-flex ${big ? 'h-7 w-11' : 'h-5 w-8'}`}><span className={`absolute left-0 rounded-full bg-[#EB001B] ${big ? 'h-7 w-7' : 'h-5 w-5'}`} /><span className={`absolute right-0 rounded-full bg-[#F79E1B] opacity-90 ${big ? 'h-7 w-7' : 'h-5 w-5'}`} /></span>
  if (brand === 'amex') return <span className={`${big ? 'text-[18px]' : 'text-[13px]'} font-extrabold leading-none tracking-[0.04em] ${light ? 'text-[var(--moment-fg)]' : 'text-stone-900'}`}>AMEX</span>
  return null
}

// The card network's own logo (Billing round 7, owner: "real Visa logo"): Visa's wordmark as a path (white on a dark
// card, Visa's blue on a light tile: --card-visa), Mastercard's two discs, Amex's word. h: the logo's height in px.
const VISA_PATH = 'M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z'
export function NetworkLogo({ brand, onDark = false, h = 12 }) {
  const b = (brand ?? '').toLowerCase()
  if (b === 'visa') return <svg role="img" aria-label="Visa" viewBox="0 8 24 8" height={h} width={h * 3} className="block shrink-0"><path d={VISA_PATH} fill={onDark ? 'var(--moment-fg)' : 'var(--card-visa)'} /></svg>
  if (b === 'mastercard') return <svg role="img" aria-label="Mastercard" viewBox="0 0 26 16" height={h * 1.3} width={h * 2.1} className="block shrink-0"><circle cx="8" cy="8" r="8" fill="#EB001B" /><circle cx="18" cy="8" r="8" fill="#F79E1B" fillOpacity="0.9" /></svg>
  return <BrandMark brand={b} light={onDark} />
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
// the typing caret on the card while that field has focus
const Caret = () => <span aria-hidden className="card-caret ml-px inline-block h-[0.95em] w-[2px] translate-y-[0.12em] rounded-full bg-[var(--moment-fg)]" />

export default function CardArt({ number = '', name = '', exp = '', cvc = '', flipped = false, size = 'lg', tilt = false, stage = null, focus = null, last4 = null, brand: forced = null, seller = null, className = '' }) {
  const xl = size === 'xl'
  const big = size === 'lg' || xl
  const body = useRef(null)
  const flip = useRef(flipped)
  flip.current = flipped
  const n = number.replace(/\D/g, '')
  const brand = forced ?? brandOf(n)
  const four = last4 ?? (n.length >= (brand === 'amex' ? 15 : 16) ? n.slice(-4) : null)
  const groups = (n + '•'.repeat(Math.max(0, 16 - n.length))).slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
  // a gentle tilt toward the pointer, back to flat when it leaves; never while flipped or with reduced motion
  const lean = (e, box) => {
    if (!tilt || flip.current || reducedMotion() || !body.current) return
    const r = body.current.getBoundingClientRect()
    const area = box ?? r
    const x = Math.max(-0.5, Math.min(0.5, (e.clientX - (r.left + r.width / 2)) / area.width))
    const y = Math.max(-0.5, Math.min(0.5, (e.clientY - (r.top + r.height / 2)) / area.height))
    body.current.style.transition = 'transform 160ms linear'
    body.current.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 14).toFixed(2)}deg)`
  }
  const rest = () => { if (!body.current) return; body.current.style.transition = ''; body.current.style.transform = flip.current ? 'rotateY(180deg)' : '' }
  useEffect(() => {
    const el = stage?.current
    if (!el || !tilt) return undefined
    const move = (e) => lean(e, el.getBoundingClientRect())
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', rest)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', rest) }
  }, [stage, tilt]) // eslint-disable-line react-hooks/exhaustive-deps
  // flipping always wins over a tilt in progress
  useEffect(() => { rest() }, [flipped]) // eslint-disable-line react-hooks/exhaustive-deps
  const zone = (z) => `transition-opacity duration-200 ${focus && focus !== z ? 'opacity-55' : 'opacity-100'}`
  const face = `card3d-face absolute inset-0 overflow-hidden rounded-[20px] border border-[var(--moment-edge)] bg-[var(--moment-bg)] text-[var(--moment-fg)] ${xl ? 'p-7' : big ? 'p-6' : 'p-3.5'}`
  return (
    <div aria-hidden className={`card3d ${xl ? 'w-full max-w-[520px]' : big ? 'w-full max-w-[400px]' : 'w-[184px] shrink-0'} ${className}`} onPointerMove={stage ? undefined : (e) => lean(e)} onPointerLeave={stage ? undefined : rest}>
      <div ref={body} className={`card3d-body relative aspect-[1.586] w-full rounded-[20px] ${xl ? 'shadow-[var(--shadow-card-art)]' : 'shadow-[0_24px_48px_-20px_rgb(0_0_0/0.55)]'}`} style={{ transform: flipped ? 'rotateY(180deg)' : undefined }}>
        {/* front */}
        <div className={face}>
          <Grain id={`grain-f-${size}`} />
          {/* the number is complete: one pass of light across the card (replays if the number is retyped) */}
          {xl && four && !last4 && <span key={four} aria-hidden className="ck3-sweep pointer-events-none absolute -inset-y-8 left-0 w-1/4 bg-[rgb(255_255_255/0.09)]" />}
          <div className="relative flex h-full flex-col">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3"><Chip big={big} />{big && <Contactless />}</div>
              {/* xl: the seller's mark; else the brand, scaling in once the number tells us which */}
              {xl ? <span className="opacity-70">{seller}</span> : <span key={brand ?? 'none'} className="card-brand-in">{brand && <BrandMark brand={brand} size={big ? 'lg' : 'md'} />}</span>}
            </div>
            <p className={`mt-auto font-medium tabular-nums ${zone('number')} ${xl ? 'text-[25px] leading-8 tracking-[0.14em]' : big ? 'text-[22px] leading-7 tracking-[0.14em]' : 'text-[13px] leading-4 tracking-[0.1em]'}`}>
              {/* sm (the Billing tab, 184px): only the last group, so the number stays on one line */}
              {!big && !xl ? <span className="whitespace-nowrap">•••• {four ?? '••••'}</span> : four ? <>•••• •••• •••• <span key={four} className="card-brand-in inline-block tracking-[0.08em]">{four}</span></> : groups}
            </p>
            {big && (
              <div className={`${xl ? 'mt-5' : 'mt-4'} flex items-end justify-between gap-4`}>
                <span className={`min-w-0 ${zone('name')}`}><span className="block text-[11px] leading-4 text-[var(--moment-muted)]">Card holder</span><span className={`block truncate ${xl ? 'text-[16px] leading-6' : 'text-[15px] leading-5'} font-medium`}>{name || <span className="text-[var(--moment-muted)]">Your name</span>}{focus === 'name' && <Caret />}</span></span>
                <span className={`shrink-0 ${xl ? 'ml-auto' : 'text-right'} ${zone('exp')}`}><span className="block text-[11px] leading-4 text-[var(--moment-muted)]">Expires</span><span className={`block ${xl ? 'text-[16px] leading-6' : 'text-[15px] leading-5'} font-medium tabular-nums`}>{exp || <span className="text-[var(--moment-muted)]">MM/YY</span>}</span></span>
                {/* xl: the network, bottom right, morphing in once detected */}
                {xl && <span className="grid h-10 w-16 shrink-0 place-items-end">{brand && <span key={brand} className="ck3-brand"><BrandMark brand={brand} size="lg" /></span>}</span>}
              </div>
            )}
            {!big && exp && <p className="mt-1 text-[11px] leading-4 text-[var(--moment-muted)] tabular-nums">{exp}</p>}
          </div>
        </div>
        {/* back: the strip and the security code */}
        <div className={`${face} card3d-back !p-0`}>
          <Grain id={`grain-b-${size}`} />
          <div className={`relative ${xl ? 'mt-8 h-12' : big ? 'mt-7 h-11' : 'mt-4 h-7'} bg-[rgb(0_0_0/0.55)]`} />
          <div className={`relative flex items-center gap-3 ${big ? 'mt-5 px-6' : 'mt-3 px-3.5'}`}>
            <span className={`flex-1 rounded bg-[rgb(255_255_255/0.85)] ${big ? 'h-10' : 'h-6'}`} />
            <span className={`grid place-items-center rounded border-2 border-[var(--moment-fg)] font-semibold tabular-nums ${big ? 'h-10 w-[72px] text-[17px]' : 'h-6 w-10 text-[11px]'}`}>{cvc ? cvc.replace(/./g, '•') : 'CVC'}</span>
          </div>
          {big && <p className="relative mt-4 px-6 text-[12px] leading-4 text-[var(--moment-muted)]">The 3 digits on the back of your card</p>}
        </div>
      </div>
    </div>
  )
}
