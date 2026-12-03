import { useId, useMemo, useState } from 'react'
import { Lock, Plus } from 'lucide-react'
import PromptTable from '../../../components/dashboard/PromptTable'
import { PlatformIcon } from '../../../components/dashboard/icons'
import { MenuSelect } from '../../../components/ui/MenuSelect'
import Checkbox from '../../../components/ui/Checkbox'
import { TopicChip } from '../../../components/prompts/TopicChip'
import SiteLogo from '../../../components/ui/SiteLogo'
import { fieldCls } from '../../../components/firstSetup/ui'
import LimitTip from '../../../plan/LimitTip'
import { Btn, TextLink } from '../../../billing/ui.jsx'
import { topByVisibility } from '../../../plan/keep.js'
import { countLine, hasTopics } from '../../../plan/keepFlow.js'
import { initials, lastActive } from '../../team/team'

// Choose what to keep: each step's list and, where the new plan has room, its "add" form (owner, 2026-12-03).
// Everything comes in as props (the lists, the suggestions, the roles) and goes out through callbacks; nothing is read
// or saved here. `pick`: the step is over its limit, so each row has a checkbox; else the rows are only listed.
// An add callback returns the words of what went wrong (or null), and the form shows them under its field.
const NOW = Date.parse('2026-11-29T12:00:00Z') // the mock's today (billing/format.js TODAY), for "Last seen …"
const fmtSince = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const n = (x) => Number(x).toLocaleString('en-US')
export const OWNER_LOCK = 'The account owner always keeps access.'

// a selectable card / row: the whole surface toggles; the box is the real checkbox (Space). stillCls: a listed row
const rowCls = 'flex items-center gap-3 rounded-xl border bg-surface px-4'
const pickCls = (on) => `${rowCls} cursor-pointer outline-none transition-[border-color,background-color] duration-150 ${on ? 'border-ink' : 'border-line hover:border-[var(--color-line-strong)]'}`
const stillCls = `${rowCls} border-line`
const NewTag = ({ children = 'New' }) => <span className="shrink-0 rounded bg-tint px-1.5 text-[11px] leading-[18px] font-medium text-stone-700" data-keep-new>{children}</span>
const meta = 'shrink-0 text-[13px] leading-[18px] text-stone-600 tabular-nums'
const errCls = 'mt-1.5 block text-[12px] leading-4 text-negative'
const fieldErr = '!border-negative focus:!ring-[color-mix(in_srgb,var(--negative)_15%,transparent)]'

// the "add" block of a step: a title, the live "5 of 10", then the form
function AddBlock({ title, count, limit, kind, children }) {
  return (
    <section className="rounded-xl border border-line bg-raised p-4 md:p-5" aria-label={title} data-keep-add={kind}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] leading-5 font-semibold text-stone-900">{title}</h3>
        <p className="text-[13px] leading-[18px] font-medium text-stone-900 tabular-nums" data-keep-add-count>{n(count)}{limit == null ? '' : ` of ${n(limit)}`}</p>
      </div>
      {children}
    </section>
  )
}
// the plan filled up while adding: the form makes way for one line
const FullLine = ({ limit, word }) => <p className="mt-3 text-[13px] leading-[18px] text-stone-600" data-keep-full>You’ve used all {n(limit)}. Remove one to add another {word}.</p>

export function EnginePanel({ list, ids, onToggle, pick }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Engines">
      {list.map((e) => {
        const on = ids.includes(e.id)
        const body = (
          <>
            <PlatformIcon id={e.id} size={24} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] leading-5 font-medium text-stone-900">{e.label}</span>
              <span className="block truncate text-[13px] leading-[18px] text-stone-500 tabular-nums">{e.named == null ? 'No result in the latest sync' : `Named you in ${n(e.named)} ${e.named === 1 ? 'prompt' : 'prompts'}`}</span>
            </span>
          </>
        )
        return (
          <li key={e.id}>
            {pick
              ? <label className={`${pickCls(on)} h-[76px]`} data-keep-item={e.id}>{body}<Checkbox checked={on} onChange={() => onToggle(e.id)} label={`Keep ${e.label}`} /></label>
              : <div className={`${stillCls} h-[76px]`} data-keep-item={e.id}>{body}</div>}
          </li>
        )
      })}
    </ul>
  )
}

// the row's count line: the data's own wording (`note`), else "In N answers with you" (keepFlow.js countLine)
const together = countLine
// a typed domain has no name yet: the domain is said once. Phones: the shared answers go under the name
function CompetitorBody({ c }) {
  const named = c.label && c.label !== c.domain
  const tail = together(c)
  return (
    <>
      <SiteLogo domain={c.domain} name={c.label} className="h-6 w-6 shrink-0 rounded-md" initialClass="text-[10px]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] leading-5 font-medium text-stone-900">{named ? c.label : c.domain}</span>
        {(named || tail) && <span className="block truncate text-[12.5px] leading-[18px] text-stone-500 tabular-nums">{named && c.domain}{tail && <span className="sm:hidden">{named ? ' · ' : ''}{tail}</span>}</span>}
      </span>
    </>
  )
}
// add: null (the step adds nothing) or { step, suggestions, onAdd(domain, name) → error | null, when }
export function CompetitorPanel({ list, ids, onToggle, pick, added = [], onRemove, add = null }) {
  const brands = [...new Set(list.map((c) => c.brand))]
  return (
    <div className="flex flex-col gap-4">
      {brands.map((b) => (
        <section key={b} aria-label={`${b}’s competitors`}>
          {brands.length > 1 && <h3 className="mb-2 text-[14px] leading-5 font-semibold text-stone-900">{b}</h3>}
          <ul className="flex flex-col gap-2">
            {list.filter((c) => c.brand === b).map((c) => {
              const on = ids.includes(c.id)
              const right = together(c) && <span className={`${meta} max-sm:hidden`}>{together(c)}</span>
              return (
                <li key={c.id}>
                  {pick
                    ? <label className={`${pickCls(on)} h-[60px]`} data-keep-item={c.id}><Checkbox checked={on} onChange={() => onToggle(c.id)} label={`Keep ${c.label}`} /><CompetitorBody c={c} />{right}</label>
                    : <div className={`${stillCls} h-[60px]`} data-keep-item={c.id}><CompetitorBody c={c} />{right}</div>}
                </li>
              )
            })}
            {b === brands[brands.length - 1] && added.map((c, i) => (
              <li key={c.domain}>
                <div className={`${stillCls} h-[60px]`} data-keep-added={c.domain}>
                  <CompetitorBody c={{ label: c.name, domain: c.domain }} />
                  <NewTag />
                  <TextLink onClick={() => onRemove(i)} aria-label={`Remove ${c.name}`}>Remove</TextLink>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {add && <div className="mt-2"><AddCompetitor {...add} /></div>}
    </div>
  )
}
function AddCompetitor({ step, suggestions = [], onAdd, when }) {
  const [domain, setDomain] = useState('')
  const [error, setError] = useState(null)
  const id = useId()
  const submit = (e) => { e.preventDefault(); const err = onAdd(domain, null); setError(err); if (!err) setDomain('') }
  return (
    <AddBlock title="Add competitor" count={step.count} limit={step.limit} kind="competitors">
      {step.room < 1 ? <FullLine limit={step.limit} word="competitor" /> : (
        <>
          <form onSubmit={submit} className="mt-3 flex items-start gap-2" noValidate>
            <div className="min-w-0 flex-1">
              <label htmlFor={id} className="sr-only">Competitor’s domain</label>
              <input id={id} value={domain} onChange={(e) => { setDomain(e.target.value); setError(null) }} placeholder="competitor.com" autoComplete="off" spellCheck={false} inputMode="url"
                aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} className={`${fieldCls} h-10 ${error ? fieldErr : ''}`} data-keep-domain />
              {error && <span id={`${id}-err`} role="alert" className={errCls}>{error}</span>}
            </div>
            <Btn look="line" size="lg" type="submit" data-keep-add-btn>Add</Btn>
          </form>
          {suggestions.length > 0 && (
            <>
              <h4 className="mt-5 text-[13px] leading-[18px] font-medium text-stone-600">Suggested from your answers</h4>
              <ul className="mt-2 flex flex-col divide-y divide-line">
                {suggestions.map((sg) => (
                  <li key={sg.domain} className="flex items-center gap-3 py-2.5" data-keep-suggested={sg.domain}>
                    <CompetitorBody c={sg} />
                    {together(sg) && <span className={`${meta} max-sm:hidden`}>{together(sg)}</span>}
                    <Btn look="line" size="sm" onClick={() => setError(onAdd(sg.domain, sg.label))} aria-label={`Add ${sg.label}`}><Plus size={14} aria-hidden />Add</Btn>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <p className="mt-3 text-[12.5px] leading-[18px] text-stone-500">{when}</p>
    </AddBlock>
  )
}

const Avatar = ({ name, email }) => <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--ink)_7%,var(--color-surface))] text-[12px] leading-none font-semibold tracking-[0.02em] text-stone-700">{initials({ name, email })}</span>
// the owner's row: ticked and locked, the reason in the dark tip (hover and keyboard focus)
// add: null or { step, onAdd({ email, role }) → error | null, when, tag }
export function LoginPanel({ list, ids, locked, onToggle, pick, added = [], onRemove, add = null, roles = [] }) {
  const roleLabel = (id) => roles.find((r) => r.id === id)?.label ?? 'Member'
  return (
    <div>
      <ul className="flex flex-col gap-2" aria-label="Logins">
        {list.map((m) => {
          const on = ids.includes(m.id)
          const lock = locked.includes(m.id)
          const seen = lastActive({ ...m, you: m.you }, NOW)
          const body = (
            <>
              <Avatar name={m.label} email={m.email} />
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-2"><span className="truncate text-[14px] leading-5 font-medium text-stone-900">{m.label}</span>{m.you && <span className="shrink-0 rounded bg-tint px-1.5 text-[11px] leading-[18px] font-medium text-stone-600">You</span>}</span>
                <span className="block truncate text-[12.5px] leading-[18px] text-stone-500">{m.email}</span>
              </span>
              {m.pending ? <span className="shrink-0 text-[13px] leading-[18px] text-stone-500">Invite pending</span>
                : seen && <span className="hidden shrink-0 text-[13px] leading-[18px] text-stone-500 sm:inline">{seen}</span>}
              {lock && <span className="shrink-0 text-[13px] leading-[18px] text-stone-500">Owner</span>}
            </>
          )
          return (
            <li key={m.id}>
              {!pick ? <div className={`${stillCls} h-[64px]`} data-keep-item={m.id}>{body}</div>
                : lock ? (
                  <div className={`${pickCls(true)} h-[64px] cursor-default`} data-keep-item={m.id} data-locked="">
                    <LimitTip reason={OWNER_LOCK} align="left" className="rounded-[4px]">
                      <span className="relative grid size-4 place-items-center"><Checkbox checked disabled onChange={() => {}} label={`${m.label}, owner: always keeps access`} /><Lock size={9} aria-hidden className="pointer-events-none absolute -bottom-1.5 -right-1.5 rounded-full bg-surface text-stone-600" /></span>
                    </LimitTip>
                    {body}
                  </div>
                ) : (
                  <label className={`${pickCls(on)} h-[64px]`} data-keep-item={m.id}>
                    <Checkbox checked={on} onChange={() => onToggle(m.id)} label={`Keep access for ${m.label}`} />
                    {body}
                  </label>
                )}
            </li>
          )
        })}
        {added.map((m, i) => (
          <li key={m.email}>
            <div className={`${stillCls} h-[64px]`} data-keep-added={m.email}>
              <Avatar email={m.email} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] leading-5 font-medium text-stone-900">{m.email}</span>
                <span className="block truncate text-[12.5px] leading-[18px] text-stone-500">{roleLabel(m.role)}</span>
              </span>
              <span className="shrink-0 text-[13px] leading-[18px] text-stone-500 max-sm:hidden">{add?.tag}</span>
              <TextLink onClick={() => onRemove(i)} aria-label={`Remove the invite for ${m.email}`}>Remove</TextLink>
            </div>
          </li>
        ))}
      </ul>
      {add && <div className="mt-6"><InviteForm {...add} roles={roles} /></div>}
    </div>
  )
}
function InviteForm({ step, roles, onAdd, when }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState(roles[0]?.id ?? 'member')
  const [error, setError] = useState(null)
  const id = useId()
  const submit = (e) => { e.preventDefault(); const err = onAdd({ email, role }); setError(err); if (!err) setEmail('') }
  const lab = 'mb-1.5 block text-[13px] leading-[18px] font-medium text-stone-900'
  return (
    <AddBlock title="Invite someone" count={step.count} limit={step.limit} kind="logins">
      {step.room < 1 ? <FullLine limit={step.limit} word="person" /> : (
        <form onSubmit={submit} className="mt-3 grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_160px_auto]" noValidate>
          <div className="min-w-0">
            <label htmlFor={id} className={lab}>Email</label>
            <input id={id} type="email" inputMode="email" autoComplete="off" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setError(null) }} placeholder="sam@example.com"
              aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} className={`${fieldCls} h-10 ${error ? fieldErr : ''}`} data-keep-email />
            {error && <span id={`${id}-err`} role="alert" className={errCls}>{error}</span>}
          </div>
          <div>
            <span className={lab} id={`${id}-role`}>Role</span>
            {/* one role: said, not asked */}
            {roles.length > 1
              ? <MenuSelect listLabel="Role" value={role} onChange={setRole} groups={[{ items: roles }]} align="left" width="w-44"
                  triggerClassName="inline-flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-line bg-raised px-3 text-[14px] leading-5 text-stone-900 outline-none focus-visible:ring-2 focus-visible:ring-focus" />
              : <p aria-labelledby={`${id}-role`} className="flex h-10 items-center text-[14px] leading-5 text-stone-900" data-keep-role>{roles[0]?.label ?? 'Member'}</p>}
          </div>
          <div className="sm:pt-[26px]"><Btn look="line" size="lg" type="submit" className="max-sm:w-full" data-keep-add-btn>Add invite</Btn></div>
        </form>
      )}
      <p className="mt-3 text-[12.5px] leading-[18px] text-stone-500">{when}</p>
    </AddBlock>
  )
}

// add: null or { step, onAdd(text) → { error, note }, when }
export function PromptPanel({ list, ids, setIds, limit, pick, added = [], onRemove, add = null }) {
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('all')
  const topics = useMemo(() => [...new Set(list.map((p) => p.topic).filter(Boolean))].sort(), [list])
  const rows = useMemo(() => (topic === 'all' ? list : list.filter((p) => p.topic === topic)), [list, topic])
  const selected = useMemo(() => new Set(ids), [ids])
  const setSelected = (fn) => { const next = typeof fn === 'function' ? fn(selected) : fn; setIds(list.filter((p) => next.has(p.id)).map((p) => p.id)) }
  // the Topic column only when some prompt has a topic: never a column of "—" (owner, 2026-12-03)
  const withTopic = hasTopics(list)
  const columns = [
    { key: 'label', label: 'Prompt', skeleton: '60%', sort: { value: (r) => r.label.toLowerCase(), first: 'asc' }, cell: (r) => <span className="block truncate text-[14px] leading-5 text-stone-900" title={r.label}>{r.label}</span> },
    withTopic && { key: 'topic', label: 'Topic', width: 200, colClass: 'max-lg:hidden', cell: (r) => (r.topic ? <TopicChip topic={r.topic} /> : null) },
    { key: 'since', label: 'Tracked since', width: 140, sort: { value: (r) => Date.parse(r.since), first: 'asc' }, mobileText: (r) => `Since ${fmtSince(r.since)}`, cell: (r) => <span className="whitespace-nowrap text-[13px] leading-[18px] text-stone-600 tabular-nums">{fmtSince(r.since)}</span> },
    { key: 'visibility', label: 'Visibility', width: 116, align: 'right', sort: { value: (r) => r.visibility, first: 'desc' }, mobileText: (r) => `${r.visibility}% visibility`, cell: (r) => <span className="text-[13px] leading-[18px] text-stone-900 tabular-nums">{r.visibility}%</span> },
  ].filter(Boolean)
  const topicGroups = [{ items: [{ id: 'all', label: 'All topics' }] }, { divider: true, items: topics.map((t) => ({ id: t, label: t })) }]
  return (
    <div>
      {add && <div className="mb-6"><AddPrompts {...add} added={added} onRemove={onRemove} /></div>}
      <PromptTable
        id="keep-prompts" rows={rows} columns={columns} count={null} filterKeys={withTopic ? ['label', 'topic'] : ['label']} query={query} onQuery={setQuery}
        selection={pick ? { selected, setSelected } : null} resetKey={`${topic}`} rowHover={pick ? 'hover:bg-tint' : ''} csvName={pick ? 'prompts-to-keep.csv' : 'prompts.csv'}
        onRowClick={pick ? (r) => setSelected((s) => { const x = new Set(s); if (x.has(r.id)) x.delete(r.id); else x.add(r.id); return x }) : undefined}
        emptyMessage="No prompts match these filters"
        toolbar={({ search }) => (
          <div className="flex flex-wrap items-center gap-2">
            <div className="max-md:w-full max-md:[&>*]:w-full">{search}</div>
            {topics.length > 0 && <MenuSelect listLabel="Topic" value={topic} onChange={setTopic} groups={topicGroups} align="left" search={topics.length > 8}
              triggerClassName={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border ${topic === 'all' ? 'border-line' : 'border-ink'} bg-raised px-2.5 text-small font-medium text-stone-900 outline-none focus-visible:ring-2 focus-visible:ring-focus`} />}
            <span className="ml-auto" />
            {pick && <Btn look="line" size="sm" onClick={() => setIds(topByVisibility(list, limit))} data-keep-top>Select top {n(limit)} by visibility</Btn>}
          </div>
        )}
      />
    </div>
  )
}
function AddPrompts({ step, onAdd, when, added, onRemove }) {
  const [text, setText] = useState('')
  const [said, setSaid] = useState({ error: null, note: null })
  const id = useId()
  const submit = (e) => { e.preventDefault(); const r = onAdd(text); setSaid({ error: r.error, note: r.note }); if (!r.error) setText('') }
  return (
    <AddBlock title="Add prompts" count={step.count} limit={step.limit} kind="prompts">
      {step.room < 1 ? <FullLine limit={step.limit} word="prompt" /> : (
        <form onSubmit={submit} className="mt-3 flex flex-col items-start gap-2 sm:flex-row" noValidate>
          <div className="min-w-0 flex-1 max-sm:w-full">
            <label htmlFor={id} className="sr-only">Prompts to add, one per line</label>
            <textarea id={id} rows={2} value={text} onChange={(e) => { setText(e.target.value); setSaid({ error: null, note: null }) }} placeholder="One prompt per line"
              aria-invalid={Boolean(said.error)} aria-describedby={said.error ? `${id}-err` : undefined} className={`${fieldCls} !h-auto min-h-[64px] resize-y py-2.5 ${said.error ? fieldErr : ''}`} data-keep-prompt-field />
            {said.error && <span id={`${id}-err`} role="alert" className={errCls}>{said.error}</span>}
            {said.note && <span role="status" className="mt-1.5 block text-[12px] leading-4 text-stone-600">{said.note}</span>}
          </div>
          <Btn look="line" size="lg" type="submit" className="max-sm:w-full" data-keep-add-btn>Add</Btn>
        </form>
      )}
      {added.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-line border-t border-line" aria-label="Prompts you’re adding">
          {added.map((p, i) => (
            <li key={p.text} className="flex items-center gap-3 py-2.5" data-keep-added={p.text}>
              <span className="min-w-0 flex-1 truncate text-[14px] leading-5 text-stone-900" title={p.text}>{p.text}</span>
              <NewTag />
              <TextLink onClick={() => onRemove(i)} aria-label={`Remove the prompt ${p.text}`}>Remove</TextLink>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[12.5px] leading-[18px] text-stone-500">{when}</p>
    </AddBlock>
  )
}
