"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

// Server Actions for the tenant's GitHub connection (ADR-0059). The control plane binds an
// installation only after GitHub confirms that the signed-in person can access it.

export async function bindInstallation(
  tenant: string,
  installation: string,
  code: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/github/installations`, {
      method: "POST",
      body: { installation_id: Number(installation), code },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}`, "layout")
  redirect(`/t/${tenant}/github`)
}

export async function unbindInstallation(
  tenant: string,
  installation: number,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/github/installations/${installation}`, {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}`, "layout")
  return { ok: true }
}
