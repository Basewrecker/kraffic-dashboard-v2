// The dashboard's past-due banner (owner, 2026-12-01): shown only to the account owner and billing admins (an agency
// admin or superadmin viewing the account: the mock's ?userId= View as), never to a plain team member; a close hides it
// until the viewer's next calendar day (their own local date). The mock keeps the dismissal in this browser only.
const KEY = 'kraffic:past-due-dismissed'
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const canSeePastDue = (who) => who === 'owner' || who === 'viewas'
// dismissedOn: the day it was closed ('YYYY-MM-DD') or null · today: the viewer's local day
export const pastDueVisible = ({ who, dismissedOn = null, today = localDay() }) => canSeePastDue(who) && dismissedOn !== today

function readDismissed() {
  try { return window.localStorage.getItem(KEY) } catch { return null }
}
export function dismissPastDue() {
  try { window.localStorage.setItem(KEY, localDay()) } catch { /* private window: it comes back on the next load */ }
}
export const pastDueBannerFor = (b) => pastDueVisible({ who: b.who, dismissedOn: readDismissed() })
