"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control } from "@/lib/control"
import type { EmailOnboarding, FormState } from "@/lib/types"

import { emailErrorMessage } from "@/app/(console)/t/[tenant]/email/errors"

import { keepFlash } from "./flash"

// Server Actions of the email domain wizard (opngw ADR-0133): every call is the idempotent
// onboarding resource, so running a step again is safe. After a call the wizard reopens with
// `?domain=` and the next step.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

const host = (value: string) => value.toLowerCase().replace(/\.$/, "")

/** `dns` is `manual` or `auto:<provider id>`. */
function dnsChoice(formData: FormData) {
  const value = text(formData, "dns")
  if (value.startsWith("auto:")) {
    return { dns: "auto", provider_id: value.slice("auto:".length) }
  }
  return value === "manual" ? { dns: "manual" } : {}
}

const wizard = (tenant: string, domain: string, step: string) =>
  `/t/${tenant}/email/new?domain=${encodeURIComponent(domain)}&step=${step}`

async function onboard(
  tenant: string,
  body: Record<string, unknown>
): Promise<EmailOnboarding | FormState> {
  try {
    return await control<EmailOnboarding>(
      `/tenants/${tenant}/email/onboarding`,
      { method: "POST", body }
    )
  } catch (error) {
    return { error: await emailErrorMessage(error) }
  }
}

/** Adds a domain with its purpose and DNS choice (steps 1 and 2), then shows its records. */
export async function startOnboarding(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const zone = host(text(formData, "zone"))
  const subdomain = host(text(formData, "subdomain"))
  const routingSubdomain = host(text(formData, "routing_subdomain"))
  const result = await onboard(tenant, {
    name: subdomain ? `${subdomain}.${zone}` : zone,
    zone,
    purpose: text(formData, "purpose") || "sending",
    ...(routingSubdomain ? { routing_subdomain: routingSubdomain } : {}),
    takeover_apex: formData.get("takeover_apex") === "on",
    ...dnsChoice(formData),
  })
  if (!("domain" in result)) return result
  await keepFlash(tenant, result)
  revalidatePath(`/t/${tenant}/email`, "layout")
  redirect(wizard(tenant, result.domain, "records"))
}

/**
 * Runs a domain's onboarding again: with a DNS choice from the form it switches between manual
 * and a provider, without one it retries automatic DNS. Then shows the records.
 */
export async function rerunOnboarding(
  tenant: string,
  domain: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const result = await onboard(tenant, {
    name: domain,
    ...dnsChoice(formData),
  })
  if (!("domain" in result)) return result
  await keepFlash(tenant, result)
  revalidatePath(`/t/${tenant}/email`, "layout")
  redirect(wizard(tenant, result.domain, "records"))
}

/** The one verification of sending and routing; run it again until the domain is active. */
export async function verifyOnboarding(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  let result: EmailOnboarding
  try {
    result = await control<EmailOnboarding>(
      `/tenants/${tenant}/email/onboarding/${encodeURIComponent(domain)}/verify`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: await emailErrorMessage(error) }
  }
  await keepFlash(tenant, result)
  revalidatePath(`/t/${tenant}/email`, "layout")
  redirect(wizard(tenant, result.domain, "verify"))
}
