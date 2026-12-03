"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type {
  DatabaseTokenCreated,
  FormState,
  PostgresConnection,
} from "@/lib/types"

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

export async function setPostgresAllow(
  tenant: string,
  instance: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const allow = String(formData.get("allow") ?? "")
    .split(/[\s,]+/)
    .filter(Boolean)
  return run(tenant, () =>
    control(`/tenants/${tenant}/postgres/${encodeURIComponent(instance)}`, {
      method: "PATCH",
      body: { allow },
    })
  )
}

/** Reveals one connection URL as a one-time secret (audited by the API). */
export async function revealPostgresUrl(
  tenant: string,
  instance: string,
  role: "app" | "owner",
  _state: FormState
): Promise<FormState> {
  try {
    const connection = await control<PostgresConnection>(
      `/tenants/${tenant}/postgres/${encodeURIComponent(instance)}/connection`,
      { method: "POST" }
    )
    const url = role === "owner" ? connection.owner_url : connection.url
    if (!url) return { error: "no postgres_domain is configured" }
    return { ok: true, secret: url }
  } catch (error) {
    return { error: errorMessage(error) }
  }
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
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/databases`, "layout")
  redirect(`/t/${tenant}/databases?tab=postgres`)
}
