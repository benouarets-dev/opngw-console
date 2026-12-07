import { ChartColumnIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ListToolbar } from "@/components/app/list-toolbar"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type { AnalyticsEngineDatasets, Application } from "@/lib/types"

import { datasetHref, sqlHref, writerLabel } from "./links"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("analytics.datasetsTitle") }
}

/**
 * Analytics Engine datasets of the tenant (opngw ADR-0140): searched by name, filtered by an
 * application that writes to them, paged by the API.
 */
export default async function AnalyticsDatasetsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; application?: string; page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const q = query.q?.trim() || undefined
  const application = query.application || undefined
  const state = { q, application }
  const search = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  if (q) search.set("q", q)
  if (application) search.set("application", application)
  const [t, locale, list, apps] = await Promise.all([
    getT(),
    getLocale(),
    load<AnalyticsEngineDatasets>(
      `/tenants/${tenant}/analytics_engine/datasets?${search}`
    ),
    load<{ applications: Application[] }>(
      `/tenants/${tenant}/applications?limit=200`
    ),
  ])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader
        title={t("analytics.datasetsTitle")}
        description={t("analytics.datasetsHint")}
        meta={t("analytics.retention", { days: String(list.retention_days) })}
      />
      <ResourceList
        id="analytics-datasets"
        toolbar={
          <ListToolbar
            state={state}
            placeholder={t("analytics.searchDatasets")}
            filters={
              apps.applications.length
                ? [
                    {
                      param: "application",
                      label: t("analytics.writtenBy"),
                      options: apps.applications.map((a) => ({
                        value: a.id,
                        label: a.name,
                      })),
                    },
                  ]
                : []
            }
            sorts={[{ label: t("common.name") }]}
          />
        }
        filtered={!!q || !!application}
        columns={[
          { id: "name", header: t("common.name") },
          { id: "writers", header: t("analytics.writers") },
          { id: "created", header: t("common.created") },
          { id: "query", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("analytics.emptyDatasets")}
        emptyIcon={ChartColumnIcon}
        rows={list.datasets.map((d) => ({
          id: d.name,
          cells: {
            name: (
              <NameCell
                icon={ChartColumnIcon}
                href={datasetHref(tenant, d.name)}
              >
                {d.name}
              </NameCell>
            ),
            writers: d.writers.length ? (
              <span className="flex flex-col gap-0.5 text-sm">
                {d.writers.map((w) => (
                  <Link
                    key={`${w.application_id}/${w.environment}/${w.resource}`}
                    href={`/t/${tenant}/applications/${w.application_id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {writerLabel(w)}
                  </Link>
                ))}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">
                {t("analytics.noWriters")}
              </span>
            ),
            created: date.format(new Date(d.created_at)),
            query: (
              <Link
                href={sqlHref(tenant, d.name)}
                className="text-sm whitespace-nowrap underline-offset-4 hover:underline"
              >
                {t("analytics.query")}
              </Link>
            ),
          },
        }))}
        footer={<Pager page={page} total={list.total} params={state} />}
      />
    </>
  )
}
