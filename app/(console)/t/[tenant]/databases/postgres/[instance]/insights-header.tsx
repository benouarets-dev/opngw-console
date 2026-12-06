import { notFound } from "next/navigation"

import { LinkTabs } from "@/components/app/link-tabs"
import { PageHeader } from "@/components/opngw/page-header"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { PostgresInstance } from "@/lib/types"

/**
 * Header of a PostgreSQL instance's schema, branches, advisors, statement statistics and slow
 * query log (opngw ADR-0126 and ADR-0120 addenda): its name, the section's hint and the tabs
 * between them.
 */
export async function InsightsHeader({
  tenant,
  instance,
  value,
}: {
  tenant: string
  instance: string
  value: "schema" | "branches" | "advisors" | "query-stats" | "query-logs"
}) {
  let loaded: PostgresInstance
  try {
    loaded = await control<PostgresInstance>(
      `/tenants/${tenant}/postgres/${encodeURIComponent(instance)}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const t = await getT()
  const base = `/t/${tenant}/databases/postgres/${encodeURIComponent(instance)}`
  const hint = {
    schema: t("schema.hint"),
    branches: t("dbBranches.hint"),
    advisors: t("advisors.hint"),
    "query-stats": t("queryStats.hint"),
    "query-logs": t("queryLogs.hint"),
  }[value]
  return (
    <>
      <PageHeader title={loaded.resource} description={hint} />
      <LinkTabs
        value={value}
        label={t("databases.sections")}
        tabs={[
          { value: "overview", label: t("databases.overview"), href: base },
          { value: "schema", label: t("schema.title"), href: `${base}/schema` },
          // Manual branches exist for an application's instance only (ADR-0120 addendum).
          ...(loaded.kind === "application"
            ? [
                {
                  value: "branches",
                  label: t("dbBranches.title"),
                  href: `${base}/branches`,
                },
              ]
            : []),
          {
            value: "advisors",
            label: t("advisors.title"),
            href: `${base}/advisors`,
          },
          {
            value: "query-stats",
            label: t("queryStats.title"),
            href: `${base}/query-stats`,
          },
          {
            value: "query-logs",
            label: t("queryLogs.title"),
            href: `${base}/query-logs`,
          },
        ]}
      />
    </>
  )
}
