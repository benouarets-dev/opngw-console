"use client"

import {
  ChartColumnIcon,
  CircleAlertIcon,
  MoveHorizontalIcon,
  TableIcon,
} from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** A column of the table view of a chart. */
export interface ChartTableColumn {
  key: string
  label: string
  /** Right-aligned, tabular figures. */
  numeric?: boolean
  format?: (value: unknown) => string
}

/** The data behind a chart as a table: the "view as table" alternative. */
export interface ChartTableData {
  columns: ChartTableColumn[]
  rows: Record<string, unknown>[]
}

/** One entry of a chart legend. */
export interface ChartLegendItem {
  key: string
  label: string
  color: string
  /** A dashed swatch (targets, forecasts, comparison periods). */
  dashed?: boolean
  /** A round marker instead of a square. */
  marker?: "square" | "dot" | "line"
}

/** The texts of the chart card. */
export interface ChartCardLabels {
  viewTable: string
  viewChart: string
  empty: string
  /** Accessible name of the legend. */
  legend: string
  /** Toggle of a series in an interactive legend: `{series}`. */
  toggleSeries: string
  /** Announced while `loading`. */
  loading: string
  /** Under a `ChartScroll` that is wider than its box. */
  scrollHint: string
}

export const CHART_CARD_LABELS: ChartCardLabels = {
  viewTable: "View as table",
  viewChart: "View as chart",
  empty: "No data",
  legend: "Legend",
  toggleSeries: "Show or hide {series}",
  loading: "Loading chart",
  scrollHint: "Scroll sideways to see more",
}

/**
 * The legend of a chart: a swatch and a name per series, always in text ink (the swatch carries
 * identity). With `hidden` and `onToggle` each entry is a toggle button that hides its series;
 * hidden series keep their colour, so the others never repaint.
 */
export function ChartLegend({
  items,
  hidden,
  onToggle,
  labels: custom,
  className,
}: {
  items: ChartLegendItem[]
  hidden?: string[]
  onToggle?: (key: string) => void
  labels?: Partial<ChartCardLabels>
  className?: string
}) {
  const labels = { ...CHART_CARD_LABELS, ...custom }
  return (
    <ul
      data-slot="chart-legend"
      aria-label={labels.legend}
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground",
        className
      )}
    >
      {items.map((item) => {
        const off = hidden?.includes(item.key)
        const swatch = (
          <span
            aria-hidden
            className={cn(
              "shrink-0",
              item.marker === "line"
                ? "h-0.5 w-3"
                : item.marker === "dot"
                  ? "size-2 rounded-full"
                  : "size-2.5 rounded-[2px]",
              item.dashed && "border border-dashed bg-transparent!"
            )}
            style={{
              background: item.color,
              borderColor: item.dashed ? item.color : undefined,
            }}
          />
        )
        return (
          <li key={item.key}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={!off}
                aria-label={labels.toggleSeries.replace("{series}", item.label)}
                onClick={() => onToggle(item.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  off && "line-through opacity-50"
                )}
              >
                {swatch}
                {item.label}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                {swatch}
                {item.label}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** The table view of a chart's data. */
export function ChartDataTable({
  data,
  caption,
  className,
}: {
  data: ChartTableData
  caption?: string
  className?: string
}) {
  return (
    <div
      data-slot="chart-data-table"
      className={cn("max-h-80 overflow-auto rounded-md border", className)}
    >
      <Table>
        {caption && <caption className="sr-only">{caption}</caption>}
        <TableHeader>
          <TableRow>
            {data.columns.map((c) => (
              <TableHead
                key={c.key}
                className={cn(c.numeric && "text-right")}
                scope="col"
              >
                {c.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.rows.map((row, i) => (
            <TableRow key={i}>
              {data.columns.map((c) => {
                const v = row[c.key]
                return (
                  <TableCell
                    key={c.key}
                    className={cn(
                      c.numeric && "text-right font-mono tabular-nums"
                    )}
                  >
                    {c.format
                      ? c.format(v)
                      : v === null || v === undefined
                        ? "–"
                        : String(v)}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/**
 * A horizontal scroller for charts and tables that are wider than a phone: the content keeps its
 * width (`minWidth`), the cut edge fades while there is more to the side, and a hint shows under
 * it. Measured with a ResizeObserver in a ref callback, so nothing renders differently on the
 * server.
 */
export function ChartScroll({
  minWidth,
  hint = CHART_CARD_LABELS.scrollHint,
  className,
  frameClassName,
  contentClassName,
  children,
}: {
  /** The width the content needs (px or any CSS length); without it the content sizes itself. */
  minWidth?: number | string
  /** The hint under the scroller; `null` hides it. */
  hint?: React.ReactNode
  className?: string
  /** The frame around the scroller (a border, rounded corners). */
  frameClassName?: string
  contentClassName?: string
  children: React.ReactNode
}) {
  const [state, setState] = React.useState({ overflow: false, end: true })
  const ref = React.useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const measure = () => {
      const overflow = el.scrollWidth > el.clientWidth + 1
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
      setState((s) =>
        s.overflow === overflow && s.end === end ? s : { overflow, end }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    el.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener("scroll", measure)
    }
  }, [])
  return (
    <div
      data-slot="chart-scroll"
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
    >
      <div className={cn("relative min-w-0 overflow-hidden", frameClassName)}>
        <div ref={ref} className="overflow-x-auto overscroll-x-contain">
          <div className={contentClassName} style={{ minWidth }}>
            {children}
          </div>
        </div>
        {state.overflow && !state.end && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-background to-transparent"
          />
        )}
      </div>
      {state.overflow && hint !== null && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <MoveHorizontalIcon aria-hidden className="size-3.5" />
          {hint}
        </p>
      )}
    </div>
  )
}

type Tip = { content: React.ReactNode; x: number; y: number } | null

/**
 * A floating tooltip for custom SVG charts. Call `show(event, content)` from a mark's pointer
 * handler (it positions the tip over the pointer inside the `host` element) and `hide()` on leave;
 * render `tip` inside the relatively positioned host.
 */
export function useChartTip() {
  const [tip, setTip] = React.useState<Tip>(null)
  const host = React.useRef<HTMLDivElement | null>(null)
  const show = React.useCallback(
    (
      event: React.PointerEvent | React.FocusEvent,
      content: React.ReactNode
    ) => {
      const box = host.current?.getBoundingClientRect()
      if (!box) return
      if ("clientX" in event) {
        setTip({
          content,
          x: event.clientX - box.left,
          y: event.clientY - box.top,
        })
      } else {
        const r = (event.target as Element).getBoundingClientRect()
        setTip({
          content,
          x: r.left - box.left + r.width / 2,
          y: r.top - box.top,
        })
      }
    },
    []
  )
  const hide = React.useCallback(() => setTip(null), [])
  const node = tip && (
    <div
      role="presentation"
      className="pointer-events-none absolute z-20 min-w-32 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl"
      style={{ left: tip.x, top: tip.y }}
    >
      {tip.content}
    </div>
  )
  return { host, show, hide, tip: node }
}

/** A tooltip row: swatch, name and value (the value in mono, text ink). */
export function TipRow({
  color,
  label,
  value,
  dashed,
}: {
  color?: string
  label: React.ReactNode
  value: React.ReactNode
  dashed?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        {color && (
          <span
            aria-hidden
            className={cn(
              "size-2.5 shrink-0 rounded-[2px]",
              dashed && "border border-dashed bg-transparent!"
            )}
            style={{ background: color, borderColor: color }}
          />
        )}
        {label}
      </span>
      <span className="font-mono font-medium text-foreground tabular-nums">
        {value}
      </span>
    </div>
  )
}

/**
 * The frame of every opngw chart: a card with title, description, actions, an optional legend
 * and a "view as table" toggle that swaps the chart for its data as a table (the accessible
 * alternative). The chart area is a `role="img"` with the `summary` as its accessible name. With
 * `bare` only the body renders (inside a widget frame, small multiples, a custom layout).
 */
export function ChartCard({
  title,
  description,
  action,
  footer,
  summary,
  table,
  legend,
  view: viewProp,
  defaultView = "chart",
  onViewChange,
  tableToggle = true,
  empty = false,
  loading = false,
  error,
  bare = false,
  labels: custom,
  className,
  contentClassName,
  children,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  /** Controls in the header (metric toggles, menus). */
  action?: React.ReactNode
  footer?: React.ReactNode
  /** The accessible description of the chart (`role="img"`). */
  summary: string
  /** The data as a table, for the table view. */
  table?: ChartTableData
  /** A legend under the header; pass a `ChartLegend` (or anything). */
  legend?: React.ReactNode
  view?: "chart" | "table"
  defaultView?: "chart" | "table"
  onViewChange?: (view: "chart" | "table") => void
  /** Show the chart/table toggle (when `table` is given). */
  tableToggle?: boolean
  /** Show the empty text instead of the chart. */
  empty?: boolean
  /** Show a skeleton instead of the chart while its data loads. */
  loading?: boolean
  /** Show this message (with an alert icon) instead of the chart when its data failed to load. */
  error?: React.ReactNode
  bare?: boolean
  labels?: Partial<ChartCardLabels>
  className?: string
  contentClassName?: string
  /** The chart. */
  children: React.ReactNode
}) {
  const labels = { ...CHART_CARD_LABELS, ...custom }
  const [viewState, setViewState] = React.useState(defaultView)
  const view = viewProp ?? viewState
  const setView = (next: "chart" | "table") => {
    setViewState(next)
    onViewChange?.(next)
  }
  const toggle =
    table && tableToggle && !loading && !error && !empty ? (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-pressed={view === "table"}
        aria-label={view === "table" ? labels.viewChart : labels.viewTable}
        title={view === "table" ? labels.viewChart : labels.viewTable}
        onClick={() => setView(view === "table" ? "chart" : "table")}
      >
        {view === "table" ? <ChartColumnIcon /> : <TableIcon />}
      </Button>
    ) : null
  const body = loading ? (
    <div role="status" aria-label={labels.loading} className="h-40 w-full">
      <Skeleton className="size-full" />
    </div>
  ) : error ? (
    <div
      role="alert"
      className="flex h-40 w-full items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground"
    >
      <CircleAlertIcon
        aria-hidden
        className="size-4 shrink-0 text-destructive"
      />
      <span>{error}</span>
    </div>
  ) : empty ? (
    <div className="flex h-40 w-full items-center justify-center text-sm text-muted-foreground">
      {labels.empty}
    </div>
  ) : view === "table" && table ? (
    <ChartDataTable
      data={table}
      caption={typeof title === "string" ? title : summary}
    />
  ) : (
    <div role="img" aria-label={summary} className="w-full">
      {children}
    </div>
  )
  if (bare)
    return (
      <div
        data-slot="chart-card"
        className={cn("flex flex-col gap-3", className)}
      >
        {(title || action || toggle) && (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {title && <div className="text-sm font-medium">{title}</div>}
              {description && (
                <div className="text-xs text-muted-foreground">
                  {description}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1">
              {action}
              {toggle}
            </div>
          </div>
        )}
        {legend}
        <div className={contentClassName}>{body}</div>
        {footer}
      </div>
    )
  return (
    <Card data-slot="chart-card" className={cn("gap-4", className)}>
      {(title || description || action || toggle) && (
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && <CardDescription>{description}</CardDescription>}
          {(action || toggle) && (
            <CardAction className="flex items-center gap-1">
              {action}
              {toggle}
            </CardAction>
          )}
        </CardHeader>
      )}
      <CardContent className={cn("flex flex-col gap-3", contentClassName)}>
        {legend}
        {body}
      </CardContent>
      {footer && (
        <CardFooter className="text-sm text-muted-foreground">
          {footer}
        </CardFooter>
      )}
    </Card>
  )
}
