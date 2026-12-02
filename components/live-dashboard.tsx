"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { DataTable } from "@/components/data-table"
import { StatStrip } from "@/components/stat-strip"
import {
  type ChartConfig,
  ChartContainer,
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

const config = {
  requests: { label: "Requests", color: "var(--chart-1)" },
} satisfies ChartConfig

/** Live dashboard of a tenant: key figures, requests per second and busiest routes. */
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
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  })
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "medium" })
  const ms = (v: number | null) =>
    v === null ? "–" : `≤ ${number.format(v)} ms`
  const rows = (groups: LiveGroup[]) =>
    groups.map((g) => [
      <code key="k" className="text-xs">
        {g.key}
      </code>,
      <span key="r" className="tabular-nums">
        {number.format(g.rps)}
      </span>,
      <span key="e" className="tabular-nums">
        {percent.format(g.error_rate)}
      </span>,
      <span key="p" className="tabular-nums">
        {ms(g.p95_ms)}
      </span>,
    ])
  const columns = (first: string) => [
    first,
    t("live.rps"),
    t("live.errorRate"),
    t("live.p95"),
  ]
  const data = live.series.map((p) => ({
    at: time.format(new Date(p.at * 1000)),
    requests: p.requests,
    errors: p.errors,
  }))
  return (
    <div className="flex flex-col gap-6">
      <StatStrip
        stats={[
          { label: t("live.rps"), value: number.format(live.rps) },
          {
            label: t("live.errorRate"),
            value: percent.format(live.error_rate),
          },
          {
            label: t("live.clientErrorRate"),
            value: percent.format(live.client_error_rate),
          },
          { label: t("live.p50"), value: ms(live.p50_ms) },
          { label: t("live.p95"), value: ms(live.p95_ms) },
        ]}
      />
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">
          {t("live.requests", { window: live.window })}
        </h2>
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <BarChart
            data={data}
            margin={{ left: 0, right: 8 }}
            barCategoryGap={2}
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
            <Bar
              dataKey="requests"
              fill="var(--color-requests)"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ChartContainer>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">{t("live.routes")}</h2>
        <DataTable
          columns={columns(t("live.route"))}
          empty={t("live.quiet")}
          rows={rows(live.routes)}
        />
      </section>
    </div>
  )
}
