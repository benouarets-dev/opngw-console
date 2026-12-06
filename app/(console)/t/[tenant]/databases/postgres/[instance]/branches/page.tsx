import { canWrite, getTenant } from "@/lib/session"

import { BranchesView } from "../../../branches-view"
import { InsightsHeader } from "../insights-header"

/** Manual branches of an application's PostgreSQL instance (opngw ADR-0120 addendum). */
export default async function PostgresBranchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  const { entry } = await getTenant(tenant)
  return (
    <>
      <InsightsHeader tenant={tenant} instance={id} value="branches" />
      <BranchesView
        base={{ tenant, engine: "postgres", id }}
        writable={canWrite(entry)}
        page={query.page}
      />
    </>
  )
}
