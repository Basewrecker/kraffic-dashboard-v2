// as the app (owner, 2026-11-30): the "Found in" engine icons. Every engine the account lists gets a slot in every row,
// in one fixed order, so the icons line up down the column and under the header: Google AI Overview, Gemini, ChatGPT,
// Claude, then any other engine the account has (Google AI Mode, Grok, …) in the order the list gives them.
export const FOUND_IN_FIRST = ['aio', 'gemini', 'chatgpt', 'claude']
export const FOUND_IN_ICON = 16 // px, the one icon size
export const FOUND_IN_GAP = 8 // px between icons (gap-2)

export function foundInOrder(engineIds) {
  const ids = [...new Set(engineIds)]
  return [...FOUND_IN_FIRST.filter((e) => ids.includes(e)), ...ids.filter((e) => !FOUND_IN_FIRST.includes(e))]
}

// the prompt rows name Google AI Overview 'google' (a platform id); the engine list and the icons call it 'aio'
export const engineOfPlatform = (p) => (p === 'google' ? 'aio' : p)

// one entry per listed engine, in the fixed order:
//   'found'        the row's brand is in that engine's answer
//   'not-found'    the engine answered and the brand isn't in it
//   'not-scanned'  the engine has no result for this prompt in the latest scan (only when `answered` is known: a gap,
//                  never "not found")
// found / answered: platform or engine ids. answered null: the row can't tell which engines answered (two states only).
export function foundInStates({ engines, found = [], answered = null }) {
  const has = new Set((found || []).map(engineOfPlatform))
  const ran = answered ? new Set(answered.map(engineOfPlatform)) : null
  return foundInOrder(engines).map((id) => ({ id, state: has.has(id) ? 'found' : ran && !ran.has(id) ? 'not-scanned' : 'not-found' }))
}

export const FOUND_WORDS = { found: 'Found in', notFound: 'Not found in' }
export function foundInTip(state, name, words = FOUND_WORDS) {
  if (state === 'found') return `${words.found} ${name}`
  if (state === 'not-scanned') return `No ${name} result in the latest scan`
  return `${words.notFound} ${name}`
}

// the icon group's width for n engines, in px (a column adds its cell padding)
export const foundInWidth = (n) => (n > 0 ? n * FOUND_IN_ICON + (n - 1) * FOUND_IN_GAP : 0)
