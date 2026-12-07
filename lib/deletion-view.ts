// Pure helpers of the deletion countdown (opngw ADR-0164 addendum), shared by the platform pages.

/** The time left as `3d 04:05:06`, or `04:05:06` below a day. */
export function remaining(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const days = Math.floor(s / 86400)
  const pad = (n: number) => String(n).padStart(2, "0")
  const clock = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  return days > 0 ? `${days}d ${clock}` : clock
}

/** Seconds from `now` (milliseconds) until `at` (RFC 3339), never below zero. */
export function secondsUntil(at: string, now: number): number {
  return Math.max(0, Math.floor((Date.parse(at) - now) / 1000))
}

/** A `datetime-local` value (the browser's local time) as RFC 3339, or "" when empty or invalid. */
export function localToRfc3339(value: string): string {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toISOString()
}

/** The `datetime-local` value of a moment in the browser's local time, to the minute. */
export function rfc3339ToLocal(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
