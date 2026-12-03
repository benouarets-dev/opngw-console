"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState } from "@/lib/types"

// Server Actions for GitHub connections (ADR-0059, ADR-0084). The control plane connects an
// installation only after GitHub confirms that the signed-in person can access it; an
// organization's connections are changed by its owners and admins.

const ORGANIZATION = /^organization:([0-9a-f-]{36})$/

/** The control plane path of an owner's installations: `user` or `organization:<id>`. */
function installations(target: string): string | null {
  if (target === "user") return "/me/github/installations"
  const org = ORGANIZATION.exec(target)?.[1]
  return org ? `/organizations/${org}/github/installations` : null
}

export async function bindInstallation(
  installation: string,
  code: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const path = installations(String(formData.get("target") ?? ""))
  if (!path || !/^\d{1,20}$/.test(installation)) {
    return { error: (await getT())("github.invalidTarget") }
  }
  try {
    await control(path, {
      method: "POST",
      body: { installation_id: Number(installation), code },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath("/", "layout")
  redirect("/settings/github")
}

/** Disconnects an installation; `force` once the person confirmed that sources lose it. */
export async function unbindInstallation(
  target: string,
  installation: number,
  force: boolean,
  _state: FormState
): Promise<FormState> {
  const path = installations(target)
  if (!path) return { error: (await getT())("github.invalidTarget") }
  try {
    await control(`${path}/${installation}${force ? "?force=true" : ""}`, {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath("/", "layout")
  return { ok: true }
}
