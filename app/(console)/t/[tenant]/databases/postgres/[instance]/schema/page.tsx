import { canDeploy, getTenant } from "@/lib/session"

import { SchemaView } from "../../../schema-view"
import { InsightsHeader } from "../insights-header"

/**
 * Tables, indexes, relations, row level security and policies of a PostgreSQL instance (opngw
 * ADR-0126 addendum).
 */
export default async function PostgresSchemaPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{ schema?: string; table?: string; page?: string }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  const { entry } = await getTenant(tenant)
  return (
    <>
      <InsightsHeader tenant={tenant} instance={id} value="schema" />
      <SchemaView
        target={{ tenant, engine: "postgres", id }}
        deploy={canDeploy(entry)}
        href={`/t/${tenant}/databases/postgres/${encodeURIComponent(id)}/schema`}
        query={query}
      />
    </>
  )
}
