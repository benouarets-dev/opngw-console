import { notFound } from "next/navigation"

import { PageHeader } from "@/components/opngw/page-header"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canDeploy, getTenant } from "@/lib/session"
import type { HostedDatabase } from "@/lib/types"

import { SchemaView } from "../../schema-view"
import { DatabaseTabs } from "../tabs"

/** Tables, indexes and relations of a SQLite database (opngw ADR-0126 addendum). */
export default async function DatabaseSchemaPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; database: string }>
  searchParams: Promise<{ table?: string; page?: string }>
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
  const t = await getT()
  return (
    <>
      <PageHeader title={database.name} description={t("schema.hint")} />
      <DatabaseTabs
        tenant={tenant}
        database={id}
        standalone={database.application === null}
        value="schema"
      />
      <SchemaView
        target={{ tenant, engine: "sqlite", id }}
        deploy={canDeploy(entry)}
        href={`/t/${tenant}/databases/${id}/schema`}
        query={{ table: query.table, page: query.page }}
      />
    </>
  )
}
