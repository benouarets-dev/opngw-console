import Link from "next/link"

import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { TimeSeriesCard } from "@/components/opngw/time-series-card"
import {
  type AppMetrics,
  METRIC_RANGES,
  type MetricRange,
} from "@/lib/app-overview"

import type { Context } from "./tabs"

const RANGE_LABEL = {
  "1h": "appOverview.range.1h",
  "24h": "appOverview.range.24h",
  "7d": "appOverview.range.7d",
  "30d": "appOverview.range.30d",
} as const

/**
 * The request metrics the gateways count per component (opngw ADR-0158), below the overview's
 * metric strip: environment and range as URL parameters (`menv`, `mrange`), requests by status
 * class and latency percentiles per step, and the range per component.
 */
export function RequestMetricsDetail({
  ctx,
  metrics,
}: {
  ctx: Context
  metrics: AppMetrics
}) {
  const { t, locale, app } = ctx
  const range: MetricRange = metrics.range ?? "24h"
  const environment = metrics.environment ?? ""
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const long = range === "7d" || range === "30d"
  const time = new Intl.DateTimeFormat(
    locale,
    long
      ? { month: "short", day: "numeric", hour: "2-digit" }
      : { hour: "2-digit", minute: "2-digit" }
  )
  const href = (next: { menv?: string; mrange?: string }) =>
    `?${new URLSearchParams({
      menv: next.menv ?? environment,
      mrange: next.mrange ?? range,
    })}`
  const ms = (v: number | null) => (v === null ? "–" : `${number.format(v)} ms`)
  const points = metrics.requests > 0 ? (metrics.points ?? []) : []
  const label = (at: string) => time.format(new Date(at))
  const pill =
    "rounded-md border px-2 py-1 text-muted-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
  return (
    <>
      <nav
        aria-label={t("appOverview.metricsChoice")}
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        {app.environments.length > 1 &&
          app.environments.map((e) => (
            <Link
              key={e}
              href={href({ menv: e })}
              aria-current={e === environment ? "page" : undefined}
              className={pill}
            >
              {e}
            </Link>
          ))}
        {app.environments.length > 1 && (
          <span aria-hidden className="mx-1 h-4 w-px bg-border" />
        )}
        {(Object.keys(METRIC_RANGES) as MetricRange[]).map((r) => (
          <Link
            key={r}
            href={href({ mrange: r })}
            aria-current={r === range ? "page" : undefined}
            className={pill}
          >
            {t(RANGE_LABEL[r])}
          </Link>
        ))}
      </nav>
      <TimeSeriesCard
        title={t("appOverview.requestsByStatus")}
        description={t("appOverview.requestsByStatusHint", { environment })}
        kind="bar"
        stacked
        xKey="at"
        data={points.map((p) => ({
          at: label(p.at),
          s2xx: p.status_2xx,
          s3xx: p.status_3xx,
          s4xx: p.status_4xx,
          s5xx: p.status_5xx,
        }))}
        series={[
          { key: "s2xx", label: "2xx", color: "var(--chart-1)" },
          { key: "s3xx", label: "3xx", color: "var(--chart-3)" },
          { key: "s4xx", label: "4xx", color: "var(--chart-4)" },
          { key: "s5xx", label: "5xx", color: "var(--chart-2)" },
        ]}
        emptyLabel={t("appOverview.noRequests")}
        locale={locale}
      />
      <TimeSeriesCard
        title={t("appOverview.latency")}
        description={t("appOverview.latencyHint")}
        kind="line"
        xKey="at"
        data={points.map((p) => ({
          at: label(p.at),
          p50: p.p50_ms,
          p95: p.p95_ms,
          p99: p.p99_ms,
        }))}
        series={[
          { key: "p50", label: "p50 (ms)" },
          { key: "p95", label: "p95 (ms)" },
          { key: "p99", label: "p99 (ms)" },
        ]}
        emptyLabel={t("appOverview.noRequests")}
        locale={locale}
      />
      <SectionCard
        title={t("appOverview.perComponent")}
        description={t("appOverview.perComponentHint")}
        flush
      >
        <DataTable
          bare
          id="request-components"
          columns={[
            { id: "component", header: t("appOverview.component") },
            {
              id: "requests",
              header: t("appOverview.requests"),
              align: "right",
            },
            { id: "c4xx", header: "4xx", align: "right" },
            { id: "c5xx", header: "5xx", align: "right" },
            { id: "p50", header: "p50", align: "right" },
            { id: "p95", header: "p95", align: "right" },
            { id: "p99", header: "p99", align: "right" },
          ]}
          empty={t("appOverview.metricsNoRoutes")}
          rows={(metrics.components ?? []).map((c) => ({
            id: c.component,
            cells: {
              component: <span className="font-medium">{c.component}</span>,
              requests: (
                <span className="tabular-nums">
                  {number.format(c.requests)}
                </span>
              ),
              c4xx: (
                <span className="tabular-nums">
                  {number.format(c.status_4xx)}
                </span>
              ),
              c5xx: (
                <span
                  className={
                    c.status_5xx > 0
                      ? "text-destructive tabular-nums"
                      : "tabular-nums"
                  }
                >
                  {number.format(c.status_5xx)}
                </span>
              ),
              p50: <span className="tabular-nums">{ms(c.p50_ms)}</span>,
              p95: <span className="tabular-nums">{ms(c.p95_ms)}</span>,
              p99: <span className="tabular-nums">{ms(c.p99_ms)}</span>,
            },
          }))}
        />
      </SectionCard>
    </>
  )
}
