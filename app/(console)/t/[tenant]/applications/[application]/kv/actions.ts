"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState } from "@/lib/types"

import { kvPage, valueApi } from "./paths"

// Server Actions of the KV browser (ADR-0090). The control plane checks config:deploy and audits.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "")

/**
 * Stores a value (text or base64) with optional metadata and an expiration, either relative
 * (`ttl` seconds) or absolute (`expires_at`, a date and time in UTC), then opens it. The list
 * keeps its key prefix filter when the key matches it.
 */
export async function putValue(
  tenant: string,
  id: string,
  environment: string,
  namespace: string,
  prefix: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const key = text(formData, "key")
  if (key === "") return { error: t("appKv.keyRequired") }
  const encoding = text(formData, "encoding") === "base64" ? "base64" : "text"
  const value = text(formData, "value")
  const rawMetadata = text(formData, "metadata").trim()
  let metadata: unknown = undefined
  if (rawMetadata !== "") {
    try {
      metadata = JSON.parse(rawMetadata) as unknown
    } catch {
      return { error: t("appKv.metadataInvalid") }
    }
  }
  const rawTtl = text(formData, "ttl").trim()
  const ttl = rawTtl === "" ? undefined : Number(rawTtl)
  if (ttl !== undefined && (!Number.isInteger(ttl) || ttl < 60)) {
    return { error: t("appKv.ttlInvalid") }
  }
  // `datetime-local` without a zone: the field is labelled UTC.
  const rawAt = text(formData, "expires_at").trim()
  const expiration =
    rawAt === "" ? undefined : Math.floor(Date.parse(`${rawAt}Z`) / 1000)
  if (expiration !== undefined) {
    if (ttl !== undefined) return { error: t("appKv.expirationBoth") }
    if (
      !Number.isFinite(expiration) ||
      expiration < Math.floor(Date.now() / 1000) + 60
    ) {
      return { error: t("appKv.expirationInvalid") }
    }
  }
  try {
    await control(valueApi(tenant, id, environment, namespace, key), {
      method: "PUT",
      body: {
        [encoding]: encoding === "base64" ? value.replace(/\s+/g, "") : value,
        ...(metadata !== undefined ? { metadata } : {}),
        ...(ttl !== undefined ? { expiration_ttl: ttl } : {}),
        ...(expiration !== undefined ? { expiration } : {}),
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}/kv`)
  redirect(
    kvPage(tenant, id, {
      env: environment,
      ns: namespace,
      prefix: prefix && key.startsWith(prefix) ? prefix : undefined,
      key,
    })
  )
}

/** Deletes a key (also a missing one); `then` is the page to show afterwards (closing the key). */
export async function deleteValue(
  tenant: string,
  id: string,
  environment: string,
  namespace: string,
  key: string,
  then: string | null,
  _state: FormState
): Promise<FormState> {
  try {
    await control(valueApi(tenant, id, environment, namespace, key), {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}/kv`)
  if (then) redirect(then)
  return { ok: true }
}
