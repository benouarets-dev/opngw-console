"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { type Stat, StatCards } from "@/components/page/stat-cards"
import { TopListCard } from "@/components/page/top-list"
import {
  Card,
  CardContent,
  CardDescription,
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

/** Values per `size` seconds, so a sparkline stays calm. */
function buckets(values: number[], size = 10): number[] {
  const out: number[] = []
  for (let i = 0; i < values.length; i += size)
    out.push(values.slice(i, i + size).reduce((sum, v) => sum + v, 0))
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
  const config = {
    ok: { label: t("usage.requests"), color: "var(--chart-1)" },
    errors: { label: t("live.errorRate"), color: "var(--destructive)" },
  } satisfies ChartConfig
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
  const errorTone = (rate: number): Stat["tone"] =>
    rate > 0.05 ? "danger" : rate > 0.01 ? "warning" : "default"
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
      tone:
        g.error_rate > 0.05
          ? ("danger" as const)
          : g.error_rate > 0.01
            ? ("warning" as const)
            : ("default" as const),
      href: href?.(g.key),
    }))
  return (
    <>
      <StatCards
        items={[
          {
            label: t("live.rps"),
            value: number.format(live.rps),
            hint: t("live.total", { count: compact.format(total) }),
            series: buckets(live.series.map((p) => p.requests)),
          },
          {
            label: t("live.errorRate"),
            value: percent.format(live.error_rate),
            hint: t("live.errorCount", { count: compact.format(errors) }),
            tone: errorTone(live.error_rate),
            series: buckets(live.series.map((p) => p.errors)),
          },
          {
            label: t("live.clientErrorRate"),
            value: percent.format(live.client_error_rate),
            tone: live.client_error_rate > 0.2 ? "warning" : "default",
          },
          {
            label: t("live.latency"),
            value: ms(live.p95_ms),
            hint: `${t("live.p50")} ${ms(live.p50_ms)}`,
          },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle>{t("live.rps")}</CardTitle>
          <CardDescription>
            {t("live.requests", { window: live.window })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={config} className="aspect-auto h-64 w-full">
            <BarChart
              data={data}
              margin={{ left: 0, right: 8 }}
              barCategoryGap={1}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="at"
                tickLine={false}
                axisLine={false}
                minTickGap={48}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="ok"
                stackId="r"
                fill="var(--color-ok)"
                isAnimationActive={false}
              />
              <Bar
                dataKey="errors"
                stackId="r"
                fill="var(--color-errors)"
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <TopListCard
          title={t("live.routes")}
          rows={groups(
            live.routes,
            (key) => `/t/${tenant}/traffic?route=${encodeURIComponent(key)}`
          )}
          empty={t("live.quiet")}
          footer={t("live.groupHint")}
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
