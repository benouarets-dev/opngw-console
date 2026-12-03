"use client"

import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"
import { Area, AreaChart } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

const COLOR = {
  default: "var(--chart-1)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
} as const

const TEXT = {
  default: "",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
} as const

export type MetricTone = keyof typeof COLOR

/** One point of a sparkline; all text is formatted by the caller. */
export interface MetricPoint {
  /** Tooltip heading, e.g. the bucket's time. */
  label: string
  /** `null` leaves a gap (nothing measured). */
  value: number | null
  /** Tooltip value, e.g. "120 ms"; the plain number without. */
  display?: string
}

/** Change against a previous period: the arrow follows `direction`, the colour `good`. */
export interface MetricDelta {
  text: string
  direction: "up" | "down"
  good: boolean
}

/**
 * One figure of a metric strip: label, large value, an optional delta (↗/↘ in green or red) and
 * a hint, with a sparkline area filling the bottom edge to edge. Without measured points it shows
 * a faint flat line with a "no data" pill; without `points` at all (a figure that has no series)
 * it leaves the sparkline out. Prop-driven and free of app code.
 */
export function MetricCell({
  label,
  value,
  delta,
  hint,
  tone = "default",
  points,
  noDataLabel = "No data",
  className,
}: {
  label: string
  value: React.ReactNode
  delta?: MetricDelta
  hint?: React.ReactNode
  tone?: MetricTone
  /** Oldest first; omit for a figure without a series. */
  points?: MetricPoint[]
  noDataLabel?: string
  className?: string
}) {
  const empty = (points ?? []).every((p) => p.value === null)
  const config = {
    value: { label, color: empty ? "var(--border)" : COLOR[tone] },
  } satisfies ChartConfig
  const data = !points
    ? []
    : empty
      ? points.map((p) => ({ ...p, value: 0 }))
      : points.length === 1
        ? [points[0], points[0]]
        : points
  const Arrow =
    delta?.direction === "down" ? ArrowDownRightIcon : ArrowUpRightIcon
  return (
    <div
      data-slot="metric-cell"
      className={cn("flex min-w-0 flex-col overflow-hidden", className)}
    >
      <div className="flex flex-col gap-1 px-4 pt-4">
        <span className="text-sm text-muted-foreground">{label}</span>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "text-2xl font-semibold tabular-nums",
              (!points || !empty) && TEXT[tone]
            )}
          >
            {value}
          </span>
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
                delta.good ? "text-success" : "text-destructive"
              )}
            >
              <Arrow className="size-3.5" aria-hidden />
              {delta.text}
            </span>
          )}
        </div>
        <span className="min-h-4 text-xs text-muted-foreground">{hint}</span>
      </div>
      {points && (
        <div className="relative mt-auto">
          <ChartContainer config={config} className="aspect-auto h-14 w-full">
            <AreaChart
              data={data}
              margin={{ top: 6, right: 0, bottom: 0, left: 0 }}
            >
              {!empty && (
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      hideIndicator
                      labelFormatter={(_, payload) =>
                        String(payload?.[0]?.payload?.label ?? "")
                      }
                      formatter={(v, _, item) =>
                        (item?.payload as MetricPoint | undefined)?.display ??
                        String(v)
                      }
                    />
                  }
                />
              )}
              <Area
                dataKey="value"
                type="monotone"
                stroke="var(--color-value)"
                fill="var(--color-value)"
                fillOpacity={empty ? 0 : 0.15}
                strokeWidth={1.5}
                isAnimationActive={false}
              />
            </AreaChart>
          </ChartContainer>
          {empty && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="rounded-full border bg-background px-2 py-0.5 text-xs text-muted-foreground">
                {noDataLabel}
              </span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}
