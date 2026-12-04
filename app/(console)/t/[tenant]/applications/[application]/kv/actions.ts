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

/** Stores a value (text or base64) with optional metadata and expiration, then opens it. */
export async function putValue(
  tenant: string,
  id: string,
  environment: string,
  namespace: string,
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
  try {
    await control(valueApi(tenant, id, environment, namespace, key), {
      method: "PUT",
      body: {
        [encoding]: encoding === "base64" ? value.replace(/\s+/g, "") : value,
        ...(metadata !== undefined ? { metadata } : {}),
        ...(ttl !== undefined ? { expiration_ttl: ttl } : {}),
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}/kv`)
  redirect(kvPage(tenant, id, { env: environment, ns: namespace, key }))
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
