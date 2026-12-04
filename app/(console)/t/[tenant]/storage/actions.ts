"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import type {
  BucketLifecycle,
  FormState,
  LifecycleRule,
  StorageKeyCreated,
} from "@/lib/types"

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

/** Enables or suspends a bucket's versioning (ADR-0107). */
export async function setVersioning(
  tenant: string,
  bucket: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/versioning`,
      { method: "PUT", body: { status: String(formData.get("status") ?? "") } }
    )
  )
}

function days(formData: FormData, name: string): number | null {
  const value = Number(formData.get(name) ?? "")
  return Number.isInteger(value) && value > 0 ? value : null
}

async function rules(tenant: string, bucket: string) {
  const { rules } = await control<BucketLifecycle>(
    `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/lifecycle`
  )
  return rules
}

async function saveRules(
  tenant: string,
  bucket: string,
  next: LifecycleRule[]
) {
  return control(
    `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/lifecycle`,
    { method: "PUT", body: { rules: next } }
  )
}

/** Adds a lifecycle rule to a bucket (ADR-0107). */
export async function addLifecycleRule(
  tenant: string,
  bucket: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, async () => {
    const prefix = String(formData.get("prefix") ?? "").trim()
    const rule: LifecycleRule = {
      id: prefix || "all",
      enabled: true,
      prefix,
      expiration_days: days(formData, "expiration_days"),
      noncurrent_days: days(formData, "noncurrent_days"),
      abort_upload_days: days(formData, "abort_upload_days"),
    }
    return saveRules(tenant, bucket, [...(await rules(tenant, bucket)), rule])
  })
}

/** Removes the lifecycle rule at `index` (ADR-0107). */
export async function removeLifecycleRule(
  tenant: string,
  bucket: string,
  index: number,
  _state: FormState
): Promise<FormState> {
  return run(tenant, async () => {
    const current = await rules(tenant, bucket)
    return saveRules(
      tenant,
      bucket,
      current.filter((_, i) => i !== index)
    )
  })
}
