import { cn } from "@/lib/utils"

const COLOR = {
  default: "var(--chart-1)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
} as const

export type SparklineTone = keyof typeof COLOR

/** The texts of a sparkline. */
export interface SparklineLabels {
  /** Accessible summary: `{label}`, `{count}`, `{min}`, `{max}`, `{last}`. */
  summary: string
  /** Accessible text when no point was measured: `{label}`. */
  empty: string
}

export const SPARKLINE_LABELS: SparklineLabels = {
  summary: "{label}: {count} points, min {min}, max {max}, last {last}",
  empty: "{label}: no data",
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""))

/**
 * A word-sized trend line without axes: a 2px line (optionally over a faint area) of the values
 * scaled to its own box, with a dot on the last point. `null` values leave gaps. Plain SVG that
 * renders on the server; for screen readers it is one image with a min/max/last summary.
 */
export function Sparkline({
  values,
  label = "Trend",
  kind = "line",
  tone = "default",
  color,
  min: fixedMin,
  max: fixedMax,
  showLast = true,
  format: formatProp,
  locale = "en-US",
  labels: custom,
  className,
}: {
  /** Oldest first; `null` for a gap. */
  values: (number | null)[]
  /** What the values are, for the accessible summary. */
  label?: string
  kind?: "line" | "area"
  tone?: SparklineTone
  /** A CSS colour; overrides `tone`. */
  color?: string
  /** Lower end of the scale; defaults to the smallest value. */
  min?: number
  /** Upper end of the scale; defaults to the largest value. */
  max?: number
  /** A dot on the last measured point. */
  showLast?: boolean
  /** Formats the numbers of the summary; by default a number in `locale`. */
  format?: (value: number) => string
  /** Formats the summary's numbers when no `format` is given. */
  locale?: string
  labels?: Partial<SparklineLabels>
  /** Size it with height and width classes; defaults to 2rem by 6rem. */
  className?: string
}) {
  const labels = { ...SPARKLINE_LABELS, ...custom }
  const format =
    formatProp ??
    ((value: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        maximumFractionDigits: 2,
      }).format(value))
  const measured = values.filter((v): v is number => v !== null)
  const stroke = color ?? COLOR[tone]
  const W = 100
  const H = 32
  const pad = 2
  const lo = fixedMin ?? Math.min(...measured)
  const hi = fixedMax ?? Math.max(...measured)
  const span = hi - lo || 1
  const step = values.length > 1 ? W / (values.length - 1) : 0
  const x = (i: number) => (values.length > 1 ? i * step : W / 2)
  const y = (v: number) => pad + (H - 2 * pad) * (1 - (v - lo) / span)

  // Runs of measured points, split at the gaps.
  const runs: { i: number; v: number }[][] = []
  let run: { i: number; v: number }[] = []
  values.forEach((v, i) => {
    if (v === null) {
      if (run.length) runs.push(run)
      run = []
    } else run.push({ i, v })
  })
  if (run.length) runs.push(run)

  const lastIndex = values.findLastIndex((v) => v !== null)
  const summary =
    measured.length === 0
      ? fill(labels.empty, { label })
      : fill(labels.summary, {
          label,
          count: measured.length,
          min: format(Math.min(...measured)),
          max: format(Math.max(...measured)),
          last: format(measured[measured.length - 1]),
        })

  return (
    <svg
      data-slot="sparkline"
      role="img"
      aria-label={summary}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn("h-8 w-24 overflow-visible", className)}
    >
      {measured.length === 0 ? (
        <line
          x1={0}
          x2={W}
          y1={H / 2}
          y2={H / 2}
          stroke="var(--border)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      ) : (
        runs.map((r, k) => {
          const points = r.map((p) => `${x(p.i)},${y(p.v)}`)
          const single = r.length === 1
          return (
            <g key={k}>
              {kind === "area" && !single && (
                <path
                  d={`M${x(r[0].i)},${H} L${points.join(" L")} L${x(r[r.length - 1].i)},${H} Z`}
                  fill={stroke}
                  fillOpacity={0.15}
                />
              )}
              {single ? (
                <line
                  x1={x(r[0].i) - 1}
                  x2={x(r[0].i) + 1}
                  y1={y(r[0].v)}
                  y2={y(r[0].v)}
                  stroke={stroke}
                  strokeWidth={2}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : (
                <polyline
                  points={points.join(" ")}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          )
        })
      )}
      {showLast && lastIndex >= 0 && (
        // A circle would be stretched by preserveAspectRatio="none"; a zero-length round-capped
        // line keeps its shape.
        <line
          x1={x(lastIndex)}
          x2={x(lastIndex)}
          y1={y(values[lastIndex] as number)}
          y2={y(values[lastIndex] as number)}
          stroke={stroke}
          strokeWidth={5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  )
}
