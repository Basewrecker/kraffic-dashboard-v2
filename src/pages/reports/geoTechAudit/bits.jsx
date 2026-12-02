import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, FileText, Gauge, Network, Route, Share2, UserPlus } from 'lucide-react'
import SiteLogo from '../../../components/ui/SiteLogo'
import ActionMenu from '../../../components/audit/ActionMenu'
import { seedMembers } from '../../team/team'
import { plural } from '../../../data/geoTechAudit'
import { t3 } from './parts'

// Round 2's small pieces: area icons, the change pill, the sparkline, the score ring, avatars and the favicon stack.
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// each area's icon in a tile of its own muted accent (--area-<id>)
export const AREA_ICON = { crawlability: Route, structure: Network, onpage: FileText, social: Share2, performance: Gauge }
export function AreaIcon({ id, size = 32 }) {
  const Icon = AREA_ICON[id]
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-lg" style={{ width: size, height: size, color: `var(--area-${id})`, background: `color-mix(in srgb, var(--area-${id}) var(--area-tile-mix), transparent)` }}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.75} />
    </span>
  )
}
export const AreaDot = ({ id }) => <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--area-${id})` }} />

// a change since the audit before. For findings fewer is better (green ↘), more is worse (red ↗); higherIsBetter
// (the health score): up is green ↗, down is red ↘. Same = grey; null = no audit before
export function ChangePill({ change, unit = '', higherIsBetter = false }) {
  if (change == null) return <span className={`text-[13px] ${t3}`}>—</span>
  const good = higherIsBetter ? change > 0 : change < 0, bad = higherIsBetter ? change < 0 : change > 0
  const Icon = change < 0 ? ArrowDownRight : change > 0 ? ArrowUpRight : null
  return (
    <span className={`inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-[12px] leading-4 font-semibold tabular-nums ${good ? 'bg-[var(--rep-up-bg)] text-[var(--rep-up-fg)]' : bad ? 'bg-[var(--rep-down-bg)] text-[var(--rep-down-fg)]' : 'bg-tint text-stone-600'}`}>
      {Icon && <Icon size={13} strokeWidth={2.25} aria-hidden />}{change === 0 ? 'Same' : `${change > 0 ? '+' : '−'}${Math.abs(change)}`}{change === 0 ? '' : unit}
      <span className="sr-only">{good ? ' fewer' : bad ? ' more' : ' no change'}</span>
    </span>
  )
}

// a small line of values, oldest → newest, its last point dotted; draws in on first load (.gta-draw)
export function Sparkline({ values, w = 96, h = 28, i = 0, label }) {
  if (!values?.length) return null
  const max = Math.max(1, ...values), min = 0
  const x = (k) => (values.length === 1 ? w / 2 : 3 + (k * (w - 6)) / (values.length - 1))
  const y = (v) => h - 4 - ((v - min) / (max - min || 1)) * (h - 8)
  const d = values.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const len = values.reduce((n, v, k) => (k ? n + Math.hypot(x(k) - x(k - 1), y(v) - y(values[k - 1])) : 0), 0)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="shrink-0 overflow-visible">
      <path d={d} fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="gta-draw" style={{ '--len': Math.ceil(len), '--i': i }} />
      <circle cx={x(values.length - 1)} cy={y(values.at(-1))} r="2.5" fill="var(--ink)" />
    </svg>
  )
}

// a ring that fills to value/max once on first load (reduced motion: already full)
export function Ring({ value, max = 100, size = 112, stroke = 10, color = 'var(--ink)', children, label }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  const [shown, setShown] = useState(reduced() ? value : 0)
  useEffect(() => { const t = requestAnimationFrame(() => setShown(value)); return () => cancelAnimationFrame(t) }, [value])
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--data-track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, (shown ?? 0) / max)))} className="gta-fill" />
      </svg>
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  )
}

// "New": the tinted chip (Prompt Hub's)
export const NewChip = () => <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-tint px-2 text-[12px] leading-none font-medium text-ink">New</span>

// ---- people: the Team page's members (initials: the mock has no photos)
export const TEAM = seedMembers('normal')
const initials = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
export function Avatar({ member, size = 24 }) {
  if (!member) {
    return <span aria-hidden className="grid shrink-0 place-items-center rounded-full border border-dashed border-[var(--color-line-strong)] text-stone-500" style={{ width: size, height: size }}><UserPlus size={Math.round(size * 0.5)} /></span>
  }
  return <span aria-hidden title={member.name} className="grid shrink-0 place-items-center rounded-full bg-tint text-[10px] font-semibold text-stone-700 ring-1 ring-line" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>{initials(member.name)}</span>
}
// the owner: an avatar (or a dashed slot) that opens a menu of the team
export function OwnerPicker({ ownerId, onChange, title }) {
  const member = TEAM.find((m) => m.id === ownerId) ?? null
  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex">
      <ActionMenu label={member ? `Owner of “${title}”: ${member.name}` : `Assign “${title}”`} heading="Owner"
        className="grid h-8 w-8 place-items-center rounded-full outline-none transition-colors duration-150 hover:bg-tint focus-visible:ring-2 focus-visible:ring-focus"
        items={[...TEAM.map((m) => ({ label: m.you ? `${m.name} (you)` : m.name, checked: m.id === ownerId, onClick: () => onChange(m.id) })), ...(member ? [{ label: 'Unassign', onClick: () => onChange(null) }] : [])]}>
        <Avatar member={member} />
      </ActionMenu>
    </span>
  )
}

// pages as an avatar-style stack of favicons, at most 3, then "+n"
export function FaviconStack({ pages, domain }) {
  const shown = pages.slice(0, 3)
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex -space-x-1.5" aria-hidden>
        {shown.map((p) => <span key={p.key} className="rounded-full ring-2 ring-[var(--color-surface)]"><SiteLogo domain={domain} name={p.title ?? p.path} className="h-5 w-5 rounded-full" initialClass="text-[9px]" /></span>)}
      </span>
      <span className="text-[13px] leading-[18px] tabular-nums text-stone-600">{pages.length > 3 ? `+${pages.length - 3}` : ''}<span className="sr-only">{plural(pages.length, 'page')}</span></span>
    </span>
  )
}
