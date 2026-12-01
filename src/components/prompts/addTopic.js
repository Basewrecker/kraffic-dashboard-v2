// as the app (owner, 2026-11-30): the save behind "+ Add topic" on an Uncategorized prompt, through Prompt Hub's own
// actions (promptActions: onAddCategory for a topic typed in the picker, then onSetCategory to put the prompt in it). A
// new topic is saved first: the assign needs it. known(name): the topic is already stored. forget(name): a new topic
// that couldn't be saved leaves the picker's list again.
export async function saveTopic(actions, ids, name, { known, forget } = {}) {
  if (known && !known(name)) {
    try { await actions.onAddCategory(name) } catch (err) { forget?.(name); throw err }
  }
  await actions.onSetCategory(ids, name)
}
