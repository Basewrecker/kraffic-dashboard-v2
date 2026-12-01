import { chipClass } from './chips'

// as the app (owner, 2026-11-30): the shared tag for prompt rows; the three kinds and their tokens are in chips.js.
export default function Chip({ kind = 'topic', className = '', children, ...rest }) {
  return <span data-chip={kind} className={`${chipClass(kind)} ${className}`} {...rest}>{children}</span>
}

// "New": first seen on the latest sync (Prompt mix, Visible prompts)
export function NewChip({ className = '' }) {
  return <Chip kind="status" className={className}>New</Chip>
}
