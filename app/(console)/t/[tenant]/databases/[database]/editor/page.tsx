import { notFound } from "next/navigation"

import { ApiError, control } from "@/lib/control"
import { canDeploy, getTenant } from "@/lib/session"
import type { HostedDatabase } from "@/lib/types"

import { runQuery } from "../../actions"
import { EditorView } from "../../editor-view"

/** The database editor of a SQLite database: its tables, their rows and a SQL console. */
export default async function SqliteEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; database: string }>
  searchParams: Promise<{
    schema?: string
    table?: string
    view?: string
    page?: string
  }>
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
  const detail = `/t/${tenant}/databases/${id}`
  return (
    <EditorView
      kind="sqlite"
      api={`/tenants/${tenant}/databases/${id}/editor`}
      name={database.name}
      detailHref={detail}
      editorHref={`${detail}/editor`}
      query={query}
      deploy={canDeploy(entry)}
      action={runQuery.bind(null, tenant, "sqlite", id)}
    />
  )
}
