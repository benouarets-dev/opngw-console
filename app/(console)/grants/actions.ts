"use server"

import { redirect } from "next/navigation"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState } from "@/lib/types"

/**
 * Allows or denies a pending request for management access of an application (opngw ADR-0138).
 * Afterwards the page shows the outcome, for an approval with the deployment that waited on it.
 */
export async function decide(
  tenant: string,
  grant: string,
  scopes: string,
  decision: "approve" | "deny"
): Promise<FormState> {
  try {
    await control(
      `/tenants/${encodeURIComponent(tenant)}/grants/${encodeURIComponent(grant)}/${decision}`,
      { method: "POST" }
    )
  } catch (error) {
    if (error instanceof ApiError) {
      const t = await getT()
      if (error.status === 403 && error.code === "forbidden")
        return { error: t("grants.forbidden", { scopes }) }
      if (error.status === 404) return { error: t("grants.unknown") }
      if (error.status === 409 && error.code === "nothing_pending")
        return { error: t("grants.nothingPending") }
    }
    return { error: errorMessage(error) }
  }
  redirect(
    `/grants?${new URLSearchParams({
      tenant,
      grant,
      done: decision === "approve" ? "approved" : "denied",
    })}`
  )
}
