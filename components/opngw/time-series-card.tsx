"use client"

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts"

import {
  ChartCard,
  type ChartCardLabels,
  ChartLegend,
} from "@/components/opngw/chart-card"
import { fill, foldOther, OTHER_COLOR } from "@/components/opngw/chart-kit"
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

/** Props recharts passes to a custom axis tick. */
interface TickProps {
  x?: number | string
  y?: number | string
  index?: number
  visibleTicksCount?: number
  payload?: { value: string | number }
}

/**
 * An x-axis label in the chart's own text style; the last one is anchored at its end, so it is
 * never clipped at the right edge (the first sits right of the y axis).
 */
function EdgeTick({
  x,
  y,
  index = 0,
  visibleTicksCount = 1,
  payload,
  format,
}: TickProps & { format?: (value: string | number) => string }) {
  const value = payload?.value ?? ""
  const last = visibleTicksCount > 1 && index === visibleTicksCount - 1
  return (
    <text
      x={x}
      y={y}
      dy="0.71em"
      textAnchor={last ? "end" : "middle"}
      fill="currentColor"
    >
      {format ? format(value) : String(value)}
    </text>
  )
}

/** One series of the chart: a key of the data rows, its legend label and colour. */
export interface TimeSeries {
  key: string
  label: string
  /**
   * A CSS colour; defaults to `var(--chart-1)` … `var(--chart-5)` in order, never cycled: with
   * more than five series the fifth and the rest are summed into one grey "Other" series.
   */
  color?: string
}

/** The texts of the time-series card. */
export interface TimeSeriesCardLabels extends Partial<ChartCardLabels> {
  empty: string
  /** The series that folds everything past the fourth when there are more than five. */
  other: string
  /** The x column of the table view. */
  x: string
  /** Accessible summary: `{title}`, `{count}` points, `{series}`, `{from}`, `{to}`. */
  summary: string
}

export const TIME_SERIES_CARD_LABELS: TimeSeriesCardLabels = {
  empty: "No data",
  other: "Other",
  x: "Time",
  summary: "{title}: {series} over {count} points from {from} to {to}",
}

/** One point in time: the x value under `xKey`, a number (or `null` for a gap) per series. */
export type TimeSeriesRow = Record<string, string | number | null>

/**
 * A card with one time-series chart: bars, areas or lines of one or more series over a shared x
 * axis, stacked by default, with tooltip and legend. Prop-driven; the x values come formatted or
 * are formatted by `formatX`. The header toggles to the data as a table; `loading` and `error`
 * replace the chart with a skeleton or a message.
 */
export function TimeSeriesCard({
  title,
  description,
  action,
  footer,
  data: rawData,
  series: rawSeries,
  xKey = "at",
  kind = "bar",
  stacked = true,
  legend = rawSeries.length > 1,
  formatX,
  formatValue: formatProp,
  locale = "en-US",
  loading = false,
  error,
  defaultView = "chart",
  emptyLabel,
  labels: custom,
  className,
  chartClassName,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Top-right slot of the header, e.g. a link button. */
  action?: React.ReactNode
  footer?: React.ReactNode
  /** Oldest first. */
  data: TimeSeriesRow[]
  series: TimeSeries[]
  xKey?: string
  kind?: "bar" | "area" | "line"
  stacked?: boolean
  legend?: boolean
  formatX?: (value: string | number) => string
  /** Formats values in the tooltip and the table; by default a number in `locale`. */
  formatValue?: (value: number) => string
  /** Formats the values and the compact y-axis ticks. */
  locale?: string
  /** Show a skeleton while the data loads. */
  loading?: boolean
  /** A message instead of the chart when the data failed to load. */
  error?: React.ReactNode
  /** Open on the chart or on its data as a table. */
  defaultView?: "chart" | "table"
  /** @deprecated Use `labels.empty`. */
  emptyLabel?: string
  labels?: Partial<TimeSeriesCardLabels>
  className?: string
  /** Size of the chart; defaults to a 16rem high, full-width area. */
  chartClassName?: string
}) {
  const labels = {
    ...TIME_SERIES_CARD_LABELS,
    ...(emptyLabel ? { empty: emptyLabel } : {}),
    ...custom,
  }
  const formatValue =
    formatProp ?? ((value: number) => value.toLocaleString(locale ?? "en-US"))
  const compact = new Intl.NumberFormat(locale ?? "en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  })
  const folded = foldOther(rawSeries, rawData, labels.other)
  const series: TimeSeries[] = folded.series
  const data: TimeSeriesRow[] = folded.rows
  const config = Object.fromEntries(
    series.map((s, i) => [
      s.key,
      {
        label: s.label,
        color: s.color ?? (i < 5 ? `var(--chart-${i + 1})` : OTHER_COLOR),
      },
    ])
  ) satisfies ChartConfig
  const xText = (v: unknown) =>
    v === undefined || v === null
      ? ""
      : formatX
        ? formatX(v as string | number)
        : String(v)
  const summary = fill(labels.summary, {
    title: typeof title === "string" ? title : "",
    series: series.map((s) => s.label).join(", "),
    count: data.length,
    from: xText(data[0]?.[xKey]),
    to: xText(data.at(-1)?.[xKey]),
  })
  const stackId = stacked ? "s" : undefined
  const last = series.length - 1
  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey={xKey}
        tickLine={false}
        axisLine={false}
        minTickGap={48}
        tickMargin={8}
        tick={(props: TickProps) => <EdgeTick {...props} format={formatX} />}
      />
      <YAxis
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
        width={40}
        tickFormatter={(value: number) => compact.format(value)}
      />
      <ChartTooltip
        content={
          <ChartTooltipContent
            formatter={(value, name, item) => (
              <span className="flex w-full items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-[2px]"
                  style={{ background: item.color }}
                />
                <span className="text-muted-foreground">
                  {config[String(name)]?.label ?? name}
                </span>
                <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
                  {typeof value === "number" ? formatValue(value) : value}
                </span>
              </span>
            )}
            labelFormatter={
              formatX
                ? (_, payload) => {
                    const x = payload?.[0]?.payload?.[xKey]
                    return x === undefined || x === null ? "" : formatX(x)
                  }
                : undefined
            }
          />
        }
      />
    </>
  )
  const margin = { left: 0, right: 8 }
  return (
    <ChartCard
      title={title}
      description={description}
      action={action}
      footer={footer}
      summary={summary}
      legend={
        legend && data.length > 0 && !loading && !error ? (
          <ChartLegend
            labels={labels}
            items={series.map((s) => ({
              key: s.key,
              label: s.label,
              color: config[s.key].color,
            }))}
          />
        ) : undefined
      }
      empty={data.length === 0}
      loading={loading}
      error={error}
      defaultView={defaultView}
      labels={labels}
      className={className}
      table={{
        columns: [
          { key: xKey, label: labels.x, format: xText },
          ...series.map((s) => ({
            key: s.key,
            label: s.label,
            numeric: true,
            format: (v: unknown) =>
              v === null || v === undefined ? "–" : formatValue(Number(v)),
          })),
        ],
        rows: data,
      }}
    >
      <ChartContainer
        aria-hidden
        config={config}
        className={cn("aspect-auto h-64 w-full", chartClassName)}
      >
        {kind === "bar" ? (
          <BarChart data={data} margin={margin} barCategoryGap={2}>
            {axes}
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId={stackId}
                fill={`var(--color-${s.key})`}
                radius={!stacked || i === last ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        ) : kind === "area" ? (
          <AreaChart data={data} margin={margin}>
            {axes}
            {series.map((s) => (
              <Area
                key={s.key}
                dataKey={s.key}
                stackId={stackId}
                type="monotone"
                stroke={`var(--color-${s.key})`}
                fill={`var(--color-${s.key})`}
                fillOpacity={0.15}
                strokeWidth={2}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        ) : (
          <LineChart data={data} margin={margin}>
            {axes}
            {series.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                type="monotone"
                stroke={`var(--color-${s.key})`}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        )}
      </ChartContainer>
    </ChartCard>
  )
}
