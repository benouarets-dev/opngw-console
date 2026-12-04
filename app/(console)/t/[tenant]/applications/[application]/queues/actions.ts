"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { FormState } from "@/lib/types"

import { queuePage, queuesApi } from "./paths"

// Server Actions of the queue pages (ADR-0090). The control plane checks config:deploy and audits.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "")

/** Sends a message (JSON, text or base64 bytes) with an optional delay. */
export async function sendMessage(
  tenant: string,
  id: string,
  environment: string,
  queue: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const type = text(formData, "content_type")
  const contentType = type === "text" || type === "bytes" ? type : "json"
  const raw = text(formData, "body")
  let body: unknown
  if (contentType === "json") {
    try {
      body = JSON.parse(raw) as unknown
    } catch {
      return { error: t("appQueues.jsonInvalid") }
    }
  } else {
    body = contentType === "bytes" ? raw.replace(/\s+/g, "") : raw
  }
  const rawDelay = text(formData, "delay").trim()
  const delay = rawDelay === "" ? undefined : Number(rawDelay)
  if (
    delay !== undefined &&
    (!Number.isInteger(delay) || delay < 0 || delay > 43200)
  ) {
    return { error: t("appQueues.delayInvalid") }
  }
  try {
    await control(
      `${queuesApi(tenant, id, environment)}/${encodeURIComponent(queue)}/messages`,
      {
        method: "POST",
        body: {
          body,
          content_type: contentType,
          ...(delay !== undefined ? { delay_seconds: delay } : {}),
        },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(queuePage(tenant, id, environment, queue))
  return { ok: true }
}

/** Deletes every message of a queue (delivered or not). */
export async function purgeQueue(
  tenant: string,
  id: string,
  environment: string,
  queue: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `${queuesApi(tenant, id, environment)}/${encodeURIComponent(queue)}/purge`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(queuePage(tenant, id, environment, queue))
  return { ok: true }
}
