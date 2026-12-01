// as the app (owner, 2026-11-30): the one look for the small tags in prompt rows (Prompt mix, Visible prompts, Prompt
// Hub's Topic cell, the competitor view's tables), so the three kinds read the same everywhere. Existing tokens only:
//   status  "New": the Beta tag's violet tint (--beta-bg) with its text (--beta-fg), medium weight. A status.
//   missing "Uncategorized": the dashed "add" border (--dashed-border, as Brand Setup's dashed add chip), no fill,
//           muted text. Reads as "nothing here yet", not as a topic.
//   topic   a real topic: the neutral tint with a 1px line, regular text.
// All three: 22px tall, 12px text, 6px radius, 8px side padding; chips sit 6px apart (CHIP_GAP), with no "·" between.
const SHAPE = 'h-[22px] items-center rounded-md px-2 text-[12px] leading-none whitespace-nowrap'
export const CHIP = `inline-flex ${SHAPE}`
export const CHIP_KIND = {
  status: 'shrink-0 bg-[var(--beta-bg)] font-medium text-[var(--beta-fg)]',
  missing: 'shrink-0 border border-dashed border-[var(--dashed-border)] bg-transparent font-normal text-stone-500',
  topic: 'min-w-0 max-w-full border border-line bg-tint font-normal text-stone-700',
}
export const CHIP_GAP = 'gap-1.5'
// display: 'inline-grid' for the chip that stacks two labels in one cell ("Uncategorized" / "+ Add topic")
export const chipClass = (kind, display = 'inline-flex') => `${display} ${SHAPE} ${CHIP_KIND[kind] ?? CHIP_KIND.topic}`
