import { useEffect, useState } from 'react'
import { AlertCircle, Check } from 'lucide-react'
import { Btn, InlineError, Tabs, TextLink } from '../../../billing/ui.jsx'
import { droppedInvites, inviteNote, lockedIds, withLocked } from '../../../plan/keep.js'
import {
  addCompetitor, addHint, addInvite, addPrompts, addWhen, blockedWhy, canAdd, cleanDomain, finalLabel, inviteTag, inviteWhen, isLast, nextStep, prevStep, primaryLabel,
  removeAdd, result, setKeep, startDraft, startedOver, startKeep, stepLine, stepOf, stepped, suggestionsLeft, toggleKeep, failedLine, failedWhy } from '../../../plan/keepFlow.js'
import { Shell } from '../checkout/parts'
import { CompetitorPanel, EnginePanel, LoginPanel, OWNER_LOCK, PromptPanel } from './panels'

// Choose what to keep, step by step (owner, 2026-12-03): the whole flow as one component that reads nothing and saves
// nothing. Everything comes in as props; ONE callback goes out, on the last button. Leaving any other way calls only
// onLeave, so an abandoned flow changes nothing (the draft lives in this component's state and goes with it).
//
//   tabs         [{ kind, limit, count, items }] in the steps' order: prompts, engines, logins, competitors. All four,
//                also the ones within their limit. items as plan/keep.js describes them, in the pre-selection's order
//   mode         'downgrade' | 'upgrade' (the app's `direction`; either prop name works) · 'change' (a booked downgrade)
//                · 'swap' · 'restore' (one screen, one button: after the change took effect)
//   planName     the plan the limits belong to ("Starter")
//   day          when the change takes effect, as text ("Dec 27"); a downgrade's words use it
//   suggestions  { competitors: [{ id, label, domain, together }] } from the brand's own data
//   roles        [{ id, label }] an invite can have (one: shown as text) · own: the brand's domain
//   start        { keep: { kind: [id] }, add } to open with (a saved choice); default: the pre-selection, nothing added
//   before       a line said first, over the intro (the wiring's: "Your Growth plan was set to end on …"); optional
//   pre          { kind: [id] } what "Reset to our picks" goes back to; default: the first `limit` of each list
//   initialTab   the step it opens on · onStep(kind): the step changed (the mock keeps it in the address)
//   onFinish     ({ keep: { prompts, engines, logins, competitors: [id] }, add: { competitors: [{ domain, name }],
//                logins: [{ email, role }], prompts: [{ text }] } }) → may return a promise; while it is pending the
//                button reads "Saving…", and if it rejects the flow stays open with "Couldn't save" and Retry
//   onLeave      () the header's back arrow, and Back on the first step
const TAB_LABEL = { prompts: 'Prompts', engines: 'Engines', competitors: 'Competitors', logins: 'Logins' }
const n = (x) => Number(x).toLocaleString('en-US')

// the tab's label: name, the count against the limit, and a mark (a tick within the limit, the alert icon over it)
function TabLabel({ step }) {
  return (
    <span className="inline-flex items-center gap-2" data-keep-tab={step.kind} data-ok={step.ok ? '' : undefined}>
      {TAB_LABEL[step.kind]}
      <span className={`text-[13px] leading-[18px] font-normal tabular-nums ${step.ok ? 'text-stone-500' : 'text-negative'}`}>{n(step.count)}{step.limit == null ? '' : `/${n(step.limit)}`}</span>
      {step.ok ? <Check size={14} className="text-stone-500" aria-label="within the limit" /> : <AlertCircle size={14} className="text-negative" aria-label="over the limit" />}
    </span>
  )
}

// "8 of 10 selected", live; over the limit it says by how much (red: the button waits)
function Counter({ step, className = '' }) {
  return (
    <p aria-live="polite" data-keep-counter className={`text-[14px] leading-5 font-medium tabular-nums ${step.over ? 'text-negative' : 'text-stone-900'} ${className}`}>
      {n(step.count)} of {n(step.limit)} selected{step.over > 0 && <span className="font-normal"> · {n(step.over)} over</span>}
      <span className="sr-only"> {TAB_LABEL[step.kind].toLowerCase()}</span>
    </p>
  )
}

export default function KeepFlow({ tabs, mode: modeProp, direction, planName, day = 'your renewal', suggestions = null, roles = [], own = null, start = null, pre = null, before = null, initialTab = null, onStep, onFinish, onLeave, shellTitle = 'Checkout', backLabel = 'Back' }) {
  const mode = modeProp ?? direction ?? 'downgrade'
  const kinds = tabs.map((t) => t.kind)
  const [draft, setDraft] = useState(() => startDraft(tabs, start))
  const [tab, setTab] = useState(() => (kinds.includes(initialTab) ? initialTab : kinds[0]))
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  // phones: the picked tab scrolls into view in its sideways row
  useEffect(() => { document.getElementById(`keep-tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [tab])
  const go = (kind, top = false) => { setTab(kind); onStep?.(kind); if (top) window.scrollTo({ top: 0 }) }

  const walk = stepped(mode)
  const tabOf = (k) => tabs.find((t) => t.kind === k)
  const steps = Object.fromEntries(tabs.map((t) => [t.kind, stepOf(t, draft)]))
  const anyOver = tabs.some(startedOver)
  const last = isLast(kinds, tab, mode)
  const why = blockedWhy(tabs, draft, tab, mode)
  const brand = tabOf('competitors')?.items[0]?.brand ?? null
  const preOf = (k) => withLocked(pre?.[k] ?? startKeep(tabOf(k)), lockedIds(k, tabOf(k).items))
  const isPre = (k) => { const p = preOf(k); return draft.keep[k].length === p.length && draft.keep[k].every((id) => p.includes(id)) }

  const finish = () => {
    if (why || busy) return
    setBusy(true); setFailed(false)
    Promise.resolve().then(() => onFinish(result(draft))).catch((e) => { setBusy(false); setFailed(failedWhy(e)) })
  }
  const onPrimary = () => (last ? finish() : go(nextStep(kinds, tab), true))
  const onBack = () => { const p = walk ? prevStep(kinds, tab) : null; if (p) go(p, true); else onLeave() }

  const title = mode === 'restore' ? 'Turn paused items back on' : mode === 'swap' ? 'Choose what’s active' : mode === 'upgrade' ? `Set up ${planName}` : 'Choose what to keep'
  const D = <span className="font-semibold text-stone-900 tabular-nums">{day}</span>
  const intro = mode === 'restore' ? <>You’re on {planName} now. Paused items you turn back on are tracked from the next sync.</>
    : mode === 'swap' ? <>{planName} includes less than you track. Paused items stay listed and keep their history; swap them in any time.</>
      : mode === 'upgrade' ? <>{planName} starts today, once you’ve paid. Check what you track and add to it now, or add later.</>
        : anyOver ? <>{planName} starts {D} and includes less than you use now. What you don’t keep is paused, not deleted.</>
          : <>{planName} starts {D}. Everything you use now fits it, so nothing is paused.</>
  const preLine = [
    anyOver && (mode === 'downgrade' || mode === 'change') ? `We’ve ticked a starting set. If you don’t confirm, it applies on ${day}.` : null,
    walk ? `Nothing is saved until you choose “${finalLabel(mode)}” on the last step.` : null,
  ].filter(Boolean).join(' ')

  const panel = (k) => {
    const t = tabOf(k)
    const s = steps[k]
    // the add form: while the plan has room, or to say it filled up with what was added here (never on a step that
    // was full when it opened: there is nothing to remove)
    const adding = canAdd(t, mode) && (s.room > 0 || s.added > 0)
    const common = { list: t.items, ids: draft.keep[k], pick: s.pick, onToggle: (id) => setDraft((d) => toggleKeep(d, t, id)), added: draft.add[k] ?? [], onRemove: (i) => setDraft((d) => removeAdd(d, k, i)) }
    // an add: tried on the draft as it is now; the words of what went wrong go back to the form, else the draft moves on
    const tryAdd = (fn) => { const r = fn(draft); if (!r.error) setDraft(r.draft); return r }
    if (k === 'prompts') return <PromptPanel {...common} setIds={(ids) => setDraft((d) => setKeep(d, k, ids))} limit={t.limit} add={adding ? { step: s, when: addWhen(mode, day), onAdd: (text) => tryAdd((d) => addPrompts(d, t, text)) } : null} />
    if (k === 'engines') return <EnginePanel {...common} />
    if (k === 'competitors') return <CompetitorPanel {...common} add={adding ? { step: s, when: addWhen(mode, day), suggestions: suggestionsLeft(suggestions?.competitors, t, draft), onAdd: (domain, name) => tryAdd((d) => addCompetitor(d, t, domain, { name: name ?? suggestions?.competitors?.find((sg) => cleanDomain(sg.domain) === cleanDomain(domain))?.label ?? null, own })).error } : null} />
    return <LoginPanel {...common} locked={lockedIds(k, t.items)} roles={roles} add={adding ? { step: s, when: inviteWhen(mode, day), tag: inviteTag(mode, day), onAdd: (invite) => tryAdd((d) => addInvite(d, t, invite)).error } : null} />
  }
  const dropped = tabOf('logins') ? droppedInvites(tabOf('logins').items, draft.keep.logins ?? []) : 0

  return (
    <Shell onBack={onLeave} title={shellTitle} backLabel={backLabel}>
      <div className="cx-enter mx-auto flex max-w-[1040px] flex-col pb-28 md:pb-32" data-keep-step={mode}>
        <h1 className="text-[28px] leading-8 font-semibold tracking-[-0.02em] text-stone-900 md:text-[32px] md:leading-10">{title}</h1>
        {before && <p className="mt-2 max-w-[720px] text-[15px] leading-[22px] text-stone-900 text-pretty" data-keep-before>{before}</p>}
        <p className="mt-2 max-w-[720px] text-[15px] leading-[22px] text-stone-600 text-pretty">{intro}</p>
        {preLine && <p className="mt-1 max-w-[720px] text-[13px] leading-[18px] text-stone-500 tabular-nums text-pretty" data-keep-preline>{preLine}</p>}

        <div className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Tabs slide id="keep" label={walk ? 'Steps' : 'What to keep'} value={tab} onChange={(k) => go(k)} tabs={kinds.map((k) => [k, <TabLabel key={k} step={steps[k]} />])} />
        </div>
        {kinds.map((k) => {
          const t = tabOf(k)
          const s = steps[k]
          const hint = addHint(t, draft, mode)
          return (
            <div key={k} id={k === tab ? 'keep-panel' : undefined} role="tabpanel" aria-labelledby={`keep-tab-${k}`} hidden={k !== tab} className="pt-5" data-keep-panel={k}>
              <p className="text-[15px] leading-[22px] text-stone-900 tabular-nums text-pretty" aria-live={s.pick ? undefined : 'polite'} data-keep-line>{stepLine(t, draft, mode, { brand })}</p>
              {hint && <p className="mt-1 text-[13px] leading-[18px] text-stone-500" data-keep-hint>{hint}</p>}
              {k === 'logins' && s.pick && mode !== 'restore' && <p className="mt-1 text-[13px] leading-[18px] text-stone-500">{OWNER_LOCK} People you don’t keep lose access from {mode === 'swap' ? 'now' : day}; nothing they made is removed.{mode !== 'swap' && inviteNote(dropped, day) ? ` ${inviteNote(dropped, day)}` : ''}</p>}
              {s.pick ? (
                <div className="mt-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Counter step={s} />
                  {!isPre(k) && <TextLink onClick={() => setDraft((d) => setKeep(d, k, preOf(k)))} data-keep-reset>Reset to our picks</TextLink>}
                </div>
              ) : <div className="mt-4" />}
              {panel(k)}
            </div>
          )
        })}
      </div>

      {/* the bar: where the flow is (or why the button waits), Back and the step's button */}
      <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1104px] items-center gap-3 px-4 py-3 md:gap-4 md:px-8 md:py-4">
          <div className="min-w-0 flex-1 max-md:hidden">
            {failed ? <InlineError onRetry={finish}>{failedLine(failed)}</InlineError>
              : <p className="text-[13px] leading-[18px] text-stone-600 tabular-nums" data-keep-why>{why ?? (walk ? `Step ${kinds.indexOf(tab) + 1} of ${kinds.length}` : '')}</p>}
          </div>
          <Btn look="quiet" size="lg" onClick={onBack} disabled={busy} data-keep-back>Back</Btn>
          <div className="min-w-0 max-md:flex-1">
            <Btn look="ink" size="lg" off={why} tipAt="end" busy={busy} busyLabel="Saving…" onClick={onPrimary} data-keep-continue className="max-md:w-full" full>{primaryLabel(kinds, tab, mode)}</Btn>
          </div>
        </div>
        {failed && <div className="border-t border-line px-4 py-2 md:hidden"><InlineError onRetry={finish}>{failedLine(failed)}</InlineError></div>}
      </div>
    </Shell>
  )
}
