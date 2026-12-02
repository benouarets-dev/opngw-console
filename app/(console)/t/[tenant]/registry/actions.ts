"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

// Server Actions of the organization registry (ADR-0077).

/** Deletes a manifest (and its tags) of a repository; owners and admins of the organization. */
export async function deleteManifest(
  tenant: string,
  organization: string,
  repository: string,
  digest: string
): Promise<FormState> {
  try {
    await control(
      `/organizations/${organization}/registry/manifests?${new URLSearchParams({ repository, digest })}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/registry`)
  return { ok: true }
}
