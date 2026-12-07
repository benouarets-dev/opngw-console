import { notFound } from "next/navigation"

import { PageHeader } from "@/components/opngw/page-header"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { HostedDatabase } from "@/lib/types"

import { AdvisorFindings } from "../../advisor-findings"
import { DatabaseTabs } from "../tabs"

/** Security and performance advisors of a SQLite database (opngw ADR-0126 addendum). */
export default async function DatabaseAdvisorsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; database: string }>
  searchParams: Promise<{ category?: string; page?: string }>
}) {
  const [{ tenant, database: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const path = `/tenants/${tenant}/databases/${id}`
  let database: HostedDatabase
  try {
    database = await control<HostedDatabase>(path)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const t = await getT()
  return (
    <>
      <PageHeader title={database.name} description={t("advisors.hint")} />
      <DatabaseTabs
        tenant={tenant}
        database={id}
        standalone={database.application === null}
        value="advisors"
      />
      <AdvisorFindings
        api={`${path}/advisors`}
        category={query.category}
        page={query.page}
      />
    </>
  )
}
