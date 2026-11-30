import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { INK_TEXT, WHITE_TEXT, contrast, textOn } from './tierText.js'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
const TIERS = ['visibility', 'growth', 'authority', 'enterprise']
// every declaration of a token, in file order: [light, dark (data-theme), dark (media query)]
const all = (name) => [...css.matchAll(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`, 'g'))].map((m) => m[1].toUpperCase())

test('textOn: ink on a light fill, white on a deep one', () => {
  assert.equal(textOn('#FFFFFF'), INK_TEXT)
  assert.equal(textOn('#000000'), WHITE_TEXT)
  assert.equal(textOn('#8984EB'), INK_TEXT) // Visibility, light: white would be 3.2:1
  assert.equal(textOn('#4F46E5'), WHITE_TEXT) // Authority, light: the brand indigo
})
test('the tier ramp: three declarations of each tier, one hue, lightest to deepest in both themes', () => {
  for (const i of [0, 1, 2]) {
    const steps = TIERS.map((t) => all(`--tier-${t}`)[i])
    assert.ok(steps.every(Boolean), `block ${i} has all four tiers`)
    for (let k = 1; k < steps.length; k++) assert.ok(contrast(steps[k], '#FFFFFF') > contrast(steps[k - 1], '#FFFFFF'), `${TIERS[k]} is deeper than ${TIERS[k - 1]} (block ${i})`)
  }
  assert.deepEqual(TIERS.map((t) => all(`--tier-${t}`)[1]), TIERS.map((t) => all(`--tier-${t}`)[2]), 'the two dark blocks agree')
})
test('the text inside a tier bar: index.css --tier-on-* is what textOn picks, and reaches 4.5:1', () => {
  for (const t of TIERS) {
    const fills = all(`--tier-${t}`), on = all(`--tier-on-${t}`)
    assert.equal(on.length, 3, `--tier-on-${t} in the light and both dark blocks`)
    fills.forEach((fill, i) => {
      assert.equal(on[i], textOn(fill), `--tier-on-${t} (block ${i}) for ${fill}`)
      assert.ok(contrast(fill, on[i]) >= 4.5, `${t} ${fill} with ${on[i]}: ${contrast(fill, on[i]).toFixed(2)}:1`)
    })
  }
})
test('the small tier mark: 3:1 or more against its background in each theme', () => {
  for (const t of TIERS) {
    const [light, dark] = all(`--tier-${t}`)
    for (const bg of ['#FFFFFF', '#FAFAF9']) assert.ok(contrast(light, bg) >= 3, `${t} ${light} on ${bg}`)
    for (const bg of ['#000000', '#111111', '#0A0A0A']) assert.ok(contrast(dark, bg) >= 3, `${t} ${dark} on ${bg}`)
  }
})
