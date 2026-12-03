import type { Share } from "@/components/page/share-bar"
import type { TopRow } from "@/components/opngw/top-list"

// Summaries of loaded log entries for the analytics blocks (status shares, top lists).

/** Status classes in the status colours (design system §1). */
export const STATUS_COLORS: Record<string, string> = {
  "2xx": "var(--success)",
  "3xx": "var(--chart-2)",
  "4xx": "var(--warning)",
  "5xx": "var(--destructive)",
}

/** Entries per status class, in class order. */
export function statusShares<T extends { status: number }>(
  entries: T[],
  href: (status: string) => string
): Share[] {
  return ["2xx", "3xx", "4xx", "5xx"]
    .map((key) => ({
      key,
      label: key,
      count: entries.filter((e) => `${Math.floor(e.status / 100)}xx` === key)
        .length,
      color: STATUS_COLORS[key],
      href: href(key),
    }))
    .filter((s) => s.count > 0)
}

/** The most frequent values of one field, largest first. */
export function topBy<T>(
  entries: T[],
  field: (entry: T) => string,
  options: {
    limit?: number
    href?: (value: string) => string
    format: (count: number) => string
    tone?: (value: string) => TopRow["tone"]
  }
): TopRow[] {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    const value = field(entry)
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, options.limit ?? 8)
    .map(([value, count]) => ({
      key: value,
      label: value,
      value: count,
      display: options.format(count),
      href: options.href?.(value),
      tone: options.tone?.(value),
    }))
}

/** A percentile of durations (µs) in milliseconds. */
export function percentileMs(durationsUs: number[], p: number): number | null {
  if (durationsUs.length === 0) return null
  const sorted = [...durationsUs].sort((a, b) => a - b)
  return (
    sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] /
    1000
  )
}
