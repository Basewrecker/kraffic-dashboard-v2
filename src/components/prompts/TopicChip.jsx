import { useState } from 'react'
import Chip from '../ui/Chip'
import { chipClass } from '../ui/chips'
import CategorySelect from './CategorySelect'
import { saveTopic } from './addTopic'
import { UNCATEGORIZED, deleteCategory } from '../../store/categories'
import { promptActions, promptCategories, topicCounts } from '../../data/mock'

// as the app (owner, 2026-11-30): a prompt's topic as a chip (ui/chips.js). A real topic: the neutral chip, "…" when it
// is cut (data-cut). "Uncategorized": the dashed chip, which reads as missing. No topic at all (topics can't be stored,
// or the row has none): nothing.
export function TopicChip({ topic, className = '' }) {
  if (!topic) return null
  if (topic === UNCATEGORIZED) return <Chip kind="missing" data-topic-missing className={className}>{UNCATEGORIZED}</Chip>
  return <Chip kind="topic" data-topic-pill className={className}><span className="block min-w-0 truncate" data-cut>{topic}</span></Chip>
}

// can this prompt get a topic here? Topics are stored for the brand, and the prompt itself is saved
export const canAddTopic = (promptId) => promptActions.canManageCategories && promptId != null && !String(promptId).startsWith('tmp')

// "Uncategorized" as a button: on hover or keyboard focus it reads "+ Add topic", and a click opens Prompt Hub's topic
// picker (CategorySelect: search, pick or create) for that one prompt. Both labels share one grid cell, so the chip is
// as wide as the wider one and nothing moves on hover. The pick shows at once; the save goes through promptActions
// (addTopic.js). A failed save puts "Uncategorized" back with "Not saved · Retry" beside it (the reason on hover).
//   promptId   the tracked prompt's id · prompt: its text (the button's name) · counts: prompts per topic (the picker)
//   onSaved(name)   the page keeps the new topic in its own rows
const BOTH = 'col-start-1 row-start-1'
export function AddTopicChip({ promptId, prompt, counts = null, onSaved = null }) {
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState(null) // { name, message }
  const save = (name) => {
    if (!name || name === UNCATEGORIZED) return
    setPicked(name)
    setError(null)
    saveTopic(promptActions, [promptId], name, { known: (n) => promptCategories.includes(n), forget: deleteCategory })
      .then(() => onSaved?.(name))
      .catch((err) => { setPicked(null); setError({ name, message: err?.message || 'Couldn’t save this topic' }) })
  }
  if (picked) return <TopicChip topic={picked} />
  return (
    // the picker's menu is a portal: its clicks still reach this span in React, and must not open the row
    <span className="inline-flex min-w-0 items-center gap-1.5" data-stop-row data-add-topic onClick={(e) => e.stopPropagation()}>
      <CategorySelect
        value={UNCATEGORIZED}
        onChange={save}
        counts={counts ?? topicCounts()}
        manage={false}
        triggerLabel={`${UNCATEGORIZED}: add a topic to “${prompt}”`}
        triggerClassName={`group/addtopic ${chipClass('missing', 'inline-grid')} cursor-pointer outline-none transition-colors duration-150 hover:border-[var(--color-line-strong)] hover:text-stone-900 focus-visible:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus`}
        triggerContent={(
          <>
            <span className={`${BOTH} group-hover/addtopic:invisible group-focus-visible/addtopic:invisible`}>{UNCATEGORIZED}</span>
            <span aria-hidden className={`${BOTH} invisible text-center group-hover/addtopic:visible group-focus-visible/addtopic:visible`}>+ Add topic</span>
          </>
        )}
      />
      {error && (
        <span role="alert" title={error.message} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] leading-4">
          <span className="text-negative">Not saved</span>
          <button type="button" onClick={() => save(error.name)} className="rounded font-medium text-ink underline underline-offset-4 outline-none hover:opacity-75 focus-visible:ring-2 focus-visible:ring-focus">Retry</button>
        </span>
      )}
    </span>
  )
}
