import { ArrowRight, ChevronDown, Image as ImageIcon, ImageOff } from 'lucide-react'
import SiteLogo from '../../../components/ui/SiteLogo'
import { LIMITS, breadcrumbTrail, cutText, faqItems, headingIssues, parseJsonLd, plural } from '../../../data/geoTechAudit'
import { CodeBlock, anchor, t2, t3 } from './parts'

// The finding visuals, each drawn only from the finding's own data (its EXT `visual`, see data/geoTechAudit.js):
//   serp (titles / descriptions) · og (share cards) · chain (redirects, canonicals) · outline (headings) ·
//   images (alt text) · schema (BreadcrumbList / FAQPage) · media (eager vs lazy images)
// mini: the small version on Fix first cards and review cards (one example, no code).
const pathOf = (url) => { try { const u = new URL(url); return (u.pathname.replace(/\/+$/, '') || '/') + u.search } catch { return url } }
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }
const frame = 'rounded-xl border border-line bg-surface'
const label = `text-[12px] leading-4 font-medium ${t3}`

export default function FindingVisual({ f, mini = false }) {
  const v = f.visual
  if (!v) return null
  const P = { serp: Serp, og: Og, chain: Chains, outline: Outline, images: Images, schema: Schema, media: Media }[v.kind]
  return P ? <div {...anchor(`finding:${f.id}:preview`)} data-preview={v.kind}><P v={v} mini={mini} f={f} /></div> : null
}

// ---- a search result: the site line, the title (cut where it would be), the description or the text shown instead
function Result({ r, field, dupes, compact }) {
  const t = cutText(r.title, LIMITS.title)
  const d = cutText(r.description ?? r.fallback ?? '', LIMITS.description)
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <SiteLogo domain={hostOf(r.url)} name={hostOf(r.url)} className="h-[18px] w-[18px] rounded-full" initialClass="text-[9px]" />
        <span className="min-w-0 truncate text-[12px] leading-4 text-stone-600">{hostOf(r.url)} <span className={t3}>› {pathOf(r.url).replace(/^\//, '').replaceAll('/', ' › ') || ''}</span></span>
      </div>
      <p className={`mt-1 text-[16px] leading-[22px] font-medium ${field === 'title' && dupes ? 'text-stone-900 underline decoration-[var(--negative)] decoration-2 underline-offset-4' : 'text-stone-900'}`}>{t.shown}</p>
      {!compact && (
        <p className={`mt-0.5 text-[13px] leading-5 ${r.description ? t2 : 'text-stone-500'}`}>
          {!r.description && <span className="mr-1 rounded bg-[var(--rep-down-bg)] px-1 py-px text-[11px] font-medium text-[var(--rep-down-fg)]">No description</span>}
          {d.shown}
        </p>
      )}
      <p className={`mt-1 text-[12px] leading-4 tabular-nums ${t3}`}>
        Title {t.length} / {LIMITS.title}{field === 'description' && <> · {r.description ? `description ${d.length} / ${LIMITS.description}` : `shown instead: ${d.length} characters of page text`}</>}
      </p>
    </div>
  )
}
function Serp({ v, mini }) {
  const titles = new Map()
  for (const r of v.results) titles.set(r.title, (titles.get(r.title) ?? 0) + 1)
  const list = mini && v.field !== 'title' ? v.results.slice(0, 1) : v.results
  return (
    <div className={`${frame} p-4`}>
      <p className={label}>{v.field === 'title' ? `How these pages show in search${titles.size < v.results.length ? ' · same title on ' + plural(v.results.length, 'page') : ''}` : 'How these pages show in search'}</p>
      <ul className="mt-3 flex flex-col gap-4">
        {list.map((r) => <li key={r.url}><Result r={r} field={v.field} dupes={titles.get(r.title) > 1} compact={mini && v.field === 'title'} /></li>)}
      </ul>
      {!mini && v.suggested && (
        <div className="mt-4 border-t border-[var(--div)] pt-3">
          <p className={label}>Suggested for the first</p>
          <p className="mt-1 text-[16px] leading-[22px] font-medium text-stone-900">{v.suggested}</p>
          <p className={`mt-0.5 text-[12px] leading-4 tabular-nums ${t3}`}>Title {v.suggested.length} / {LIMITS.title}</p>
        </div>
      )}
    </div>
  )
}

// ---- share cards: what the page shows now (no image / a placeholder) beside what it should
function ShareCard({ c, image, should }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="grid aspect-[1.91/1] place-items-center border-b border-line bg-tint text-center">
        {should ? (
          <span className="px-3"><span className="block text-[13px] leading-5 font-semibold text-stone-800">1200 × 630</span><span className={`block break-all text-[11px] leading-4 ${t3}`}>{pathOf(image)}</span></span>
        ) : image ? (
          <span className="px-3"><ImageOff size={18} className="mx-auto text-stone-500" aria-hidden /><span className={`mt-1 block break-all text-[11px] leading-4 ${t3}`}>Placeholder: {pathOf(image)}</span></span>
        ) : (
          <span className="px-3"><ImageOff size={18} className="mx-auto text-stone-500" aria-hidden /><span className={`mt-1 block text-[11px] leading-4 ${t3}`}>No og:image</span></span>
        )}
      </div>
      <div className="px-3 py-2">
        <p className={`text-[11px] leading-4 ${t3}`}>{hostOf(c.url)}</p>
        <p className="truncate text-[13px] leading-[18px] font-semibold text-stone-900">{c.title}</p>
        {c.description && <p className={`truncate text-[12px] leading-4 ${t2}`}>{c.description}</p>}
      </div>
    </div>
  )
}
function Og({ v, mini }) {
  const cards = mini ? v.cards.slice(0, 1) : v.cards
  return (
    <div className={`${frame} p-4`}>
      <div className={`grid gap-4 ${mini ? 'grid-cols-2' : 'md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'}`}>
        <div className="min-w-0">
          <p className={label}>Shared now</p>
          <div className={`mt-2 grid gap-3 ${mini ? '' : 'sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2'}`}>{cards.map((c) => <ShareCard key={c.url} c={c} image={c.image} />)}</div>
        </div>
        <div className="min-w-0">
          <p className={label}>With the default image</p>
          <div className="mt-2"><ShareCard c={cards[0]} image={v.suggested} should /></div>
        </div>
      </div>
    </div>
  )
}

// ---- a link's chain: the address linked → each hop's status → where it ends
const Status = ({ s }) => <span className={`inline-flex h-5 items-center rounded px-1.5 font-mono text-[11px] font-semibold tabular-nums ${s >= 300 ? 'bg-[color-mix(in_srgb,var(--caution)_18%,transparent)] text-stone-800' : 'bg-[var(--rep-up-bg)] text-[var(--rep-up-fg)]'}`}>{s}</span>
function Chains({ v, mini }) {
  const chains = mini ? v.chains.slice(0, 1) : v.chains
  return (
    <div className={`${frame} p-4`}>
      <p className={label}>Links as the crawl followed them</p>
      <ul className="mt-3 flex flex-col gap-3">
        {chains.map((c) => (
          <li key={c.from} className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-[12px] leading-5 text-stone-800">
              <span className="break-all">{c.from}</span>
              {c.hops.map((h, i) => (
                <span key={i} className="inline-flex flex-wrap items-center gap-2">
                  <ArrowRight size={13} className="text-stone-500" aria-hidden /><Status s={h.status} />
                  {h.to && <><ArrowRight size={13} className="text-stone-500" aria-hidden /><span className="break-all">{h.to}</span></>}
                  {h.canonical && <span className={`font-sans ${t2}`}>canonical → <span className="font-mono">{pathOf(h.canonical)}</span></span>}
                </span>
              ))}
            </div>
            {!mini && <p className={`mt-0.5 text-[12px] leading-4 ${t3}`}>Linked from {pathOf(c.on)} · {c.hops.filter((h) => h.status >= 300).length ? plural(c.hops.filter((h) => h.status >= 300).length, 'redirect') : 'no redirect, a second address'}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---- headings as a tree; the broken ones marked
function Outline({ v, mini }) {
  const pages = mini ? v.pages.slice(0, 1) : v.pages
  return (
    <div className={`${frame} grid gap-4 p-4 ${mini ? '' : 'md:grid-cols-2'}`}>
      {pages.map((p) => (
        <div key={p.url} className="min-w-0">
          <p className={label}>{pathOf(p.url)}</p>
          <ol className="mt-2 flex flex-col gap-1">
            {headingIssues(p.headings).map((h, i) => (
              <li key={i} className="flex items-center gap-2" style={{ paddingLeft: (h.level - 1) * 16 }}>
                <span className={`inline-flex h-5 w-7 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold ${h.issue ? 'bg-[var(--rep-down-bg)] text-[var(--rep-down-fg)]' : 'bg-tint text-stone-600'}`}>H{h.level}</span>
                <span className={`min-w-0 truncate text-[13px] leading-5 ${h.issue ? 'text-stone-900' : t2}`}>{h.text}</span>
                {h.issue && <span className="shrink-0 text-[12px] leading-4 text-[var(--rep-down-fg)]">{h.issue === 'extra-h1' ? 'Second H1' : `Skips H${h.level - 1}`}</span>}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}

// ---- the images: one tile each with its file name and size. In the app the tile shows the image itself (its URL is in
// the report); the mock's sample URLs aren't real images, so it shows the file instead of loading them.
function Thumb({ img }) {
  const file = img.src.split('/').pop()
  return (
    <figure className="min-w-0">
      <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border border-line bg-tint">
        <span className="px-2 text-center"><ImageIcon size={20} className="mx-auto text-stone-500" aria-hidden /><span className={`mt-1 block text-[11px] leading-4 tabular-nums ${t3}`}>{img.width ? `${img.width} × ${img.height}` : 'no size'}</span></span>
      </div>
      <figcaption className="mt-1 min-w-0">
        <span className="block truncate text-[12px] leading-4 text-stone-800" title={img.src}>{file}</span>
        <span className={`block text-[11px] leading-4 ${img.width ? t3 : 'text-[var(--rep-down-fg)]'}`}>{img.width ? 'No alt' : 'No alt · no size'} · {pathOf(img.page)}</span>
      </figcaption>
    </figure>
  )
}
function Images({ v, mini }) {
  const imgs = mini ? v.images.slice(0, 3) : v.images
  return (
    <div className={`${frame} p-4`}>
      <p className={label}>Images with no alt text{mini ? '' : ` · ${imgs.length}`}</p>
      <div className={`mt-3 grid gap-3 ${mini ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'}`}>{imgs.map((i) => <Thumb key={i.src} img={i} />)}</div>
    </div>
  )
}

// ---- schema: how the result would look with it, and the JSON-LD to add
function Schema({ v, mini }) {
  const ld = parseJsonLd(v.jsonld)
  const trail = v.schema === 'BreadcrumbList' ? breadcrumbTrail(ld) : null
  const faq = v.schema === 'FAQPage' ? faqItems(ld) : null
  return (
    <div className={`${frame} grid gap-4 p-4 ${mini ? '' : 'lg:grid-cols-2'}`}>
      <div className="min-w-0">
        <p className={label}>In search, with {v.schema}</p>
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <SiteLogo domain={hostOf(v.url)} name={hostOf(v.url)} className="h-[18px] w-[18px] rounded-full" initialClass="text-[9px]" />
            <span className="min-w-0 truncate text-[12px] leading-4 text-stone-600">{hostOf(v.url)}{trail && <span className="font-medium text-stone-900"> › {trail.join(' › ')}</span>}</span>
          </div>
          <p className="mt-1 text-[16px] leading-[22px] font-medium text-stone-900">{v.title}</p>
          {!mini && <p className={`mt-0.5 text-[13px] leading-5 ${t2}`}>{v.description}</p>}
          {faq && (
            <ul className="mt-2 divide-y divide-[var(--div)] border-y border-[var(--div)]">
              {faq.slice(0, mini ? 2 : faq.length).map((x) => (
                <li key={x.q} className="flex items-center justify-between gap-3 py-2 text-[13px] leading-5 text-stone-800">{x.q}<ChevronDown size={14} className="shrink-0 text-stone-500" aria-hidden /></li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {!mini && <div className="min-w-0"><p className={label}>JSON-LD to add</p><CodeBlock code={{ lang: 'JSON-LD', text: v.jsonld }} anchorId={`schema:${v.schema}`} /></div>}
    </div>
  )
}

// ---- images per page by loading: eager (ink) vs lazy (grey)
function Media({ v, mini }) {
  const max = Math.max(...v.pages.map((p) => p.eager + p.lazy))
  return (
    <div className={`${frame} p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={label}>Images per page</p>
        <span className={`flex items-center gap-3 text-[12px] leading-4 ${t3}`}><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-ink" />Eager</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[var(--data-c3)]" />Lazy</span></span>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {v.pages.map((p) => (
          <li key={p.url}>
            <div className="flex items-baseline justify-between gap-3 text-[13px] leading-5"><span className="min-w-0 truncate text-stone-800">{pathOf(p.url)}</span><span className={`shrink-0 tabular-nums ${t2}`}><b className="font-semibold text-stone-900">{p.eager}</b> eager · {p.lazy} lazy</span></div>
            <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-[var(--data-track)]" style={{ width: `${((p.eager + p.lazy) / max) * 100}%` }}>
              <span className="h-full bg-ink" style={{ flexGrow: p.eager }} />{p.lazy > 0 && <span className="h-full bg-[var(--data-c3)]" style={{ flexGrow: p.lazy }} />}
            </div>
          </li>
        ))}
      </ul>
      {!mini && <p className={`mt-3 text-[12px] leading-4 ${t3}`}>Only the first image on a page needs to load eagerly.</p>}
    </div>
  )
}
