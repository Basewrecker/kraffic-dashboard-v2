import { PlatformIcon } from '../dashboard/icons'
import { EdgeTip } from '@/components/mock-overview/content-tip'
import { FOUND_IN_ICON, FOUND_WORDS, foundInStates, foundInTip } from './foundInRules'

// as the app (owner, 2026-11-30): the one engine icon group for every table (the rules are in foundInRules.js). All the
// account's engines, same slot in every row, 16px icons 8px apart, left-aligned under the column header:
//   found        the logo in full colour
//   not found    the same logo in grey at 25%
//   not scanned  the grey logo inside a dashed ring (the engine has no result for this prompt: a gap, not "not found")
// Each icon has its name for screen readers and the shared tooltip (EdgeTip) on hover: "Found in ChatGPT" /
// "Not found in ChatGPT" / "No ChatGPT result in the latest scan". Not tab stops: a table has hundreds of them.
//   engines   the account's engine list ([{ id, name, full }], brandViews' ENGINES)
//   found     the engines the row's brand is found in (platform or engine ids)
//   answered  the engines with a result for the prompt, when the row knows (else null)
//   words     other wording for the same marks ({ found: 'Cited by', notFound: 'Not cited by' })
const DIM = 'opacity-25 grayscale'
const RING = 'rounded-full outline-dashed outline-1 outline-offset-1 outline-stone-400'

export default function FoundIn({ engines, found, answered = null, words = FOUND_WORDS, className = '' }) {
  const nameOf = (id) => { const e = engines.find((x) => x.id === id); return e?.full ?? e?.name ?? id }
  return (
    <span data-found-in className={`flex shrink-0 items-center gap-2 ${className}`}>
      {foundInStates({ engines: engines.map((e) => e.id), found, answered }).map(({ id, state }) => {
        const text = foundInTip(state, nameOf(id), words)
        return (
          <EdgeTip key={id} tip={text} focusable={false} className="flex shrink-0">
            <span role="img" aria-label={text} data-engine={id} data-state={state} className={`flex h-4 w-4 shrink-0 items-center justify-center ${state === 'not-scanned' ? RING : ''}`}>
              <span className={`flex ${state === 'found' ? '' : DIM}`}><PlatformIcon id={id} size={FOUND_IN_ICON} /></span>
            </span>
          </EdgeTip>
        )
      })}
    </span>
  )
}
