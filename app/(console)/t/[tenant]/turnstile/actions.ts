"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  CloudflareEnvelope,
  FormState,
  TurnstileWidget,
} from "@/lib/types"

// Server Actions of the Turnstile pages (opngw ADR-0160) on the Cloudflare-compatible widget API.

const path = (tenant: string, sitekey = "", rest = "") =>
  `/tenants/${tenant}/challenges/widgets${sitekey ? `/${encodeURIComponent(sitekey)}` : ""}${rest}`

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

/** The widget fields of a form: domains one per line or separated by commas. */
async function fields(
  formData: FormData
): Promise<Record<string, unknown> | string> {
  const t = await getT()
  const difficulty = Number(text(formData, "difficulty") || "16")
  if (!Number.isInteger(difficulty) || difficulty < 12 || difficulty > 22) {
    return t("turnstile.difficultyInvalid")
  }
  return {
    name: text(formData, "name"),
    mode: text(formData, "mode"),
    domains: text(formData, "domains")
      .split(/[\s,]+/)
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
    difficulty,
    ephemeral_id: formData.get("ephemeral_id") === "on",
  }
}

/** Creates a widget and opens it. */
export async function createWidget(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const body = await fields(formData)
  if (typeof body === "string") return { error: body }
  let sitekey: string
  try {
    sitekey = (
      await control<CloudflareEnvelope<TurnstileWidget>>(path(tenant), {
        method: "POST",
        body,
      })
    ).result.sitekey
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/turnstile`)
  redirect(`/t/${tenant}/turnstile/${encodeURIComponent(sitekey)}`)
}

/** Changes a widget's name, domains, mode and difficulty. */
export async function updateWidget(
  tenant: string,
  sitekey: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const body = await fields(formData)
  if (typeof body === "string") return { error: body }
  try {
    await control(path(tenant, sitekey), { method: "PUT", body })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/turnstile`, "layout")
  return { ok: true }
}

/** Gives the widget a new secret; the old one verifies two more hours unless invalidated. */
export async function rotateSecret(
  tenant: string,
  sitekey: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await control(path(tenant, sitekey, "/rotate_secret"), {
      method: "POST",
      body: {
        invalidate_immediately: formData.get("invalidate_immediately") === "on",
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/turnstile`, "layout")
  return { ok: true }
}

/** Deletes the widget; its tokens stop verifying. */
export async function deleteWidget(
  tenant: string,
  sitekey: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(path(tenant, sitekey), { method: "DELETE" })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/turnstile`)
  redirect(`/t/${tenant}/turnstile`)
}
