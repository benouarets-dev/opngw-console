"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control, errorMessage } from "@/lib/control"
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

/** How many messages a redrive moved, and from which dead-letter queue. */
type Redriven = { dead_letter: string; moved: number }

/**
 * Moves messages from a dead-letter queue back to a queue that sends its dead messages there:
 * every message (`mode` "all"), or the checked `ids` of the dead-letter queue's messages. The
 * queue is the form's `target` among `targets` (the first one without a choice). Afterwards the
 * page `landing` shows how many moved.
 */
export async function redriveQueue(
  tenant: string,
  id: string,
  environment: string,
  targets: string[],
  deadLetter: string,
  landing: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const chosen = text(formData, "target")
  const target = targets.includes(chosen) ? chosen : targets[0]
  if (!target) return { error: t("appQueues.redriveNoTarget") }
  let ids: string[] | undefined
  if (text(formData, "mode") === "selected") {
    ids = formData.getAll("ids").map(String).filter(Boolean)
    if (ids.length === 0) return { error: t("appQueues.redriveNoSelection") }
  }
  let result: Redriven
  try {
    result = await control<Redriven>(
      `${queuesApi(tenant, id, environment)}/${encodeURIComponent(target)}/redrive`,
      { method: "POST", body: ids ? { ids } : {} }
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      if (error.code === "no_dead_letter") {
        return { error: t("appQueues.redriveNoDeadLetter", { queue: target }) }
      }
      if (error.code === "shared_dead_letter") {
        return { error: t("appQueues.redriveShared", { queue: deadLetter }) }
      }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(queuePage(tenant, id, environment, target))
  revalidatePath(queuePage(tenant, id, environment, result.dead_letter))
  redirect(
    queuePage(tenant, id, environment, landing, {
      moved: String(result.moved),
      to: target,
      from: result.dead_letter,
    })
  )
}
