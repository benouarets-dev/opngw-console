import { ChartColumnIcon, LayersIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { buttonVariants } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { paginate } from "@/lib/paging"
import type { AnalyticsEngineDatasets } from "@/lib/types"

import { exampleSql, sqlHref } from "../../links"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>
}): Promise<Metadata> {
  const { name } = await params
  return { title: decodeURIComponent(name) }
}

/** One Analytics Engine dataset (opngw ADR-0140): its writers and a query to start from. */
export default async function AnalyticsDatasetPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; name: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant, name: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const name = decodeURIComponent(raw)
  // The API has no single read: the name search narrows the list, the exact name picks the dataset.
  const search = new URLSearchParams({ q: name, limit: "200" })
  const [t, locale, list] = await Promise.all([
    getT(),
    getLocale(),
    load<AnalyticsEngineDatasets>(
      `/tenants/${tenant}/analytics_engine/datasets?${search}`
    ),
  ])
  const dataset = list.datasets.find((d) => d.name === name)
  if (!dataset) notFound()
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const writers = paginate(dataset.writers, query.page)
  const sql = exampleSql(dataset.name)
  return (
    <>
      <PageHeader
        title={dataset.name}
        description={t("analytics.datasetHint")}
        breadcrumbs={
          <Link
            href={`/t/${tenant}/analytics-engine`}
            className="underline-offset-4 hover:underline"
          >
            {t("analytics.datasetsTitle")}
          </Link>
        }
      />
      <DetailList
        items={[
          { key: "name", label: t("common.name"), value: dataset.name },
          {
            key: "created",
            label: t("common.created"),
            value: date.format(new Date(dataset.created_at)),
          },
          {
            key: "retention",
            label: t("analytics.retentionLabel"),
            value: t("analytics.retention", {
              days: String(list.retention_days),
            }),
          },
        ]}
      />
      <ResourceList
        id="analytics-writers"
        columns={[
          { id: "application", header: t("analytics.application") },
          { id: "environment", header: t("analytics.environment") },
          { id: "resource", header: t("analytics.resource") },
        ]}
        empty={t("analytics.noWritersHint")}
        emptyIcon={LayersIcon}
        rows={writers.rows.map((w) => ({
          id: `${w.application_id}/${w.environment}/${w.resource}`,
          cells: {
            application: (
              <NameCell
                icon={LayersIcon}
                href={`/t/${tenant}/applications/${w.application_id}`}
              >
                {w.application}
              </NameCell>
            ),
            environment: w.environment,
            resource: <code className="font-mono text-xs">{w.resource}</code>,
          },
        }))}
        footer={<Pager page={writers.page} total={writers.total} />}
      />
      <SectionCard
        title={t("analytics.exampleTitle")}
        description={t("analytics.exampleHint")}
        icon={<ChartColumnIcon />}
        actions={
          <Link
            href={sqlHref(tenant, dataset.name, sql)}
            className={buttonVariants({ size: "sm" })}
          >
            {t("analytics.openInSql")}
          </Link>
        }
      >
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
          {sql}
        </pre>
      </SectionCard>
    </>
  )
}
