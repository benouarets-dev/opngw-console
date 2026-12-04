"use server"

import { revalidatePath } from "next/cache"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState } from "@/lib/types"

// Server Actions of the Durable Objects page: backups and restores (ADR-0092). The control plane
// checks config:deploy and audits both.

/** `…/environments/{env}/objects` of the management API. */
const objectsApi = (tenant: string, id: string, environment: string) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/objects`

const page = (tenant: string, id: string) =>
  `/t/${tenant}/applications/${id}/objects`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Asks the runner to back the environment's Durable Objects up now (taken within 15 s). */
export async function requestObjectBackup(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`${objectsApi(tenant, id, environment)}/backups`, {
      method: "POST",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(page(tenant, id))
  return { ok: true }
}

/**
 * Restores a backup (`backup`: an id, `latest` or `none`) in place or onto the runner `runner`
 * (only once the runner that holds the objects is not an approved runner any more). The control
 * plane records the restore and starts a deployment of the environment, which applies it.
 */
export async function restoreObjects(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const backup = String(formData.get("backup") ?? "").trim() || "latest"
  const runner = String(formData.get("runner") ?? "").trim()
  if (runner && !UUID.test(runner)) {
    return { error: t("appObjects.restoreRunnerInvalid") }
  }
  try {
    await control(`${objectsApi(tenant, id, environment)}/restore`, {
      method: "POST",
      body: { backup, ...(runner ? { runner } : {}) },
    })
  } catch (error) {
    if (error instanceof ApiError) {
      const known: Record<string, string> = {
        object_storage_available: t("appObjects.restoreAvailableError"),
        object_storage_unavailable: t("appObjects.restoreUnavailableError"),
        no_backup: t("appObjects.restoreNoBackupError"),
        backup_not_found: t("appObjects.restoreBackupNotFound"),
      }
      const message = known[error.code]
      if (message) return { error: message }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(page(tenant, id))
  return { ok: true }
}
