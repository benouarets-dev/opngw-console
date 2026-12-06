"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import type { SqlQueryState } from "@/components/opngw/sql-editor"
import { ApiError, control, controlFetch, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  DatabaseTokenCreated,
  EditorError,
  EditorResult,
  FormState,
  PostgresInstance,
} from "@/lib/types"

import { readReplication } from "./replication"

// Server Actions for SQLite databases and their tokens (ADR-0065). A token is only in the response
// to its creation and is shown once.

async function run(
  tenant: string,
  call: () => Promise<unknown>
): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/databases`, "layout")
  return { ok: true }
}

export async function createDatabase(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const megabytes = Number(formData.get("max_megabytes") ?? "")
  return run(tenant, () =>
    control(`/tenants/${tenant}/databases`, {
      method: "POST",
      body: {
        name: String(formData.get("name") ?? "").trim(),
        max_bytes: megabytes > 0 ? megabytes * 1024 * 1024 : null,
        read_replication: readReplication(formData),
      },
    })
  )
}

export async function deleteDatabase(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/databases/${id}`, { method: "DELETE" })
  )
}

export async function createToken(
  tenant: string,
  database: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let created: DatabaseTokenCreated
  try {
    created = await control<DatabaseTokenCreated>(
      `/tenants/${tenant}/databases/${database}/tokens`,
      {
        method: "POST",
        body: { name: String(formData.get("name") ?? "").trim() },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/databases`, "layout")
  return { ok: true, secret: created.token_secret }
}

export async function deleteToken(
  tenant: string,
  database: string,
  token: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/databases/${database}/tokens/${token}`, {
      method: "DELETE",
    })
  )
}

export async function restoreDatabase(
  tenant: string,
  database: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  // `datetime-local` without a zone; the form asks for UTC.
  const at = `${String(formData.get("at") ?? "")}:00Z`
  return run(tenant, () =>
    control(`/tenants/${tenant}/databases/${database}/restore`, {
      method: "POST",
      body: { at },
    })
  )
}

// Managed PostgreSQL (ADR-0080/0081): standalone databases, exports and point-in-time restores.
// Imports stream the file through the route handler next to the instance page.

export async function createPostgres(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/postgres`, {
      method: "POST",
      body: {
        name: String(formData.get("name") ?? "").trim(),
        version: String(formData.get("version") ?? "18"),
      },
    })
  )
}

export async function startExport(
  tenant: string,
  instance: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/postgres/${encodeURIComponent(instance)}/exports`,
      { method: "POST" }
    )
  )
}

export async function restorePostgresInstance(
  tenant: string,
  application: string,
  environment: string,
  resource: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  // `datetime-local` without a zone; the form asks for UTC.
  const at = `${String(formData.get("at") ?? "")}:00Z`
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/applications/${application}/postgres/${encodeURIComponent(environment)}/${encodeURIComponent(resource)}/restore`,
      { method: "POST", body: { at } }
    )
  )
}

export async function restoreStandalone(
  tenant: string,
  instance: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const at = `${String(formData.get("at") ?? "")}:00Z`
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/postgres/${encodeURIComponent(instance)}/restore`,
      { method: "POST", body: { at } }
    )
  )
}

export async function deletePostgres(
  tenant: string,
  instance: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/postgres/${encodeURIComponent(instance)}`,
      {
        method: "DELETE",
        body: { confirm: String(formData.get("confirm") ?? "").trim() },
      }
    )
  } catch (error) {
    if (error instanceof ApiError && error.code === "in_use") {
      return { error: await inUse(tenant, instance, error) }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/databases`, "layout")
  redirect(`/t/${tenant}/databases?tab=postgres`)
}

/** Why a bound database cannot be deleted, with every environment that binds it (ADR-0083). */
async function inUse(
  tenant: string,
  instance: string,
  error: ApiError
): Promise<string> {
  const t = await getT()
  try {
    const { bindings } = await control<PostgresInstance>(
      `/tenants/${tenant}/postgres/${encodeURIComponent(instance)}`
    )
    if (bindings.length === 0) return error.message
    return t("postgres.inUse", {
      bindings: bindings
        .map((b) =>
          t("postgres.bindingAs", {
            application: b.application.name,
            environment: b.environment,
            resource: b.resource,
          })
        )
        .join(", "),
    })
  } catch {
    return error.message
  }
}

/**
 * Runs one statement in the database editor (ADR-0083): read-only unless `write` is on; for
 * PostgreSQL as the application role unless `role` is `owner`. SQL errors keep their SQLSTATE and
 * position, so the raw answer is read here instead of through `control`.
 */
export async function runQuery(
  tenant: string,
  kind: "sqlite" | "postgres",
  id: string,
  _state: SqlQueryState,
  formData: FormData
): Promise<SqlQueryState> {
  const sql = String(formData.get("sql") ?? "")
  const write = formData.get("write") === "on"
  const role = String(formData.get("role") ?? "app")
  const path =
    kind === "sqlite"
      ? `/tenants/${tenant}/databases/${id}/editor/query`
      : `/tenants/${tenant}/postgres/${encodeURIComponent(id)}/editor/query`
  try {
    const response = await controlFetch(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(
        kind === "postgres" ? { sql, write, role } : { sql, write }
      ),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      const error: EditorError = {
        code: typeof data?.error === "string" ? data.error : "error",
        message:
          typeof data?.message === "string"
            ? data.message
            : response.statusText,
      }
      if (typeof data?.sqlstate === "string") error.sqlstate = data.sqlstate
      if (typeof data?.position === "number") error.position = data.position
      return { sql, error }
    }
    if (write) revalidatePath(`/t/${tenant}/databases`, "layout")
    return { sql, result: data as EditorResult }
  } catch (error) {
    return { sql, error: { code: "error", message: errorMessage(error) } }
  }
}
