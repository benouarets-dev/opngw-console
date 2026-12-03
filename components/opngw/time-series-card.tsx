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
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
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
  /** A CSS colour; defaults to `var(--chart-1)`, `var(--chart-2)`, … in order. */
  color?: string
}

/** One point in time: the x value under `xKey`, a number (or `null` for a gap) per series. */
export type TimeSeriesRow = Record<string, string | number | null>

/**
 * A card with one time-series chart: bars, areas or lines of one or more series over a shared x
 * axis, stacked by default, with tooltip and legend. Prop-driven; the x values come formatted or
 * are formatted by `formatX`.
 */
export function TimeSeriesCard({
  title,
  description,
  action,
  footer,
  data,
  series,
  xKey = "at",
  kind = "bar",
  stacked = true,
  legend = series.length > 1,
  formatX,
  emptyLabel = "No data",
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
  emptyLabel?: string
  className?: string
  /** Size of the chart; defaults to a 16rem high, full-width area. */
  chartClassName?: string
}) {
  const config = Object.fromEntries(
    series.map((s, i) => [
      s.key,
      { label: s.label, color: s.color ?? `var(--chart-${(i % 5) + 1})` },
    ])
  ) satisfies ChartConfig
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
        width={36}
      />
      <ChartTooltip
        content={
          <ChartTooltipContent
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
      {legend && <ChartLegend content={<ChartLegendContent />} />}
    </>
  )
  const margin = { left: 0, right: 8 }
  return (
    <Card data-slot="time-series-card" className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div
            className={cn(
              "flex h-64 w-full items-center justify-center text-sm text-muted-foreground",
              chartClassName
            )}
          >
            {emptyLabel}
          </div>
        ) : (
          <ChartContainer
            config={config}
            className={cn("aspect-auto h-64 w-full", chartClassName)}
          >
            {kind === "bar" ? (
              <BarChart data={data} margin={margin} barCategoryGap={1}>
                {axes}
                {series.map((s, i) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    stackId={stackId}
                    fill={`var(--color-${s.key})`}
                    radius={!stacked || i === last ? [3, 3, 0, 0] : 0}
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
                    strokeWidth={1.5}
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
                    strokeWidth={1.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            )}
          </ChartContainer>
        )}
      </CardContent>
      {footer && (
        <CardFooter className="text-sm text-muted-foreground">
          {footer}
        </CardFooter>
      )}
    </Card>
  )
}
