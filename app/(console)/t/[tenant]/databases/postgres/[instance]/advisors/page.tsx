import { AdvisorFindings } from "../../../advisor-findings"
import { InsightsHeader } from "../insights-header"

/** Security and performance advisors of a PostgreSQL instance (opngw ADR-0126 addendum). */
export default async function PostgresAdvisorsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{ category?: string; page?: string }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  return (
    <>
      <InsightsHeader tenant={tenant} instance={id} value="advisors" />
      <AdvisorFindings
        api={`/tenants/${tenant}/postgres/${encodeURIComponent(id)}/advisors`}
        category={query.category}
        page={query.page}
      />
    </>
  )
}
