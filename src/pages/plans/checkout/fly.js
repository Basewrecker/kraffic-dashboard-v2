import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { setMoment } from '../../../billing/moment.js'

gsap.registerPlugin(Flip)

// "See my plan" from the Done screens: each card leaves the ink screen (a copy on <body>, so it outlives the page) and
// shrinks (Flip.fit) into the top of its plan's card on Plans while the ink fades away; then Plans' own landing runs.
//   items  [{ face, planId }]   the card element(s) on the ink screen and the plan card each one lands in
//   go     () => land | null    navigates to Plans (Plans draws under the layer); returns the landing to run on arrival
//   wait   seconds before the flight (the screen's other parts fade first)
// The sidebar plan meter waits for `flying` (Sidebar.jsx).
// the opacity the card is seen at (its own times its wrappers', e.g. the calm screen's dimmed next plan)
const seenOpacity = (el) => { let o = 1; for (let n = el; n && n !== document.body; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
export function flyToPlans(items, go, wait = 0) {
  const layer = document.createElement('div')
  layer.className = 'done-fly'
  const ink = document.createElement('div')
  ink.className = 'done-fly-ink'
  ink.style.opacity = '0' // the ink screen (same colour) shows through while its words fade
  layer.append(ink)
  const cards = items.map(({ face, planId }) => {
    const r = face.getBoundingClientRect()
    const card = face.cloneNode(true)
    card.querySelectorAll('[data-d]').forEach((el) => el.removeAttribute('data-d'))
    card.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
    // laid out at its own size, scaled to what's seen (the calm screen draws the next plan's card at 90%)
    Object.assign(card.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${face.offsetWidth}px`, height: `${face.offsetHeight}px`, margin: '0', transformOrigin: '0 0', transform: `scale(${r.width / (face.offsetWidth || r.width)})`, opacity: String(seenOpacity(face)) })
    layer.append(card)
    return { card, planId, face }
  })
  document.body.append(layer)
  cards.forEach(({ face }) => { face.style.visibility = 'hidden' })
  setMoment({ flying: true })
  let land = null
  let tries = 0
  let finished = false
  const finish = () => { if (finished) return; finished = true; layer.remove(); setMoment({ flying: false }); land?.() }
  const seek = () => {
    const targets = cards.map(({ planId }) => document.querySelector(`[data-plan="${planId}"]`)?.getBoundingClientRect())
    if (targets.some((t) => !t?.width)) {
      if (++tries < 90) { requestAnimationFrame(seek); return }
      gsap.to(layer, { opacity: 0, duration: 0.3, onComplete: finish })
      return
    }
    const tl = gsap.timeline({ onComplete: finish })
    tl.to(ink, { opacity: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
    cards.forEach(({ card }, i) => {
      const tr = targets[i]
      // the card's own shape, as wide as the plan card, on its top: the card shrinks into it, then fades into the card
      const proxy = document.createElement('div')
      Object.assign(proxy.style, { position: 'fixed', left: `${tr.left}px`, top: `${tr.top}px`, width: `${tr.width}px`, height: `${tr.width / 1.586}px`, visibility: 'hidden' })
      layer.append(proxy)
      tl.add(Flip.fit(card, proxy, { duration: 0.8, ease: 'power3.inOut', scale: true }), i * 0.08)
      tl.to(card, { opacity: 0, duration: 0.26, ease: 'power1.in' }, 0.6 + i * 0.08)
    })
  }
  gsap.delayedCall(wait, () => { ink.style.opacity = '1'; land = go(); requestAnimationFrame(() => requestAnimationFrame(seek)) })
}
