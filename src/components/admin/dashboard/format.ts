// Formatting helpers for the dashboard. Date/time formatters are pinned to
// en-US + Asia/Phnom_Penh (matching SocialResults) so server and client agree.

const FULL = new Intl.NumberFormat('en-US')

export function formatFull(n: number): string {
  return FULL.format(n)
}

// 980 → "980", 1_240 → "1.2k", 22_000 → "22k", 2_170_396 → "2.2M".
export function formatCompact(n: number): string {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return (n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, '') + 'k'
  return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
}

const DATE_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'Asia/Phnom_Penh',
})
const DATETIME_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Phnom_Penh',
})

export function fmtDate(iso?: string | null): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? DATE_FMT.format(t) : ''
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? DATETIME_FMT.format(t) : ''
}

// "just now" / "2h ago" / "3d ago" / falls back to a date past a week.
// Server-rendered only (no hydration), so comparing to `now` is safe.
export function relativeTime(iso?: string | null, now: number = Date.now()): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const diff = now - t
  const min = Math.round(diff / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.round(hr / 24)
  if (day <= 7) return `${day}d ago`
  return fmtDate(iso)
}

// Add a countdown to a displayed schedule time when it is within a week.
export function scheduleCountdown(iso?: string | null, now: number = Date.now()): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const diff = t - now
  if (diff <= 0) return ' · Due'
  const min = Math.round(diff / 60_000)
  if (min < 60) return ` · In ${min}m`
  const hr = Math.round(min / 60)
  if (hr < 24) return ` · In ${hr}h`
  const day = Math.round(hr / 24)
  if (day <= 7) return ` · In ${day}d`
  return ''
}

// "2026-03" → "Mar". The year is shown separately at January boundaries.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function monthLabel(key: string): string {
  const m = Number(key.slice(5, 7))
  return MONTHS[m - 1] ?? ''
}
