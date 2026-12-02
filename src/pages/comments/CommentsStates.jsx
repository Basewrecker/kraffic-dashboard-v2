// /comments-states (mock only): every Comments state as a link, for the owner's review and the screenshots
import { useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { linkClick } from '../../router'
import { COMMENT_STATES } from '../../data/comments'

export default function CommentsStates() {
  useEffect(() => { document.title = 'Comments states · Auden AI' }, [])
  return (
    <>
      <div>
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-stone-900 lg:text-h1">Comments states</h1>
        <p className="mt-1 text-body text-stone-600">Design preview: every state of comments on Reports and Benchmarking. Wide screens show the margin; below 1280px the threads open in the panel.</p>
      </div>
      {COMMENT_STATES.map((g) => (
        <section key={g.title} className="rounded-xl border border-line bg-surface px-5 py-4">
          <h2 className="text-title font-semibold text-stone-900">{g.title}</h2>
          <ul className="mt-2 divide-y divide-[var(--div)]">
            {g.items.map(([label, href]) => (
              <li key={href}>
                <a href={href} onClick={linkClick(href)} className="group flex min-h-11 items-center gap-3 rounded-md py-2 outline-none focus-visible:ring-2 focus-visible:ring-focus">
                  <span className="min-w-0 flex-1 text-[14px] leading-5 text-stone-900">{label}</span>
                  <span className="hidden truncate text-[12px] leading-4 text-stone-500 md:inline">{href}</span>
                  <ArrowRight size={14} className="shrink-0 text-stone-500 transition-colors group-hover:text-stone-900" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
