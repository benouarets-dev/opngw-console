"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control, controlFetch, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  CloudflareEnvelope,
  FormState,
  StreamKeyCreated,
  StreamVideo,
  StreamWebhook,
} from "@/lib/types"

// Server Actions of the Stream pages (opngw ADR-0131) on the Cloudflare-compatible API. A signing
// key's PEM/JWK and the webhook's secret are only in the answer to their creation and are shown
// once.

const path = (tenant: string, rest = "") => `/tenants/${tenant}/stream${rest}`
const video = (tenant: string, uid: string, rest = "") =>
  path(tenant, `/${encodeURIComponent(uid)}${rest}`)

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

/** The message of a failed Stream call (Cloudflare's first error, or a generic text). */
function failure(error: unknown): FormState {
  return { error: errorMessage(error) }
}

async function run(
  tenant: string,
  call: () => Promise<unknown>
): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return failure(error)
  }
  revalidatePath(`/t/${tenant}/stream`, "layout")
  return { ok: true }
}

/** A number of a form field in a range, `undefined` when empty, `null` when invalid. */
function number(
  formData: FormData,
  name: string,
  min: number,
  max: number
): number | undefined | null {
  const value = text(formData, name)
  if (!value) return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

/** Starts a video's upload from a URL (`POST …/stream/copy`) and opens the video. */
export async function copyVideo(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const name = text(formData, "name")
  const signed = formData.get("requireSignedURLs") === "on"
  let uid: string
  try {
    const answer = await control<CloudflareEnvelope<StreamVideo>>(
      path(tenant, "/copy"),
      {
        method: "POST",
        body: {
          input: text(formData, "url"),
          meta: name ? { name } : undefined,
          requireSignedURLs: signed || undefined,
        },
      }
    )
    uid = answer.result.uid
  } catch (error) {
    if (error instanceof ApiError && error.status === 503) {
      return { error: t("stream.unavailable") }
    }
    return failure(error)
  }
  revalidatePath(`/t/${tenant}/stream`, "layout")
  redirect(`/t/${tenant}/stream/${encodeURIComponent(uid)}`)
}

/**
 * A one-time upload URL for a file from the browser (`POST …/stream/direct_upload`); the browser
 * then posts the file to it itself.
 */
export async function createDirectUpload(
  tenant: string,
  input: {
    maxDurationSeconds: number
    name: string
    requireSignedURLs: boolean
  }
): Promise<{ uploadURL: string; uid: string } | { error: string }> {
  const t = await getT()
  if (
    !Number.isInteger(input.maxDurationSeconds) ||
    input.maxDurationSeconds < 1 ||
    input.maxDurationSeconds > 36000
  ) {
    return { error: t("stream.maxDurationInvalid") }
  }
  try {
    const answer = await control<
      CloudflareEnvelope<{ uploadURL: string; uid: string }>
    >(path(tenant, "/direct_upload"), {
      method: "POST",
      body: {
        maxDurationSeconds: input.maxDurationSeconds,
        meta: input.name ? { name: input.name } : undefined,
        requireSignedURLs: input.requireSignedURLs || undefined,
      },
    })
    revalidatePath(`/t/${tenant}/stream`, "layout")
    return { uploadURL: answer.result.uploadURL, uid: answer.result.uid }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

/** Changes a video's name, signed URLs, allowed origins and thumbnail time. */
export async function updateVideo(
  tenant: string,
  uid: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const pct = number(formData, "thumbnailTimestampPct", 0, 100)
  if (pct === null) return { error: t("stream.thumbnailPctInvalid") }
  const origins = text(formData, "allowedOrigins")
    .split(/[\s,]+/)
    .filter(Boolean)
  return run(tenant, async () => {
    // `meta` is replaced as a whole: keep its other keys.
    const current = await control<CloudflareEnvelope<StreamVideo>>(
      video(tenant, uid)
    )
    const meta = { ...current.result.meta }
    const name = text(formData, "name")
    if (name) meta.name = name
    else delete meta.name
    await control(video(tenant, uid), {
      method: "POST",
      body: {
        meta,
        requireSignedURLs: formData.get("requireSignedURLs") === "on",
        allowedOrigins: origins,
        ...(pct === undefined ? {} : { thumbnailTimestampPct: pct / 100 }),
      },
    })
  })
}

/** Deletes a video and its files, then opens the list. */
export async function deleteVideo(
  tenant: string,
  uid: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(video(tenant, uid), { method: "DELETE" })
  } catch (error) {
    return failure(error)
  }
  revalidatePath(`/t/${tenant}/stream`, "layout")
  redirect(`/t/${tenant}/stream`)
}

/** A signed playback token for a video with `requireSignedURLs` (the tenant's managed key). */
export async function signToken(
  tenant: string,
  uid: string,
  _state: { token?: string; error?: string }
): Promise<{ token?: string; error?: string }> {
  try {
    const answer = await control<CloudflareEnvelope<{ token: string }>>(
      video(tenant, uid, "/token"),
      { method: "POST", body: {} }
    )
    return { token: answer.result.token }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

/** Creates the video's MP4 download. */
export async function createDownload(
  tenant: string,
  uid: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(video(tenant, uid, "/downloads"), { method: "POST", body: {} })
  )
}

/** Removes the video's MP4 download. */
export async function deleteDownload(
  tenant: string,
  uid: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(video(tenant, uid, "/downloads"), { method: "DELETE" })
  )
}

/** Sends a multipart form to the Stream API and reads the envelope. */
async function multipart(
  apiPath: string,
  method: "POST" | "PUT",
  body: FormData
): Promise<void> {
  const response = await controlFetch(apiPath, {
    method,
    headers: { accept: "application/json" },
    body,
  })
  if (response.ok) return
  const data = await response.json().catch(() => null)
  const first = Array.isArray(data?.errors) ? data.errors[0] : undefined
  throw new ApiError(
    response.status,
    String(first?.code ?? "error"),
    String(first?.message ?? response.statusText)
  )
}

/** Uploads a WebVTT caption for a language (`PUT …/captions/{language}`). */
export async function uploadCaption(
  tenant: string,
  uid: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const language = text(formData, "language")
  const file = formData.get("file")
  if (!/^[A-Za-z0-9-]{2,35}$/.test(language)) {
    return { error: t("stream.captionLanguageInvalid") }
  }
  if (!(file instanceof File) || file.size === 0) {
    return { error: t("stream.fileMissing") }
  }
  const body = new FormData()
  body.set("file", file, file.name || `${language}.vtt`)
  return run(tenant, () =>
    multipart(
      video(tenant, uid, `/captions/${encodeURIComponent(language)}`),
      "PUT",
      body
    )
  )
}

/** Removes a caption. */
export async function deleteCaption(
  tenant: string,
  uid: string,
  language: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(video(tenant, uid, `/captions/${encodeURIComponent(language)}`), {
      method: "DELETE",
    })
  )
}

/** A new signing key; its PEM and JWK are shown once. */
export async function createKey(
  tenant: string,
  _state: FormState
): Promise<FormState> {
  let created: StreamKeyCreated
  try {
    created = (
      await control<CloudflareEnvelope<StreamKeyCreated>>(
        path(tenant, "/keys"),
        { method: "POST", body: {} }
      )
    ).result
  } catch (error) {
    return failure(error)
  }
  revalidatePath(`/t/${tenant}/stream`, "layout")
  return {
    ok: true,
    secret: `id: ${created.id}\n\npem (base64):\n${created.pem}\n\njwk (base64):\n${created.jwk}`,
  }
}

/** Revokes a signing key; its tokens stop working. */
export async function deleteKey(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(path(tenant, `/keys/${encodeURIComponent(id)}`), {
      method: "DELETE",
    })
  )
}

/** Sets the webhook's URL; a new secret every time, shown once. */
export async function setWebhook(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let hook: StreamWebhook
  try {
    hook = (
      await control<CloudflareEnvelope<StreamWebhook>>(
        path(tenant, "/webhook"),
        {
          method: "PUT",
          body: { notificationUrl: text(formData, "notificationUrl") },
        }
      )
    ).result
  } catch (error) {
    return failure(error)
  }
  revalidatePath(`/t/${tenant}/stream`, "layout")
  return { ok: true, secret: hook.secret }
}

/** Removes the webhook. */
export async function deleteWebhook(
  tenant: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(path(tenant, "/webhook"), { method: "DELETE" })
  )
}

/** A watermark profile from an image with opacity, padding, scale and position. */
export async function createWatermark(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return { error: t("stream.fileMissing") }
  }
  const body = new FormData()
  body.set("file", file, file.name || "watermark")
  body.set("name", text(formData, "name"))
  for (const field of ["opacity", "padding", "scale"] as const) {
    const value = number(formData, field, 0, 1)
    if (value === null) return { error: t("stream.fractionInvalid") }
    if (value !== undefined) body.set(field, String(value))
  }
  body.set("position", text(formData, "position") || "upperRight")
  return run(tenant, () => multipart(path(tenant, "/watermarks"), "POST", body))
}

/** Removes a watermark profile (videos keep what they were made with). */
export async function deleteWatermark(
  tenant: string,
  uid: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(path(tenant, `/watermarks/${encodeURIComponent(uid)}`), {
      method: "DELETE",
    })
  )
}
