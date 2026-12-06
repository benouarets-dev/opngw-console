import { AlertCircleIcon, ActivityIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { DataTable } from "@/components/app/data-table"
import { Pager } from "@/components/app/pager"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type { PgStatement } from "@/lib/types"

import { InsightsHeader } from "../insights-header"

const ORDERS = ["total", "mean", "calls", "max"] as const

/**
 * What a PostgreSQL instance spends its time on, from `pg_stat_statements` (opngw ADR-0126
 * addendum): ordered by `?order=` and paged by `?page=`.
 */
export default async function PostgresQueryStatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{ order?: string; page?: string }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  const order = ORDERS.find((o) => o === query.order) ?? "total"
  const page = pageOf(query.page)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const header = (
    <InsightsHeader tenant={tenant} instance={id} value="query-stats" />
  )
  let stats: { statements: PgStatement[]; total: number }
  try {
    stats = await load(
      `/tenants/${tenant}/postgres/${encodeURIComponent(id)}/query-stats?${new URLSearchParams(
        {
          order,
          offset: String((page - 1) * PAGE_SIZE),
          limit: String(PAGE_SIZE),
        }
      )}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    // 409: the instance is not running or does not collect statistics yet.
    if (error instanceof ApiError && error.status === 409) {
      return (
        <>
          {header}
          <Alert>
            <AlertCircleIcon />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </>
      )
    }
    throw error
  }
  const integer = new Intl.NumberFormat(locale)
  const ms = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const sortable = (id: (typeof ORDERS)[number]) => ({
    sortable: true,
    sortHref: `?order=${id}`,
    sorted: order === id ? ("desc" as const) : undefined,
  })
  return (
    <>
      {header}
      <DataTable
        id="query-stats"
        columns={[
          { id: "query", header: t("queryStats.query") },
          {
            id: "calls",
            header: t("queryStats.calls"),
            align: "right",
            ...sortable("calls"),
          },
          {
            id: "total",
            header: t("queryStats.total"),
            align: "right",
            ...sortable("total"),
          },
          {
            id: "mean",
            header: t("queryStats.mean"),
            align: "right",
            ...sortable("mean"),
          },
          {
            id: "max",
            header: t("queryStats.max"),
            align: "right",
            ...sortable("max"),
          },
          { id: "rows", header: t("queryStats.rows"), align: "right" },
        ]}
        empty={t("queryStats.none")}
        emptyIcon={ActivityIcon}
        rows={stats.statements.map((s) => ({
          id: s.query_id,
          cells: {
            query: (
              <code className="line-clamp-3 block max-w-xl font-mono text-xs whitespace-pre-wrap">
                {s.query}
              </code>
            ),
            calls: integer.format(s.calls),
            total: `${ms.format(s.total_ms)} ms`,
            mean: `${ms.format(s.mean_ms)} ms`,
            max: `${ms.format(s.max_ms)} ms`,
            rows: integer.format(s.rows),
          },
        }))}
        footer={<Pager page={page} total={stats.total} params={{ order }} />}
      />
    </>
  )
}
