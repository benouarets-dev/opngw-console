"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type { FormState, StorageKeyCreated } from "@/lib/types"

// Server Actions for buckets and access keys of the object storage (ADR-0061). A key's secret is
// only in the response to its creation and is shown once.

async function run(
  tenant: string,
  call: () => Promise<unknown>
): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/storage`, "layout")
  return { ok: true }
}

export async function createBucket(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/storage/buckets`, {
      method: "POST",
      body: { name: String(formData.get("name") ?? "").trim() },
    })
  )
}

export async function deleteBucket(
  tenant: string,
  name: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/storage/buckets/${encodeURIComponent(name)}`, {
      method: "DELETE",
    })
  )
}

export async function createKey(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let created: StorageKeyCreated
  try {
    created = await control<StorageKeyCreated>(
      `/tenants/${tenant}/storage/keys`,
      {
        method: "POST",
        body: {
          name: String(formData.get("name") ?? "").trim(),
          write: formData.get("write") === "on",
          buckets: formData.getAll("buckets").map(String),
        },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/storage`, "layout")
  return {
    ok: true,
    secret: `AWS_ACCESS_KEY_ID=${created.id}\nAWS_SECRET_ACCESS_KEY=${created.secret}`,
  }
}

export async function deleteKey(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/storage/keys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
  )
}

/** Removes an object (ADR-0105); from its own page, `back` leads to its folder afterwards. */
export async function deleteObject(
  tenant: string,
  bucket: string,
  key: string,
  back: string | undefined,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/object?${new URLSearchParams({ key })}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/storage`, "layout")
  if (back) redirect(back)
  return { ok: true }
}
