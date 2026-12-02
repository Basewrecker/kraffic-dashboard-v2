import { ArrowLeft, Lock } from 'lucide-react'
import Logo from '../../../components/ui/Logo'

// The checkout's shared pieces, round 4 (owner, 2026-11-29: "Checkout = one simple page like Semrush / Grok-X
// checkouts; clean beats full on a payment screen"). The frame, the field look (48px, one size for fields and labels),
// the card-network and wallet marks (their official colours: the only hex in the checkout), the Pay button.
export const digits = (s) => s.replace(/\D/g, '')

// a field: 48px, label above (medium), value regular, a soft ring on focus (.cx-field, index.css). `group` places it
// inside the card block (shared borders): 'top' | 'bl' | 'br'
export const fieldCls = (err, group = null) => {
  const shape = group === 'top' ? 'rounded-t-[10px]' : group === 'bl' ? '-mt-px rounded-bl-[10px]' : group === 'br' ? '-ml-px -mt-px rounded-br-[10px]' : 'rounded-[10px]'
  return `cx-field relative h-12 w-full border bg-surface px-3.5 text-[16px] leading-6 text-stone-900 outline-none placeholder:text-stone-400 disabled:cursor-not-allowed disabled:opacity-60 ${shape} ${err ? 'z-[1] border-negative' : 'border-line hover:border-[var(--color-line-strong)]'}`
}
// one type scale (owner's polish, 2026-11-29): section labels 15px medium · field text 16px regular · muted 14px
export const labelCls = 'mb-2 block text-[15px] leading-5 font-medium text-stone-900'

// the card networks, as small tiles (as the provider's own card field shows them)
const Tile = ({ label, fill = '#FFFFFF', children }) => (
  <svg role="img" aria-label={label} viewBox="0 0 24 16" width="24" height="16" className="block shrink-0">
    <rect x="0.25" y="0.25" width="23.5" height="15.5" rx="2.5" fill={fill} stroke={fill === '#FFFFFF' ? '#D9D9D9' : fill} strokeWidth="0.5" />
    {children}
  </svg>
)
export function CardMark({ brand }) {
  if (brand === 'visa') return <Tile label="Visa"><text x="12" y="10.7" textAnchor="middle" fontSize="7.4" fontWeight="800" fontStyle="italic" fontFamily="Arial, Helvetica, sans-serif" fill="#1434CB">VISA</text></Tile>
  if (brand === 'mastercard') return <Tile label="Mastercard"><circle cx="9.6" cy="8" r="4.4" fill="#EB001B" /><circle cx="14.4" cy="8" r="4.4" fill="#F79E1B" fillOpacity="0.9" /></Tile>
  if (brand === 'amex') return <Tile label="American Express" fill="#016FD0"><text x="12" y="10" textAnchor="middle" fontSize="5.6" fontWeight="800" fontFamily="Arial, Helvetica, sans-serif" fill="#FFFFFF" letterSpacing="0.2">AMEX</text></Tile>
  return null
}

export const AppleMark = () => <svg aria-hidden viewBox="0 0 16 18" width="16" height="18" className="-mt-0.5 fill-current"><path d="M13.2 9.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8-.7 0-1.7-.8-2.7-.7C4.8 4.9 3.5 5.7 2.8 7c-1.5 2.6-.4 6.4 1 8.5.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.7.7s1.8-1 2.5-2c.8-1.2 1.1-2.3 1.1-2.4 0 0-2.2-.8-2.2-3.6zM11.2 3.4C11.8 2.7 12.1 1.8 12 .9c-.8 0-1.8.5-2.4 1.2-.5.6-1 1.5-.9 2.4.9.1 1.8-.4 2.5-1.1z" /></svg>
// Google's "G", in its own four colours (brand tokens, index.css)
export const GMark = () => (
  <svg aria-hidden viewBox="0 0 48 48" width="18" height="18">
    <path fill="var(--gpay-blue)" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11c-.5 2.5-1.9 4.7-4.1 6.1v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15.2z" />
    <path fill="var(--gpay-green)" d="M24 44c5.5 0 10.2-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.1 39.5 16 44 24 44z" />
    <path fill="var(--gpay-yellow)" d="M12.6 27.6c-.4-1.2-.6-2.4-.6-3.6s.2-2.5.6-3.6v-5.3H5.8C4.6 17.6 4 20.7 4 24s.6 6.4 1.8 8.9l6.8-5.3z" />
    <path fill="var(--gpay-red)" d="M24 12c3 0 5.7 1 7.8 3l5.8-5.8C34.2 6 29.5 4 24 4 16 4 9.1 8.5 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12z" />
  </svg>
)

// the page's one black button. busy: a spinner in place of the label (same width); done: a check draws in, then the
// Done moment takes over. off: disabled (the caller says why in words under it)
export function PayButton({ label, onClick, busy = false, done = false, off = false, tall = false }) {
  return (
    <button type="button" data-cx-pay onClick={onClick} disabled={off || busy || done} aria-busy={(busy && !done) || undefined} data-off={off ? '' : undefined}
      className={`relative inline-flex ${tall ? 'h-[52px]' : 'h-12'} w-full items-center justify-center rounded-[10px] bg-ink px-5 text-[16px] leading-5 font-medium text-on-ink outline-none transition-[background-color,transform] duration-[var(--motion-menu-in)] enabled:hover:bg-ink-hover enabled:active:scale-[.98] focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-default data-[off]:opacity-40 motion-reduce:transform-none`}>
      <span className={`tabular-nums ${busy || done ? 'invisible' : ''}`}>{label}</span>
      {busy && !done && <><span aria-hidden className="cx-spin absolute h-[18px] w-[18px] rounded-full border-2 border-[var(--cx-spin-track)] border-t-[var(--on-ink)]" /><span role="status" className="sr-only">Processing payment</span></>}
      {done && <span role="status" className="absolute grid place-items-center"><span className="sr-only">Paid</span><svg aria-hidden viewBox="0 0 20 20" width="20" height="20"><path d="M4.5 10.4l3.6 3.6 7.4-7.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="cx-draw" /></svg></span>}
    </button>
  )
}

// Apple Pay / Google Pay: the official black button (white on the dark page, the brands' own dark-mode variant),
// full width, 48px; busy: a spinner in place of the mark
export function WalletButton({ wallet, busy = false, disabled = false, onClick }) {
  const label = wallet === 'apple' ? 'Apple Pay' : 'Google Pay'
  return (
    <button type="button" disabled={disabled || busy} onClick={onClick} aria-label={`Pay with ${label}`} aria-busy={busy || undefined}
      className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[var(--cx-wallet-bg)] text-[18px] leading-6 font-medium tracking-[-0.01em] text-[var(--cx-wallet-fg)] outline-none transition-opacity duration-[var(--motion-menu-in)] enabled:hover:opacity-90 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50">
      {busy
        ? <span aria-hidden className="cx-spin h-[18px] w-[18px] rounded-full border-2 border-[color-mix(in_srgb,var(--cx-wallet-fg)_28%,transparent)] border-t-[var(--cx-wallet-fg)]" />
        : <>{wallet === 'apple' ? <AppleMark /> : <GMark />}<span>Pay</span></>}
    </button>
  )
}

// under the Pay button: one small centred line
export const Secured = () => (
  <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] leading-[18px] text-stone-500"><Lock size={13} aria-hidden />Payments secured by Stripe</p>
)

// a quiet text button (Change, Edit, + Add business details)
export const LinkBtn = ({ className = '', quiet = false, muted = false, children, ...rest }) => (
  <button type="button" className={`rounded text-[14px] leading-5 ${muted ? 'font-normal text-stone-500 hover:text-stone-900' : 'font-medium text-stone-900'} ${quiet || muted ? 'decoration-transparent' : 'decoration-[var(--color-line-strong)]'} underline underline-offset-[3px] outline-none transition-colors duration-[var(--motion-menu-in)] hover:decoration-current focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-50 ${className}`} {...rest}>{children}</button>
)

// the frame: back arrow, the product's mark and "Checkout", on the page's own width (1040px content, centred)
export function Shell({ onBack, children, title = 'Checkout', backLabel = 'Back to Plans' }) {
  return (
    <div className="min-h-screen bg-surface">
      <header className="mx-auto flex h-16 max-w-[1104px] items-center gap-2.5 px-4 md:h-20 md:px-8">
        <button type="button" onClick={onBack} aria-label={backLabel} className="-ml-2 grid h-9 w-9 place-items-center rounded-lg text-stone-700 outline-none transition-colors duration-[var(--motion-menu-in)] hover:bg-tint hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-focus"><ArrowLeft size={18} aria-hidden /></button>
        <Logo size={22} />
        <span className="text-[15px] leading-5 font-medium text-stone-900">{title}</span>
      </header>
      <main className="mx-auto max-w-[1104px] px-4 pb-16 pt-2 md:px-8 md:pb-24 md:pt-6">{children}</main>
    </div>
  )
}
