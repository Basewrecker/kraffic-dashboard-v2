import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import Logo from '../../../components/ui/Logo'
import { PlatformIcon } from '../../../components/dashboard/icons'
import { shortDate } from '../../../billing/format.js'
import { setMoment } from '../../../billing/moment.js'
import { reducedMotion } from '../../../lib/motionTokens'

gsap.registerPlugin(Flip)

// The Done moment (owner, 2026-11-29: "go all out. This is the one heavy moment in the whole product. Smooth and premium,
// not cheap; ~4s total, click anywhere to skip"). Loaded lazily (checkout/Done.jsx), so GSAP never weighs on the checkout.
// One timeline, ~4.1s from the Pay button's check (ms):
//      0–820   the handoff: the summary panel lifts and opens to the screen (clip-path) while ink floods out of the
//              Pay button in a circle (a direct link to ?step=done starts on ink at 100)
//    620–1120  the seal: a thick ring draws itself and closes with an overshoot; the check strokes in (1170)
//   1120–2500  three shockwave rings ripple out across the screen and fade
//   1470–2120  the seal shrinks to its place above the headline
//   1520–2400  "You're on Authority", each letter rising from its word's mask, blur to sharp; the huge outlined
//              "AUTHORITY" fades in behind (then drifts with the cursor)
//   1920–3020  the plan card flies in with a 3D turn and settles; one holographic sheen crosses it (2520–3420).
//              The card (owner's polish): matte near-black, fine grain, a light top edge, the Auden mark, the plan name,
//              the brand (a SAMPLE brand, Northfield) and the limits in one muted line; only the sheen and the tilt move
//   2520–3520  the limits: each number rolls like an odometer (200 → 300), then its "+100" fades in beside it (3520);
//              the engine marks orbit the card and settle into a row, the new ones (Grok, Perplexity) last, each
//              getting its small green dot ("New on Authority")
//   3570–4100  the receipt line and the two buttons fade up; focus moves to "See my plan"
// A click, tap or Escape anywhere jumps to the end (tl.progress(1)). Spotlight, parallax and the card's tilt: one
// rAF-throttled pointer listener with gsap.quickTo; off on touch (coarse pointers). Reduced motion: the final screen
// with one fade; no reveal, no 3D, the final numbers.
// "See my plan": the card shrinks and flies (Flip.fit) into the plan's card on Plans while the ink fades away; the card
// then lands as the current plan (Plans' own landing) and the sidebar meter refills (Sidebar.jsx waits for `flying`).
// Only transform, opacity, clip-path, filter and stroke animate.

const METRICS = [['prompts', 'prompt', 'Prompts'], ['competitors', 'competitor', 'Competitors'], ['logins', 'login', 'Logins']]
const limitsOf = (p) => [p.prompts != null && `${p.prompts}${p.promptsPlus ? '+' : ''} prompts`, p.competitors != null && `${p.competitors} competitors`, p.logins != null && `${p.logins} login${p.logins === 1 ? '' : 's'}`].filter(Boolean).join(' · ')

// the odometer's columns: each one a strip of digits from the old digit to the new, rolling as one would (a column
// that turns over many times shows one full turn, then lands); a column the old number didn't have starts blank
function columns(from, to) {
  const out = []
  const len = String(to).length
  for (let i = len - 1; i >= 0; i--) {
    const toN = Math.floor(to / 10 ** i)
    if (from == null) { out.push([String(toN % 10)]); continue }
    const fromN = Math.floor(from / 10 ** i)
    const blank = fromN === 0 && i > 0
    const steps = toN - fromN
    const d0 = fromN % 10
    const n = steps <= 0 ? 0 : steps > 10 ? 10 + ((toN % 10) - d0 + 10) % 10 : steps
    const seq = Array.from({ length: n + 1 }, (_, k) => String((d0 + k) % 10))
    if (blank) seq[0] = ' ' // a figure space keeps the column's width
    out.push(seq)
  }
  return out
}
function Odometer({ from, to }) {
  return (
    <span aria-hidden className="inline-flex tabular-nums">
      {columns(from, to).map((seq, i) => (
        <span key={i} className="block h-[1em] overflow-hidden">
          <span data-d="strip" data-steps={seq.length - 1} className="block">{seq.map((d, k) => <span key={k} className="block h-[1em] leading-none">{d}</span>)}</span>
        </span>
      ))}
    </span>
  )
}

const Grain = ({ id, opacity }) => (
  <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full mix-blend-overlay" style={{ opacity }}>
    <filter id={id}><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" /></filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
)

// SAMPLE brand for the card (owner's polish, 2026-11-29): a neutral made-up name and monogram, not a client and not a
// real company's logo. The rest of the mock still shows Dermasuri. The app puts the workspace's brand here.
const SAMPLE_BRAND = { name: 'Northfield' }
const Monogram = () => (
  <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0">
    <rect width="20" height="20" rx="5" fill="var(--done-faint)" />
    <path d="M6.5 14V6l7 8V6" fill="none" stroke="var(--done-fg)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
// Perplexity's mark, light on the ink (an approximation drawn here, like the other engine marks in icons.jsx)
const PerplexityMark = ({ size = 24 }) => (
  <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0">
    <g fill="none" stroke="var(--done-fg)" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 2v20M5 4.5l7 6.5 7-6.5M5 8.5h14v7l-7-6-7 6v-7zM5 15.5V20l7-6 7 6v-4.5" /></g>
  </svg>
)
// each engine's light or own-colour mark straight on the ink: 24px, no chips (the mono marks turn white here)
const EngineMark = ({ e }) => (
  <span className="grid size-6 place-items-center" style={{ '--color-icon-mono': 'var(--done-fg)' }}>
    {e.engine ? <PlatformIcon id={e.engine} size={24} /> : <PerplexityMark />}
  </span>
)

// "See my plan": the card leaves the Done screen (a copy on <body>, so it outlives the page) and flies into the plan's
// card on Plans, which then lands as the current plan
function flyToPlans(face, planId, go, wait = 0) {
  const r = face.getBoundingClientRect()
  const layer = document.createElement('div')
  layer.className = 'done-fly'
  const ink = document.createElement('div')
  ink.className = 'done-fly-ink'
  const card = face.cloneNode(true)
  card.querySelectorAll('[data-d]').forEach((el) => el.removeAttribute('data-d'))
  Object.assign(card.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', transform: 'none' })
  layer.append(ink, card)
  ink.style.opacity = '0' // the Done screen (same ink) shows through while its words fade
  document.body.append(layer)
  face.style.visibility = 'hidden'
  let land = null
  let tries = 0
  let finished = false
  const finish = () => { if (finished) return; finished = true; layer.remove(); setMoment({ flying: false }); land?.() }
  const seek = () => {
    const target = document.querySelector(`[data-plan="${planId}"]`)
    const tr = target?.getBoundingClientRect()
    if (!tr?.width) {
      if (++tries < 90) { requestAnimationFrame(seek); return }
      gsap.to(layer, { opacity: 0, duration: 0.3, onComplete: finish })
      return
    }
    // the card's own shape, as wide as the plan card, on its top: the card shrinks into it, then fades into the card
    const proxy = document.createElement('div')
    Object.assign(proxy.style, { position: 'fixed', left: `${tr.left}px`, top: `${tr.top}px`, width: `${tr.width}px`, height: `${tr.width / 1.586}px`, visibility: 'hidden' })
    layer.append(proxy)
    const tl = gsap.timeline({ onComplete: finish })
    tl.add(Flip.fit(card, proxy, { duration: 0.8, ease: 'power3.inOut', scale: true }), 0)
    tl.to(ink, { opacity: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
    tl.to(card, { opacity: 0, duration: 0.26, ease: 'power1.in' }, 0.6)
  }
  gsap.delayedCall(wait, () => { ink.style.opacity = '1'; land = go(); requestAnimationFrame(() => requestAnimationFrame(seek)) }) // now Plans draws under the layer
}

export default function DoneMoment({ plan, current, email, renews, onPlan, onDashboard, handoff = null }) {
  const root = useRef(null)
  const tlRef = useRef(null)
  const [said, setSaid] = useState('')
  const reduce = reducedMotion()
  const was = current && current.id !== plan.id ? current : null
  const head = `You’re on ${plan.name}`
  const newOnes = was ? plan.engines.filter((e) => !was.engines.some((o) => o.label === e.label)) : []
  const engines = [...plan.engines.filter((e) => !newOnes.includes(e)), ...newOnes]
  const hand = !reduce && handoff ? handoff : null

  useLayoutEffect(() => {
    const el = root.current
    const html = document.documentElement
    const overflow = html.style.overflow
    html.style.overflow = 'hidden'
    const sayT = setTimeout(() => setSaid(`Payment complete. ${head}.`), 120)
    const focusPlan = () => el.querySelector('[data-see-plan]')?.focus({ preventScroll: true })
    const ctx = gsap.context(() => {
      if (reduce) { gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none', onComplete: focusPlan }); return }
      const vw = window.innerWidth
      const vh = window.innerHeight
      const q = gsap.utils.selector(el)
      const one = (s) => q(s)[0]
      // measure the final layout first
      const slot = one('[data-d="seal"]').getBoundingClientRect()
      const cardBox = one('[data-d="flyer"]').getBoundingClientRect()
      const C = { x: cardBox.left + cardBox.width / 2, y: cardBox.top + cardBox.height / 2 }
      const tiles = q('[data-d="tile"]').map((t) => { const b = t.getBoundingClientRect(); return { t, x: b.left + b.width / 2, y: b.top + b.height / 2 } })

      const tl = gsap.timeline({ onComplete: focusPlan })
      tlRef.current = tl
      // 1. the handoff
      const S = hand ? 0.62 : 0.1
      if (hand) {
        const p = hand.panel
        // the panel itself (a copy on its own rect): it lifts with the panel, then gives way as it opens
        const copy = hand.panelEl?.cloneNode(true)
        if (copy) {
          copy.removeAttribute('data-cx-summary')
          copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
          Object.assign(copy.style, { position: 'absolute', left: `${p.left}px`, top: `${p.top}px`, width: `${p.width}px`, height: `${p.height}px`, margin: '0' })
          one('[data-d="ghost"]').append(copy)
          tl.to(copy, { opacity: 0, duration: 0.2, ease: 'power1.in' }, 0.14)
        }
        const b = hand.button
        const bx = b.left + b.width / 2
        const by = b.top + b.height / 2
        const R = Math.ceil(Math.hypot(Math.max(bx, vw - bx), Math.max(by, vh - by))) + 24
        tl.fromTo('[data-d="ghost"]', { clipPath: `inset(${p.top}px ${vw - p.right}px ${vh - p.bottom}px ${p.left}px round 16px)`, y: 0 }, { y: -6, duration: 0.18, ease: 'power2.out' }, 0)
          .to('[data-d="ghost"]', { clipPath: `inset(0px 0px 0px 0px round 0px)`, y: 0, duration: 0.56, ease: 'power3.inOut' }, 0.16)
          .fromTo('[data-d="ink"]', { clipPath: `circle(0px at ${bx}px ${by}px)` }, { clipPath: `circle(${R}px at ${bx}px ${by}px)`, duration: 0.72, ease: 'power2.inOut' }, 0.1)
          .set('[data-d="ink"]', { clipPath: 'none' })
          .set('[data-d="ghost"]', { autoAlpha: 0 }, 0.86)
      } else {
        tl.fromTo('[data-d="ink"]', { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'none' }, 0)
      }
      // 2. the seal, at the centre of the screen
      gsap.set('[data-d="seal"]', { x: vw / 2 - (slot.left + slot.width / 2), y: vh / 2 - (slot.top + slot.height / 2), scale: 2.6 })
      tl.fromTo('[data-d="seal"]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'none' }, S - 0.08)
        .fromTo('[data-d="ring"]', { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, S)
        .to('[data-d="seal-in"]', { scale: 1.12, duration: 0.14, ease: 'power2.out' }, S + 0.48)
        .to('[data-d="seal-in"]', { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)' }, S + 0.62)
        .fromTo('[data-d="check"]', { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.3, ease: 'power2.out' }, S + 0.5)
        .fromTo('[data-d="wave"]', { scale: 0.1, opacity: 0.8 }, { scale: 1.5, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: 0.14 }, S + 0.5)
        .to('[data-d="seal"]', { x: 0, y: 0, scale: 1, duration: 0.65, ease: 'power3.inOut' }, S + 0.85)
      // 3. the headline; the outlined word behind it
      const H = S + 0.9
      tl.fromTo('[data-d="ch"]', { yPercent: 115, opacity: 0, filter: 'blur(10px)' }, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 0.75, ease: 'expo.out', stagger: 0.026 }, H)
        .set('[data-d="ch"]', { clearProps: 'filter' }) // crisp text once it has landed
        .fromTo('[data-d="word"]', { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 1.6, ease: 'power2.out' }, S + 0.6)
      // 4. the plan card
      const Cd = H + 0.4
      tl.fromTo('[data-d="flyer"]', { autoAlpha: 0, y: Math.min(260, vh * 0.3), rotationX: 62, rotationY: -26, rotationZ: -9, scale: 0.68, transformPerspective: 1400 },
        { autoAlpha: 1, y: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1, duration: 1.1, ease: 'expo.out' }, Cd)
        .fromTo('[data-d="shadow"]', { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power2.out' }, Cd + 0.3)
        .fromTo('[data-d="sheen"]', { xPercent: -100, autoAlpha: 1 }, { xPercent: 100, duration: 0.9, ease: 'power2.inOut' }, Cd + 0.6)
        .set('[data-d="sheen"]', { autoAlpha: 0 })
        .call(() => { el.dataset.landed = '' }, null, Cd + 0.75)
      // 5. the upgrade, concrete
      const U = Cd + 0.6
      tl.fromTo('[data-d="stat"]', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.08 }, U)
      q('[data-d="stat"]').forEach((s, i) => {
        const strips = gsap.utils.toArray(s.querySelectorAll('[data-d="strip"]')).reverse()
        strips.forEach((st, k) => {
          const h = st.firstElementChild?.offsetHeight ?? 0
          tl.fromTo(st, { y: 0 }, { y: -h * Number(st.dataset.steps), duration: 0.95, ease: 'power3.inOut' }, U + 0.12 + i * 0.1 + k * 0.05)
        })
        const gain = s.querySelector('[data-d="gain"]')
        if (gain) tl.fromTo(gain, { autoAlpha: 0, x: -4 }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'power2.out' }, U + 1.0 + i * 0.1)
      })
      tl.fromTo('[data-d="engines-label"]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'none' }, U + 0.9)
      // the engines orbit the card, then settle into their row: on a circle round the card, sweeping 140°, the path
      // bending into the slot as it goes (only x / y move)
      const R0 = Math.min(vw * 0.3, 280)
      let at = U + 0.1
      tiles.forEach(({ t, x, y }, i) => {
        const fresh = t.hasAttribute('data-new')
        if (fresh && !tiles[i - 1]?.t.hasAttribute('data-new')) at += 0.15
        const th0 = (-90 + (i * 360) / tiles.length) * (Math.PI / 180)
        const sweep = 120 * (Math.PI / 180)
        const setX = gsap.quickSetter(t, 'x', 'px')
        const setY = gsap.quickSetter(t, 'y', 'px')
        const p = { k: 0 }
        const move = () => {
          const k = p.k
          const th = th0 + sweep * k
          const r = R0 * (1 - 0.35 * k)
          const s = k * k
          setX((1 - s) * (C.x + r * Math.cos(th)) + s * x - x)
          setY((1 - s) * (C.y + r * Math.sin(th)) + s * y - y)
        }
        tl.fromTo(p, { k: 0 }, { k: 1, duration: 0.8, ease: 'power2.out', onUpdate: move, onStart: move }, at)
          .fromTo(t, { autoAlpha: 0, scale: 0.5 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power2.out' }, at)
        if (fresh) {
          tl.fromTo(t.querySelector('[data-d="dot"]'), { scale: 0 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }, at + 0.72)
        }
        at += 0.07
      })
      // 6. the receipt and the buttons
      const F = U + 1.05
      tl.fromTo('[data-d="end"]', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: 0.08 }, F)

      // 7. the spotlight, the word's drift and the card's tilt follow the pointer (not on touch)
      if (!window.matchMedia('(pointer: coarse)').matches) {
        const spot = one('[data-d="spot"]')
        const half = spot.offsetWidth / 2
        gsap.set(spot, { x: vw / 2 - half, y: vh * 0.3 - half })
        const sx = gsap.quickTo(spot, 'x', { duration: 0.9, ease: 'power3' })
        const sy = gsap.quickTo(spot, 'y', { duration: 0.9, ease: 'power3' })
        const wx = gsap.quickTo('[data-d="drift"]', 'x', { duration: 1.6, ease: 'power3' })
        const wy = gsap.quickTo('[data-d="drift"]', 'y', { duration: 1.6, ease: 'power3' })
        const rx = gsap.quickTo('[data-d="tilt"]', 'rotationX', { duration: 0.7, ease: 'power3' })
        const ry = gsap.quickTo('[data-d="tilt"]', 'rotationY', { duration: 0.7, ease: 'power3' })
        gsap.set('[data-d="tilt"]', { transformPerspective: 1000 })
        let raf = 0
        let last = null
        const apply = () => {
          raf = 0
          const nx = last.clientX / vw - 0.5
          const ny = last.clientY / vh - 0.5
          sx(last.clientX - half); sy(last.clientY - half)
          wx(-nx * 48); wy(-ny * 28)
          if (el.dataset.landed != null && !el.dataset.leaving) { ry(nx * 16); rx(-ny * 11) }
        }
        const onMove = (e) => { last = e; if (!raf) raf = requestAnimationFrame(apply) }
        window.addEventListener('pointermove', onMove, { passive: true })
        return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
      }
      return undefined
    }, el)
    const onKey = (e) => { if (e.key === 'Escape') skip() }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(sayT); window.removeEventListener('keydown', onKey); ctx.revert(); tlRef.current = null; html.style.overflow = overflow }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const skip = () => { const tl = tlRef.current; if (tl && tl.progress() < 1) tl.progress(1) }
  const seePlan = (e) => {
    e.stopPropagation()
    skip()
    const el = root.current
    const face = el?.querySelector('[data-d="face"]')
    if (reduce || !face) { onPlan(); return }
    el.dataset.leaving = '1'
    gsap.set(el.querySelector('[data-d="tilt"]'), { rotationX: 0, rotationY: 0 })
    setMoment({ flying: true })
    // everything but the card steps back (250ms), then the card flies
    gsap.to(el.querySelectorAll('[data-d="seal"], h1, [data-d="stat"], [data-d="engines-label"], [data-d="tile"], [data-d="end"], [data-d="word"], [data-d="shadow"]'), { autoAlpha: 0, duration: 0.25, ease: 'power1.out' })
    flyToPlans(face, plan.id, () => onPlan({ defer: true }), 0.25)
  }
  const toDashboard = (e) => { e.stopPropagation(); onDashboard() }

  return (
    <div ref={root} onClick={skip} className="done fixed font-sans inset-0 z-[60] overflow-y-auto overflow-x-hidden text-[var(--done-fg)]">
      <p role="status" aria-live="polite" className="sr-only">{said}</p>
      {/* the summary panel, opening to the screen (a copy of the panel on its own rect would be the shared element;
          its colour is enough at this speed) */}
      {hand && <div data-d="ghost" aria-hidden className="pointer-events-none fixed inset-0 bg-[var(--cx-panel)]" style={{ clipPath: `inset(${hand.panel.top}px ${window.innerWidth - hand.panel.right}px ${window.innerHeight - hand.panel.bottom}px ${hand.panel.left}px round 16px)` }} />}
      {/* the ink: a faint grain, the spotlight, the outlined word, the shockwaves */}
      <div data-d="ink" aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden bg-[var(--done-ink)]" style={hand ? { clipPath: 'circle(0px at 50% 50%)' } : undefined}>
        <div data-d="spot" className="absolute left-0 top-0 size-[760px] rounded-full bg-[var(--done-spot)] blur-[110px] will-change-transform" />
        <Grain id="done-grain" opacity={0.07} />
        <div data-d="drift" className="absolute inset-x-0 top-[34%] -translate-y-1/2 flex justify-center will-change-transform">
          <span data-d="word" className="done-word whitespace-nowrap text-[clamp(110px,21vw,380px)] leading-none font-bold tracking-[-0.045em]">{plan.name.toUpperCase()}</span>
        </div>
        {[0, 1, 2].map((i) => <span key={i} data-d="wave" className="absolute left-1/2 top-1/2 -ml-[700px] -mt-[700px] size-[1400px] rounded-full border-[3px] border-[var(--done-wave)] opacity-0" />)}
      </div>

      <div className="relative flex min-h-full flex-col items-center justify-center px-6 py-8 text-center">
        {/* the seal */}
        <div data-d="seal" aria-hidden className="relative size-14">
          <svg data-d="seal-in" viewBox="0 0 56 56" className="block size-14 overflow-visible">
            <circle cx="28" cy="28" r="24" fill="none" stroke="var(--done-faint)" strokeWidth="4.5" />
            <circle data-d="ring" cx="28" cy="28" r="24" fill="none" stroke="var(--done-fg)" strokeWidth="4.5" strokeLinecap="round" pathLength="100" strokeDasharray="100" transform="rotate(-90 28 28)" />
            <path data-d="check" d="M18.5 28.8l6.4 6.4 12.6-13" fill="none" stroke="var(--done-fg)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" pathLength="100" strokeDasharray="100" />
          </svg>
        </div>

        {/* the headline: each letter rises out of its word's mask */}
        <h1 aria-label={head} className="relative mt-5 text-headline md:mt-6 md:text-display">
          {head.split(' ').map((w, i) => (
            <span key={i} aria-hidden>
              {i > 0 && ' '}
              <span className="-mx-[0.08em] -my-[0.12em] inline-block overflow-hidden whitespace-nowrap px-[0.08em] py-[0.12em] align-bottom">
                {[...w].map((ch, k) => <span key={k} data-d="ch" className="inline-block">{ch}</span>)}
              </span>
            </span>
          ))}
        </h1>

        {/* the plan card */}
        <div className="done-card-w relative z-[2] mt-7 md:mt-9">
          <span data-d="shadow" aria-hidden className="absolute inset-x-[8%] -bottom-6 h-10 rounded-[50%] bg-[var(--done-floor)] blur-2xl" />
          <div data-d="flyer" className="relative">
            <div data-d="tilt" className="relative">
              <div data-d="face" className="relative aspect-[1.586] w-full overflow-hidden rounded-[20px] border border-[var(--done-line)] bg-[var(--done-card)] text-left text-[var(--done-fg)] shadow-[var(--done-card-shadow)]">
                <Grain id="done-card-grain" opacity={0.1} />
                <span data-d="sheen" aria-hidden className="done-sheen pointer-events-none absolute inset-0 opacity-0" />
                <div className="relative flex h-full flex-col justify-between p-7">
                  <Logo size={24} />
                  <div>
                    <p className="text-headline">{plan.name}</p>
                    <p className="mt-2 flex items-center gap-2 text-body font-medium"><Monogram />{SAMPLE_BRAND.name}</p>
                  </div>
                  <p className="text-small text-[var(--done-muted)] tabular-nums">{limitsOf(plan)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* the upgrade made concrete: one row, old → new, the gain beside the number */}
        <div className="relative z-[1] mt-10 grid w-full max-w-[560px] grid-cols-3 divide-x divide-[var(--done-line)] md:mt-11">
          {METRICS.map(([k, , label]) => {
            const to = plan[k]
            if (to == null) return null
            const from = was ? was[k] : null
            const up = from != null && from < to
            return (
              <div key={k} data-d="stat" className="flex min-w-0 flex-col items-center px-2">
                <span className="flex items-baseline gap-1.5">
                  <span className="text-kpi tabular-nums"><span className="sr-only">{to}</span><Odometer from={!reduce && up ? from : null} to={to} /></span>
                  {up && <span data-d="gain" className="text-small font-medium text-[var(--done-up)] tabular-nums">+{to - from}</span>}
                </span>
                {up && <span className="mt-1 text-small text-[var(--done-muted)] tabular-nums">was {from}</span>}
                <span className="text-small text-[var(--done-muted)]">{label}</span>
              </div>
            )
          })}
        </div>

        {/* the engines, the new ones last (a green dot: new on this plan) */}
        <div className="relative z-[1] mt-9 flex flex-col items-center">
          <ul aria-label={`AI engines: ${engines.map((e) => e.label).join(', ')}`} className="flex flex-wrap justify-center gap-5">
            {engines.map((e) => {
              const fresh = newOnes.includes(e)
              const tip = fresh ? `${e.label}, new on ${plan.name}` : e.label
              return (
                <li key={e.label} data-d="tile" data-new={fresh ? '' : undefined} title={fresh ? `New on ${plan.name}` : e.label} aria-label={tip} className="relative">
                  <EngineMark e={e} />
                  {fresh && <span data-d="dot" aria-hidden className="absolute -right-1 -top-1 size-2 rounded-full bg-[var(--done-up)] ring-2 ring-[var(--done-ink)]" />}
                </li>
              )
            })}
          </ul>
          <span data-d="engines-label" className="mt-3 text-small text-[var(--done-muted)]">{plan.enginesLabel}</span>
        </div>

        {/* the receipt and the way on */}
        <p data-d="end" className="relative mt-8 max-w-[480px] text-small text-[var(--done-muted)] text-pretty">Payment received. Your receipt is on its way to {email}. Renews {shortDate(renews)}.</p>
        <div data-d="end" className="relative mt-5 flex w-full max-w-[342px] flex-col gap-2 sm:w-auto sm:max-w-none sm:flex-row-reverse">
          <button type="button" data-see-plan data-cx-see-plan onClick={seePlan} className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--done-fg)] px-6 text-small font-medium text-[var(--done-ink)] outline-none transition-transform duration-150 active:scale-[.97] focus-visible:ring-2 focus-visible:ring-[var(--done-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--done-ink)]">See my plan</button>
          <button type="button" onClick={toDashboard} className="inline-flex h-11 items-center justify-center rounded-full border border-[var(--done-faint)] px-6 text-small font-medium outline-none transition-colors duration-150 hover:bg-[var(--done-faint)] focus-visible:ring-2 focus-visible:ring-[var(--done-fg)]">Go to the dashboard</button>
        </div>
      </div>
    </div>
  )
}
