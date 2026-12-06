"use client"

import { Bar, BarChart, XAxis, YAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

/** About this many time labels under the bars. */
const TICKS = 6

/** Props recharts passes to a custom axis tick. */
interface TickProps {
  x?: number | string
  y?: number | string
  index?: number
  visibleTicksCount?: number
  payload?: { value: number | string }
}

/**
 * An axis label in the chart's own text style (sans, text-xs, muted). The first label is anchored
 * at its start and the last at its end, so neither is clipped at the edges of the chart.
 */
function EdgeTick({
  x,
  y,
  index = 0,
  visibleTicksCount = 1,
  payload,
  format,
}: TickProps & { format: (value: number | string) => string }) {
  const anchor =
    visibleTicksCount > 1 && index === 0
      ? "start"
      : index === visibleTicksCount - 1 && visibleTicksCount > 1
        ? "end"
        : "middle"
  return (
    <text x={x} y={y} dy="0.71em" textAnchor={anchor} fill="currentColor">
      {payload ? format(payload.value) : ""}
    </text>
  )
}

/** One bar of the histogram. */
export interface HistogramBucket {
  /** Start of the bucket (Unix milliseconds). */
  at: number
  /** Length of the bucket (milliseconds). */
  size: number
  ok: number
  errors: number
}

/**
 * Rows over time as equal bars of round buckets: the good ones muted, errors in destructive on
 * top; empty buckets keep a faint baseline so the time axis reads evenly. The buckets come in as
 * a prop; labels and the locale for the time axis too. Fills its parent (give it a height).
 */
export function LogHistogram({
  buckets,
  okLabel = "Requests",
  errorLabel,
  locale = "en-US",
  label = "Histogram",
}: {
  /** Equal buckets, oldest first. */
  buckets: HistogramBucket[]
  okLabel?: string
  /** Without it, every row counts as good (e.g. an audit log). */
  errorLabel?: string
  /** BCP 47 locale for the time labels. */
  locale?: string
  /** Accessible name of the chart. */
  label?: string
}) {
  if (buckets.length === 0) return null
  const config = {
    ok: { label: okLabel, color: "var(--muted-foreground)" },
    errors: { label: errorLabel ?? okLabel, color: "var(--destructive)" },
  } satisfies ChartConfig
  const size = buckets[0].size
  const span = buckets.at(-1)!.at + size - buckets[0].at
  const tick = new Intl.DateTimeFormat(
    locale,
    span > 2 * 86400_000
      ? { month: "short", day: "numeric" }
      : size < 60_000
        ? { hour: "2-digit", minute: "2-digit", second: "2-digit" }
        : { hour: "2-digit", minute: "2-digit" }
  )
  const time = new Intl.DateTimeFormat(locale ?? "en-US", {
    dateStyle: "medium",
    timeStyle: size < 60_000 ? "medium" : "short",
  })
  // Evenly spaced labels; neighbours with the same text are dropped.
  const step = Math.max(1, Math.round(buckets.length / TICKS))
  const ticks: number[] = []
  let last = ""
  for (let i = 0; i < buckets.length; i += step) {
    const text = tick.format(new Date(buckets[i].at))
    if (text === last) continue
    last = text
    ticks.push(buckets[i].at)
  }
  const max = Math.max(1, ...buckets.map((b) => b.ok + b.errors))
  // A faint track under every bar; real counts stack on top of it.
  const data = buckets.map((b) => ({
    ...b,
    track: b.ok + b.errors === 0 ? max * 0.04 : 0,
  }))
  return (
    <ChartContainer
      data-slot="log-histogram"
      config={config}
      className="aspect-auto size-full"
      aria-label={label}
      role="img"
    >
      <BarChart
        data={data}
        margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        barCategoryGap="12%"
      >
        <YAxis hide domain={[0, max]} />
        <XAxis
          dataKey="at"
          ticks={ticks}
          interval={0}
          tickLine={false}
          axisLine={false}
          height={24}
          tickMargin={6}
          tick={(props: TickProps) => (
            <EdgeTick
              {...props}
              format={(at) => tick.format(new Date(Number(at)))}
            />
          )}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={
            <ChartTooltipContent
              hideIndicator={false}
              labelFormatter={(_, payload) => {
                const at = payload?.[0]?.payload?.at
                return typeof at === "number"
                  ? `${time.format(new Date(at))} – ${tick.format(new Date(at + size))}`
                  : ""
              }}
              formatter={(value, name) =>
                name === "track" ? null : (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">
                      {config[name as "ok" | "errors"]?.label}
                    </span>
                    <span className="font-mono tabular-nums">
                      {String(value)}
                    </span>
                  </div>
                )
              }
            />
          }
        />
        <Bar
          dataKey="track"
          stackId="r"
          fill="var(--border)"
          radius={1}
          isAnimationActive={false}
        />
        <Bar
          dataKey="ok"
          stackId="r"
          fill="var(--color-ok)"
          fillOpacity={0.55}
          isAnimationActive={false}
        />
        {errorLabel && (
          <Bar
            dataKey="errors"
            stackId="r"
            fill="var(--color-errors)"
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
          />
        )}
      </BarChart>
    </ChartContainer>
  )
}
