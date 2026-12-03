// The Plans card row's columns from 1101px (owner, 2026-12-01; breakpoint as the app, 2026-12-02): every tab's cards share one width, set by the tab with
// the most plans, but never more than 4 across; a tab with more plans wraps onto further rows at the same width, and a
// tab with fewer keeps the shared width, left-aligned. counts: the number of plans in each tab.
export const MAX_PER_ROW = 4
// The row's grid. The two ranges don't overlap (2 per row only up to 1100px): with a plain `md:grid-cols-2` beside the
// 1101px rule, which one wins depends on the order the CSS is written in, and the cards came out 2 per row at 1440.
export const PLAN_ROW_GRID = 'grid grid-cols-1 md:max-[1100px]:grid-cols-2 min-[1101px]:grid-cols-[repeat(var(--plan-cols),minmax(0,1fr))]'
export const planCols = (counts) => Math.max(1, Math.min(MAX_PER_ROW, Math.max(0, ...counts)))

// ?more=N (mock preview only): N extra sample plans in the tab on show, copies of its last plan, to see a tab of 5–8
export function withPreviewPlans(plans, n) {
  const k = Math.max(0, Math.min(8, Number(n) || 0))
  if (!k || !plans.length) return plans
  const last = plans.at(-1)
  return [...plans, ...Array.from({ length: k }, (_, i) => ({ ...last, id: `preview-${i + 1}`, name: `Sample ${i + 1}`, tag: undefined }))]
}
