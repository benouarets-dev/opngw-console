import { notFound } from "next/navigation"

import { ApiError, control } from "@/lib/control"
import { canDeploy, getTenant } from "@/lib/session"
import type { PostgresInstance } from "@/lib/types"

import { runQuery } from "../../../actions"
import { EditorView } from "../../../editor-view"

/**
 * The database editor of a PostgreSQL instance (of an application or standalone): schemas,
 * tables, their rows and a SQL console as the application or the owner role.
 */
export default async function PostgresEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{
    schema?: string
    table?: string
    view?: string
    page?: string
  }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  const path = `/tenants/${tenant}/postgres/${encodeURIComponent(id)}`
  const { entry } = await getTenant(tenant)
  let instance: PostgresInstance
  try {
    instance = await control<PostgresInstance>(path)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const detail = `/t/${tenant}/databases/postgres/${encodeURIComponent(id)}`
  return (
    <EditorView
      kind="postgres"
      api={`${path}/editor`}
      name={instance.resource}
      detailHref={detail}
      editorHref={`${detail}/editor`}
      query={query}
      deploy={canDeploy(entry)}
      action={runQuery.bind(null, tenant, "postgres", id)}
    />
  )
}
