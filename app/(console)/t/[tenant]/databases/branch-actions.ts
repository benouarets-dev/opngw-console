"use server"

import { revalidatePath } from "next/cache"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState } from "@/lib/types"

// Manual database branches (opngw ADR-0120 addendum 2026-12-06): a branch of an application's
// SQLite database or PostgreSQL instance without a preview, counted with the previews' branches.

/** The base database of the branches: a SQLite database id or a PostgreSQL instance. */
export interface BranchBase {
  tenant: string
  engine: "sqlite" | "postgres"
  id: string
}

function paths(base: BranchBase) {
  const id = encodeURIComponent(base.id)
  return base.engine === "sqlite"
    ? {
        api: `/tenants/${base.tenant}/databases/${id}/branches`,
        page: `/t/${base.tenant}/databases/${id}/branches`,
      }
    : {
        api: `/tenants/${base.tenant}/postgres/${id}/branches`,
        page: `/t/${base.tenant}/databases/postgres/${id}/branches`,
      }
}

/** The API's branch errors in plain words; others keep the API's message. */
async function branchError(error: unknown): Promise<string> {
  if (!(error instanceof ApiError)) return errorMessage(error)
  const t = await getT()
  switch (error.code) {
    case "branch_quota":
      return t("dbBranches.quota")
    case "not_supported":
      return t("dbBranches.notSupported")
    case "in_use":
      return t("dbBranches.inUse")
    case "conflict":
      return t("dbBranches.taken")
  }
  if (error.status === 403) return t("dbBranches.forbidden")
  return error.message
}

export async function createBranch(
  base: BranchBase,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const { api, page } = paths(base)
  try {
    await control(api, {
      method: "POST",
      body: {
        name: String(formData.get("name") ?? "").trim(),
        mode: String(formData.get("mode") ?? "schema"),
      },
    })
  } catch (error) {
    return { error: await branchError(error) }
  }
  revalidatePath(page)
  return { ok: true }
}

export async function deleteBranch(
  base: BranchBase,
  name: string
): Promise<FormState> {
  const { api, page } = paths(base)
  try {
    await control(`${api}/${encodeURIComponent(name)}`, { method: "DELETE" })
  } catch (error) {
    return { error: await branchError(error) }
  }
  revalidatePath(page)
  return { ok: true }
}
