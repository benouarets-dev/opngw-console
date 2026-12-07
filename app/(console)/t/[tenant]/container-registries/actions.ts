"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

// Server Actions of a tenant's external container registries (opngw ADR-0167). The password is
// write-only: it is sent once and never read back.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

/** Adds a registry, or replaces host, login and password of one (`id`). */
export async function saveRegistry(
  tenant: string,
  id: string | null,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const body = {
    host: text(formData, "host").toLowerCase(),
    username: text(formData, "username"),
    // The password keeps its characters; only the form field is trimmed by the browser.
    password: String(formData.get("password") ?? ""),
  }
  try {
    if (id) {
      await control(`/tenants/${tenant}/container-registries/${id}`, {
        method: "PUT",
        body,
      })
    } else {
      await control(`/tenants/${tenant}/container-registries`, {
        method: "POST",
        body: { name: text(formData, "name"), ...body },
      })
    }
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/container-registries`)
  return { ok: true }
}

/** Deletes a registry; deployments that name it can no longer build or pull. */
export async function deleteRegistry(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/container-registries/${id}`, {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/container-registries`)
  return { ok: true }
}
