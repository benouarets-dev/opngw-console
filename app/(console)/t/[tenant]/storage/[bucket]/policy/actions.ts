"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { BucketPolicy, FormState } from "@/lib/types"

// Server Actions for a bucket's policy and signed URLs (opngw ADR-0127 addendum). A signed URL is
// only in the response to its creation and is shown once; the control plane keeps no copy.

const api = (tenant: string, bucket: string) =>
  `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}`

/** One entry per line or comma, without blanks. */
function list(formData: FormData, name: string): string[] {
  return String(formData.get(name) ?? "")
    .split(/[\n,]/)
    .map((v) => v.trim())
    .filter(Boolean)
}

function number(formData: FormData, name: string, fallback: number): number {
  const value = Number(formData.get(name) ?? "")
  return Number.isFinite(value) && String(formData.get(name) ?? "") !== ""
    ? value
    : fallback
}

export async function setBucketPolicy(
  tenant: string,
  bucket: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const origins = list(formData, "cors_origins")
  const policy: BucketPolicy = {
    public_prefixes: list(formData, "public_prefixes"),
    signed_urls: {
      enabled: formData.get("signed_enabled") === "on",
      methods: formData.getAll("signed_methods").map(String),
      prefixes: list(formData, "signed_prefixes"),
      max_expires_seconds: Math.round(
        number(formData, "signed_max_hours", 168) * 3600
      ),
    },
    cors:
      origins.length > 0
        ? {
            allowed_origins: origins,
            allowed_methods: formData.getAll("cors_methods").map(String),
            allowed_headers: list(formData, "cors_headers"),
            expose_headers: list(formData, "cors_expose"),
            max_age_seconds: number(formData, "cors_max_age", 3600),
          }
        : undefined,
  }
  try {
    await control(`${api(tenant, bucket)}/policy`, {
      method: "PUT",
      body: policy,
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/storage/${encodeURIComponent(bucket)}/policy`)
  return { ok: true }
}

export async function createSignedUrl(
  tenant: string,
  bucket: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    const created = await control<{ url: string }>(
      `${api(tenant, bucket)}/signed-urls`,
      {
        method: "POST",
        body: {
          method: String(formData.get("method") ?? "GET"),
          key: String(formData.get("key") ?? "").trim(),
          expires_seconds: Number(formData.get("expires_seconds") ?? 3600),
        },
      }
    )
    return { ok: true, secret: created.url }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function revokeSignedUrls(
  tenant: string,
  bucket: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`${api(tenant, bucket)}/signed-urls/revoke`, {
      method: "POST",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/storage/${encodeURIComponent(bucket)}/policy`)
  return { ok: true }
}
