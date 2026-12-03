// Helpers of the log explorer (traffic, audit, security events): time ranges, facet counts and
// histogram buckets, all computed from the rows a page loaded.

/** Time ranges of the filter panel; the control API has no lower time bound, so they narrow the
 * loaded rows (newest first) instead. */
export const RANGES = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
} as const

export type Range = keyof typeof RANGES

/** The range of a URL parameter, `undefined` for "the loaded rows". */
export function parseRange(value: string | undefined): Range | undefined {
  return value && value in RANGES ? (value as Range) : undefined
}

/** The current time (one call per request, outside render-pure code). */
export function now(): number {
  return Date.now()
}

/**
 * The rows of a range and whether older pages can still hold rows of it. Rows come newest first:
 * once the oldest loaded row is older than the range, the next page cannot match.
 */
export function inRange<T extends { at: string }>(
  rows: T[],
  range: Range | undefined,
  at: number
): { rows: T[]; exhausted: boolean } {
  if (!range) return { rows, exhausted: false }
  const cutoff = at - RANGES[range]
  const kept = rows.filter((r) => Date.parse(r.at) >= cutoff)
  const last = rows.at(-1)
  return {
    rows: kept,
    exhausted: !last || Date.parse(last.at) < cutoff,
  }
}

/** How often each value of one field occurs, largest first. */
export function countBy<T>(
  rows: T[],
  field: (row: T) => string
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = field(row)
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return new Map([...counts.entries()].sort((a, b) => b[1] - a[1]))
}

/** One bar of the histogram. */
export interface Bucket {
  /** Start of the bucket (Unix milliseconds). */
  at: number
  /** Length of the bucket (milliseconds). */
  size: number
  ok: number
  errors: number
}

/** Bucket sizes a histogram snaps to, so bars start at round times. */
const SIZES = [
  1,
  5,
  10,
  15,
  30,
  60,
  300,
  600,
  900,
  1800,
  3600,
  3 * 3600,
  6 * 3600,
  12 * 3600,
  86400,
].map((seconds) => seconds * 1000)

/**
 * Rows over time in up to `count` equal buckets of a round size (5 s, 1 min, 15 min, …), aligned
 * to that size: from the start of the range (or the oldest row) to now (or the newest row).
 */
export function bucketize<T extends { at: string }>(
  rows: T[],
  isError: (row: T) => boolean,
  options: { range?: Range; at: number; count?: number }
): Bucket[] {
  const times = rows.map((r) => Date.parse(r.at))
  if (times.length === 0 && !options.range) return []
  const end = options.range ? options.at : Math.max(...times)
  const from = options.range
    ? options.at - RANGES[options.range]
    : Math.min(...times)
  const count = options.count ?? 60
  const size =
    SIZES.find((s) => (end - from) / s <= count) ?? SIZES[SIZES.length - 1]
  const start = Math.floor(from / size) * size
  const buckets: Bucket[] = Array.from(
    { length: Math.floor((end - start) / size) + 1 },
    (_, i) => ({ at: start + i * size, size, ok: 0, errors: 0 })
  )
  rows.forEach((row, i) => {
    const bucket = buckets[Math.floor((times[i] - start) / size)]
    if (!bucket) return
    if (isError(row)) bucket.errors += 1
    else bucket.ok += 1
  })
  return buckets
}

/** Keeps the given query parameters, dropping empty ones. */
export function query(
  values: Record<string, string | undefined>
): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    const trimmed = value?.trim()
    if (trimmed) params.set(key, trimmed)
  }
  return params
}

/** `path?query`, or `path` alone without parameters. */
export function withQuery(path: string, params: URLSearchParams): string {
  const s = params.toString()
  return s ? `${path}?${s}` : path
}

/** One value of a facet: a link that sets (or, when checked, clears) its filter. */
export interface FacetOption {
  value: string
  label: string
  /** Formatted count in the loaded rows; omitted when unknown. */
  count?: string
  href: string
  checked: boolean
  /** A coloured square before the label (levels, actions), as a CSS colour. */
  swatch?: string
}

/**
 * The values of a facet with their counts. While the facet's own filter is set, the other values
 * are filtered out of the loaded rows, so only the selected one shows a count.
 */
export function facetOptions(
  counts: Map<string, number>,
  options: {
    /** The value of the facet's filter. */
    selected?: string
    /** This view with the facet's filter set to a value (`undefined` clears it). */
    href: (value: string | undefined) => string
    format: (count: number) => string
    /** Fixed values in this order (levels, actions); otherwise the counted ones, largest first. */
    values?: string[]
    label?: (value: string) => string
    swatch?: (value: string) => string | undefined
  }
): FacetOption[] {
  const values = [...(options.values ?? counts.keys())]
  if (options.selected && !values.includes(options.selected)) {
    values.unshift(options.selected)
  }
  return values.map((value) => {
    const checked = value === options.selected
    return {
      value,
      label: options.label?.(value) ?? value,
      count:
        !options.selected || checked
          ? options.format(counts.get(value) ?? 0)
          : undefined,
      href: options.href(checked ? undefined : value),
      checked,
      swatch: options.swatch?.(value),
    }
  })
}

/**
 * Links to this view with some parameters changed (`undefined` removes one). `state` holds the
 * filters without the page cursor, so every changed filter starts at the newest rows again.
 */
export function linker(path: string, state: URLSearchParams) {
  return (changes: Record<string, string | undefined> = {}) => {
    const next = new URLSearchParams(state)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    return withQuery(path, next)
  }
}
