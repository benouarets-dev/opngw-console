"use client"

import Link from "next/link"
import * as React from "react"

import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { TimeSeriesCard } from "@/components/opngw/time-series-card"
import { TopListCard } from "@/components/opngw/top-list"
import { useI18n } from "@/lib/i18n/client"
import type { LiveGroup, LiveSnapshot } from "@/lib/types"

/**
 * One EventSource per tenant, shared by all subscribers and closed with the last one. The newest
 * snapshot is the store's value (read with useSyncExternalStore).
 */
interface Stream {
  source: EventSource
  value: LiveSnapshot | null
  listeners: Set<() => void>
}

const streams = new Map<string, Stream>()

function subscribe(tenant: string, listener: () => void) {
  let entry = streams.get(tenant)
  if (!entry) {
    const source = new EventSource(`/t/${tenant}/live/stream`)
    const created: Stream = { source, value: null, listeners: new Set() }
    source.onmessage = (event) => {
      created.value = JSON.parse(String(event.data)) as LiveSnapshot
      created.listeners.forEach((l) => l())
    }
    streams.set(tenant, created)
    entry = created
  }
  entry.listeners.add(listener)
  return () => {
    entry.listeners.delete(listener)
    if (entry.listeners.size === 0) {
      entry.source.close()
      streams.delete(tenant)
    }
  }
}

/** Sums per `size` seconds with the time of each bucket's first second, so a sparkline stays calm. */
function buckets(
  series: LiveSnapshot["series"],
  value: (point: LiveSnapshot["series"][number]) => number,
  size = 10
): { at: number; value: number }[] {
  const out: { at: number; value: number }[] = []
  for (let i = 0; i < series.length; i += size)
    out.push({
      at: series[i].at,
      value: series.slice(i, i + size).reduce((sum, p) => sum + value(p), 0),
    })
  return out
}

/**
 * Live dashboard of a tenant (ADR-0041), fed by the SSE route `/t/{tenant}/live/stream`: key
 * figures with their trend, requests and server errors per second, and the busiest routes and
 * gateways.
 */
export function LiveDashboard({
  tenant,
  initial,
}: {
  tenant: string
  initial: LiveSnapshot
}) {
  const { t, locale } = useI18n()
  const live = React.useSyncExternalStore(
    React.useCallback((listener) => subscribe(tenant, listener), [tenant]),
    () => streams.get(tenant)?.value ?? initial,
    () => initial
  )
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const compact = new Intl.NumberFormat(locale, { notation: "compact" })
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  })
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "medium" })
  const ms = (v: number | null) =>
    v === null ? "–" : `≤ ${number.format(v)} ms`
  const total = live.series.reduce((sum, p) => sum + p.requests, 0)
  const errors = live.series.reduce((sum, p) => sum + p.errors, 0)
  const errorTone = (rate: number) =>
    rate > 0.05
      ? ("danger" as const)
      : rate > 0.01
        ? ("warning" as const)
        : ("default" as const)
  // Without any request there is nothing to draw, not a series of zeros.
  const points = (value: (p: LiveSnapshot["series"][number]) => number) =>
    buckets(live.series, value).map((b) => ({
      label: time.format(new Date(b.at * 1000)),
      value: total === 0 ? null : b.value,
      display: number.format(b.value),
    }))
  const data = live.series.map((p) => ({
    at: time.format(new Date(p.at * 1000)),
    ok: p.requests - p.errors,
    errors: p.errors,
  }))
  const groups = (list: LiveGroup[], href?: (key: string) => string) =>
    list.map((g) => ({
      key: g.key,
      label: g.key,
      value: g.rps,
      display: `${number.format(g.rps)}/s`,
      aside: `${percent.format(g.error_rate)} · ${ms(g.p95_ms)}`,
      tone: errorTone(g.error_rate),
      href: href?.(g.key),
    }))
  return (
    <>
      <MetricStrip
        title={t("live.title")}
        period={t("live.period", { window: String(live.window) })}
      >
        <MetricCell
          label={t("live.rps")}
          value={number.format(live.rps)}
          hint={t("live.total", { count: compact.format(total) })}
          noDataLabel={t("metrics.noData")}
          points={points((p) => p.requests)}
        />
        <MetricCell
          label={t("live.errorRate")}
          value={percent.format(live.error_rate)}
          hint={t("live.errorCount", { count: compact.format(errors) })}
          tone={errorTone(live.error_rate)}
          noDataLabel={t("metrics.noData")}
          points={points((p) => p.errors)}
        />
        <MetricCell
          label={t("live.clientErrorRate")}
          value={percent.format(live.client_error_rate)}
          tone={live.client_error_rate > 0.2 ? "warning" : "default"}
        />
        <MetricCell
          label={t("live.latency")}
          value={ms(live.p95_ms)}
          hint={`${t("live.p50")} ${ms(live.p50_ms)}`}
        />
      </MetricStrip>
      <TimeSeriesCard
        title={t("live.rps")}
        description={t("live.requests", { window: live.window })}
        data={data}
        series={[
          { key: "ok", label: t("usage.requests"), color: "var(--chart-1)" },
          {
            key: "errors",
            label: t("live.errorRate"),
            color: "var(--destructive)",
          },
        ]}
        legend
        emptyLabel={t("live.quiet")}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <TopListCard
          title={t("live.routes")}
          rows={groups(
            live.routes,
            (key) => `/t/${tenant}/traffic?route=${encodeURIComponent(key)}`
          )}
          empty={t("live.quiet")}
          footer={t("live.groupHint")}
          linkAs={Link}
        />
        <TopListCard
          title={t("live.nodes")}
          rows={groups(live.nodes)}
          empty={t("live.quiet")}
        />
      </div>
    </>
  )
}
