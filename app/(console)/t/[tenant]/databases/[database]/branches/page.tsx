import { notFound } from "next/navigation"

import { PageHeader } from "@/components/opngw/page-header"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { HostedDatabase } from "@/lib/types"

import { BranchesView } from "../../branches-view"
import { DatabaseTabs } from "../tabs"

/** Manual branches of an application's SQLite database (opngw ADR-0120 addendum). */
export default async function DatabaseBranchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; database: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant, database: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  let database: HostedDatabase
  try {
    database = await control<HostedDatabase>(
      `/tenants/${tenant}/databases/${id}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  // Branches belong to an application's environments; a standalone database has none.
  if (database.application === null) notFound()
  const t = await getT()
  return (
    <>
      <PageHeader title={database.name} description={t("dbBranches.hint")} />
      <DatabaseTabs tenant={tenant} database={id} value="branches" />
      <BranchesView
        base={{ tenant, engine: "sqlite", id }}
        writable={canWrite(entry)}
        page={query.page}
      />
    </>
  )
}
