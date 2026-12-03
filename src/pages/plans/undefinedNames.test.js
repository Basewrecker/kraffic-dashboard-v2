// Run with: npm test. No file of the Plans and Billing pages uses a name it never declares or imports. (2026-12-03: a
// removed `blocked` was still read in PlansPage's card action, so Plans crashed in the processing, payment-started,
// cancelling and past-due states. The build doesn't catch that; this does.)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { parse } = require('@babel/parser')
const traverse = require('@babel/traverse').default

// what the browser and the language give every file
const GIVEN = new Set(['window', 'document', 'navigator', 'console', 'localStorage', 'sessionStorage', 'location', 'history', 'fetch', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader', 'FormData',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'queueMicrotask', 'structuredClone', 'matchMedia', 'getComputedStyle', 'innerWidth', 'innerHeight', 'performance', 'crypto',
  'Object', 'Array', 'String', 'Number', 'Boolean', 'Symbol', 'BigInt', 'Math', 'Date', 'JSON', 'Promise', 'Map', 'Set', 'WeakMap', 'WeakSet', 'RegExp', 'Error', 'TypeError', 'RangeError', 'Intl', 'Infinity', 'NaN', 'undefined', 'globalThis',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI', 'CSS', 'Node', 'Element', 'HTMLElement', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent',
  'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'AbortController', 'Image', 'alert', 'confirm', 'process', 'arguments'])

const here = path.dirname(fileURLToPath(import.meta.url))
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(jsx|js)$/.test(e.name) && !e.name.endsWith('.test.js') ? [path.join(dir, e.name)] : []))
// the names a file reads without declaring or importing them
export function undeclared(file) {
  const ast = parse(readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] })
  let names = []
  traverse(ast, { Program(p) { names = Object.keys(p.scope.globals).filter((n) => !GIVEN.has(n)); p.stop() } })
  return names
}

test('the Plans and Billing pages use no name they don’t declare', () => {
  const files = [...walk(here), ...walk(path.join(here, '../../billing')), ...walk(path.join(here, '../../plan'))]
  assert.ok(files.length > 20, 'the pages were found')
  const bad = files.map((f) => [path.relative(path.join(here, '../..'), f), undeclared(f)]).filter(([, n]) => n.length)
  assert.deepEqual(bad, [])
})
