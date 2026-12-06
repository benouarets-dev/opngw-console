export const SERIES_LIMIT = 5

/**
 * The colour of the n-th series (0-based) as a CSS variable of the palette. Colours follow the
 * series in a fixed order and are never cycled: series past the fifth share the neutral "Other"
 * colour, so fold them with `foldOther` first.
 */
export const seriesColor = (index: number) =>
  index < SERIES_LIMIT ? `var(--chart-${index + 1})` : OTHER_COLOR

/** The neutral colour of the "Other" series and of context marks. */
export const OTHER_COLOR = "var(--muted-foreground)"

/** Positive / negative / neutral colours of diverging and waterfall charts (two hues + gray). */
export const DIVERGING = {
  positive: "var(--chart-1)",
  negative: "var(--chart-2)",
  neutral: "var(--muted-foreground)",
} as const

/** A sequential step of one hue: `share` 0…1 from the muted surface to `color`. */
export const sequential = (share: number, color = "var(--chart-1)") =>
  `color-mix(in oklch, ${color} ${Math.round(
    12 + Math.max(0, Math.min(1, share)) * 88
  )}%, var(--muted))`

/** A series of a multi-series chart. */
export interface ChartSeries {
  /** The data key in the rows. */
  key: string
  label: string
  /** A CSS colour; defaults to the palette slot of its position. */
  color?: string
}

/**
 * Keeps the first `limit - 1` series (by their order, which should be by importance) and folds
 * the rest into one "Other" series whose value is the sum. Returns the new series and rows.
 */
export function foldOther<Row extends Record<string, unknown>>(
  series: ChartSeries[],
  rows: Row[],
  otherLabel = "Other",
  limit = SERIES_LIMIT
): { series: ChartSeries[]; rows: Row[] } {
  if (series.length <= limit) return { series, rows }
  const kept = series.slice(0, limit - 1)
  const folded = series.slice(limit - 1)
  return {
    series: [
      ...kept,
      { key: "__other", label: otherLabel, color: OTHER_COLOR },
    ],
    rows: rows.map((row) => ({
      ...row,
      __other: folded.reduce((s, f) => s + (Number(row[f.key]) || 0), 0),
    })),
  }
}

/** Colours of series by position (explicit colours win). */
export const withColors = (series: ChartSeries[]) =>
  series.map((s, i) => ({ ...s, color: s.color ?? seriesColor(i) }))

/** Fills `{name}` placeholders of a label template. */
export const fill = (
  text: string,
  values: Record<string, string | number | undefined>
) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""))

/** A number formatter for a locale; `compact` for axis ticks. */
export const numberFormat = (
  locale = "en-US",
  options: Intl.NumberFormatOptions = {}
) =>
  new Intl.NumberFormat(locale ?? "en-US", {
    maximumFractionDigits: 1,
    ...options,
  })

/** Formats a value with a locale, compact by default (axis ticks, labels). */
export const compactNumber = (locale = "en-US") => {
  const f = new Intl.NumberFormat(locale ?? "en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  })
  return (value: number) => f.format(value)
}

/** Percent formatter for a locale; values are shares (0.25 = 25 %). */
export const percentFormat = (locale = "en-US", digits = 0) => {
  const f = new Intl.NumberFormat(locale ?? "en-US", {
    style: "percent",
    maximumFractionDigits: digits,
  })
  return (value: number) => f.format(value)
}

/** "Nice" axis bounds and ticks for a value range. */
export function niceTicks(min: number, max: number, count = 5) {
  if (min === max) {
    max = min + 1
  }
  const span = max - min
  const step0 = span / Math.max(1, count)
  const mag = 10 ** Math.floor(Math.log10(step0))
  const norm = step0 / mag
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10))
  return { min: lo, max: hi, step, ticks }
}

/** Quantiles of sorted numbers (linear interpolation). */
export function quantile(sorted: number[], q: number) {
  if (sorted.length === 0) return NaN
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  return sorted[base + 1] !== undefined
    ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
    : sorted[base]
}

/** Quotes one CSV cell. */
const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value)
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Rows to CSV text (RFC 4180, comma separated, header first). */
export function toCsv(
  columns: { key: string; label: string }[],
  rows: Record<string, unknown>[]
) {
  return [
    columns.map((c) => csvCell(c.label)).join(","),
    ...rows.map((row) => columns.map((c) => csvCell(row[c.key])).join(",")),
  ].join("\n")
}

/** Saves text as a file in the browser (an object URL on a temporary link). */
export function downloadText(
  name: string,
  text: string,
  type = "text/plain;charset=utf-8"
) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** The largest `<svg>` in `root` (the chart, not an icon in its header), or `root` itself. */
export function largestSvg(root: Element | null): SVGSVGElement | null {
  if (!root) return null
  if (root instanceof SVGSVGElement) return root
  let best: SVGSVGElement | null = null
  let area = 0
  root.querySelectorAll("svg").forEach((svg) => {
    const box = svg.getBoundingClientRect()
    if (box.width * box.height > area) {
      area = box.width * box.height
      best = svg
    }
  })
  return best
}

/**
 * Serialises an `<svg>` (or the largest one inside `root`) to a standalone SVG string: CSS
 * variables and `currentColor` are resolved to the computed colours, so the file looks like the
 * screen.
 */
export function serializeSvg(root: Element | null) {
  const svg = largestSvg(root)
  if (!svg) return null
  const clone = svg.cloneNode(true) as SVGSVGElement
  const source = svg.querySelectorAll("*")
  const target = clone.querySelectorAll("*")
  const props = [
    "fill",
    "stroke",
    "stroke-width",
    "stroke-dasharray",
    "opacity",
    "font-size",
    "font-family",
    "font-weight",
  ]
  source.forEach((node, i) => {
    const style = getComputedStyle(node)
    const out = target[i] as SVGElement
    for (const p of props) {
      const v = style.getPropertyValue(p)
      if (v) out.style.setProperty(p, v)
    }
  })
  const box = svg.getBoundingClientRect()
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg")
  if (!clone.getAttribute("width"))
    clone.setAttribute("width", String(Math.round(box.width)))
  if (!clone.getAttribute("height"))
    clone.setAttribute("height", String(Math.round(box.height)))
  return new XMLSerializer().serializeToString(clone)
}

/** Renders an SVG string to a PNG data URL (2× scale) on a canvas, with a background colour. */
export function svgToPng(
  svg: string,
  width: number,
  height: number,
  background = "#ffffff",
  scale = 2
): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = width * scale
      canvas.height = height * scale
      const context = canvas.getContext("2d")
      if (!context) return reject(new Error("No canvas"))
      context.fillStyle = background
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL("image/png"))
    }
    image.onerror = reject
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}
