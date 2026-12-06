import { TimerIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { DataTable } from "@/components/app/data-table"
import { Pager } from "@/components/app/pager"
import { TextField } from "@/components/page/fields"
import { Button } from "@/components/ui/button"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type { QuerySample } from "@/lib/types"

import { InsightsHeader } from "../insights-header"

/**
 * The slow query log of a PostgreSQL instance (opngw ADR-0126 addendum): statements whose mean
 * time in a five-minute window reached 100 ms, kept seven days, newest first; filtered by
 * `?min_mean_ms=` and paged by `?page=`.
 */
export default async function PostgresQueryLogsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{ min_mean_ms?: string; page?: string }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  const page = pageOf(query.page)
  const min = Number(query.min_mean_ms)
  const threshold = Number.isFinite(min) && min >= 100 ? String(min) : undefined
  const api = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  if (threshold) api.set("min_mean_ms", threshold)
  const [t, locale, log] = await Promise.all([
    getT(),
    getLocale(),
    load<{ entries: QuerySample[]; total: number }>(
      `/tenants/${tenant}/postgres/${encodeURIComponent(id)}/query-logs?${api}`
    ).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound()
      throw error
    }),
  ])
  const integer = new Intl.NumberFormat(locale)
  const ms = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <InsightsHeader tenant={tenant} instance={id} value="query-logs" />
      <form method="get" className="flex items-end gap-2">
        <div className="w-48">
          <TextField
            name="min_mean_ms"
            type="number"
            min={100}
            step="any"
            label={t("queryLogs.minMean")}
            defaultValue={threshold ?? ""}
            placeholder="100"
          />
        </div>
        <Button type="submit" variant="outline">
          {t("queryLogs.filter")}
        </Button>
      </form>
      <DataTable
        id="query-logs"
        columns={[
          { id: "window", header: t("queryLogs.window") },
          { id: "query", header: t("queryStats.query") },
          { id: "calls", header: t("queryStats.calls"), align: "right" },
          { id: "mean", header: t("queryStats.mean"), align: "right" },
          { id: "total", header: t("queryStats.total"), align: "right" },
          { id: "rows", header: t("queryStats.rows"), align: "right" },
        ]}
        empty={t("queryLogs.none")}
        emptyIcon={TimerIcon}
        rows={log.entries.map((e) => ({
          id: `${e.query_id}:${e.window_end}`,
          cells: {
            window: (
              <span className="whitespace-nowrap">
                {date.format(new Date(e.window_end))}
              </span>
            ),
            query: (
              <code className="line-clamp-3 block max-w-xl font-mono text-xs whitespace-pre-wrap">
                {e.query}
              </code>
            ),
            calls: integer.format(e.calls),
            mean: `${ms.format(e.mean_ms)} ms`,
            total: `${ms.format(e.total_ms)} ms`,
            rows: integer.format(e.rows),
          },
        }))}
        footer={
          <Pager
            page={page}
            total={log.total}
            params={{ min_mean_ms: threshold }}
          />
        }
      />
    </>
  )
}
