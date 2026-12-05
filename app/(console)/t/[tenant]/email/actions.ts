"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  EmailDnsResult,
  EmailDomain,
  EmailKeyCreated,
  EmailMessage,
  EmailWebhook,
  FormState,
  RoutingRule,
} from "@/lib/types"

import { SUBMISSION } from "./submission"

// Server Actions of the Email area: sending domains with their DNS plan and sending keys
// (opngw ADR-0108), routing domains, rules and destination addresses (ADR-0111), automatic DNS,
// suppressions, webhooks and test messages (ADR-0108 addendum §10–§13). A sending key's and a
// webhook's secret are only in the response to their creation and are shown once.

async function run(
  tenant: string,
  call: () => Promise<unknown>
): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  return { ok: true }
}

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

const domainPath = (tenant: string, domain: string) =>
  `/tenants/${tenant}/email/domains/${encodeURIComponent(domain)}`

const routingPath = (tenant: string, domain: string) =>
  `/tenants/${tenant}/email/routing/domains/${encodeURIComponent(domain)}`

/**
 * Adds a sending domain from a zone and an optional subdomain (empty: the zone itself), then
 * opens the second step of the create flow with its DNS plan.
 */
export async function addDomain(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let domain: string
  try {
    const added = await control<{ domain: string }>(
      `/tenants/${tenant}/email/domains`,
      {
        method: "POST",
        body: {
          zone: text(formData, "zone"),
          subdomain: text(formData, "subdomain"),
        },
      }
    )
    domain = added.domain
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  redirect(`/t/${tenant}/email/new?domain=${encodeURIComponent(domain)}`)
}

/** Verifies a new domain's records; an error names the records that are not there yet. */
export async function activateDomain(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  let checked: EmailDomain
  try {
    checked = await control<EmailDomain>(
      `${domainPath(tenant, domain)}/verify`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  if (checked.status !== "verified") {
    const open = checked.records
      .filter((r) => r.required && r.status !== "ok")
      .map((r) => r.name)
    const t = await getT()
    return { error: t("email.notFoundYet", { records: open.join(", ") }) }
  }
  return { ok: true }
}

export async function verifyDomain(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`${domainPath(tenant, domain)}/verify`, { method: "POST" })
  )
}

export async function deleteDomain(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(domainPath(tenant, domain), { method: "DELETE" })
  } catch (error) {
    // Records automatic DNS created must be rolled back first (ADR-0108 §13).
    if (error instanceof ApiError && error.code === "dns_records_tracked") {
      const t = await getT()
      return { error: t("email.dns.deleteTracked") }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  redirect(`/t/${tenant}/email`)
}

/** The records automatic DNS could not create, update or delete, as one error. */
async function dnsErrors(result: EmailDnsResult): Promise<FormState> {
  if (result.errors.length === 0) return { ok: true }
  const t = await getT()
  return {
    error: t("email.dns.failed", {
      records: result.errors.map((e) => `${e.name}: ${e.error}`).join("; "),
    }),
  }
}

/** Creates the preview's `create` records through the provider and tracks them. */
export async function applyDns(
  tenant: string,
  domain: string,
  providerId: string,
  _state: FormState
): Promise<FormState> {
  let result: EmailDnsResult
  try {
    result = await control<EmailDnsResult>(
      `${domainPath(tenant, domain)}/dns/apply`,
      { method: "POST", body: { provider_id: providerId } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  return dnsErrors(result)
}

/** Deletes the records automatic DNS created (only tracked ids, each re-checked). */
export async function rollbackDns(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  let result: EmailDnsResult
  try {
    result = await control<EmailDnsResult>(
      `${domainPath(tenant, domain)}/dns/rollback`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  return dnsErrors(result)
}

/** Receiving on or off, and subaddressing (`user+tag@`). */
export async function saveRouting(
  tenant: string,
  domain: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(routingPath(tenant, domain), {
      method: "PUT",
      body: {
        enabled: formData.get("enabled") === "on",
        subaddressing: formData.get("subaddressing") === "on",
        subdomain: text(formData, "subdomain"),
      },
    })
  )
}

/**
 * Receives at the sending domain itself although another provider's MX records are there
 * (`takeover_apex`); the page asks for confirmation first.
 */
export async function takeOverDomain(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(routingPath(tenant, domain), {
      method: "PUT",
      body: { enabled: true, subdomain: "", takeover_apex: true },
    })
  )
}

export async function verifyRouting(
  tenant: string,
  domain: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`${routingPath(tenant, domain)}/verify`, { method: "POST" })
  )
}

/**
 * A new sending key; with `smtp` also an SMTP submission credential of its application, whose
 * username and password (the key) are shown once together with the submission endpoint.
 */
export async function createKey(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const smtp = formData.get("smtp") === "on"
  const application = text(formData, "application_id")
  const t = await getT()
  if (smtp && !application) return { error: t("email.smtp.needsApplication") }
  let created: EmailKeyCreated
  try {
    created = await control<EmailKeyCreated>(`/tenants/${tenant}/email/keys`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        allowed_from: text(formData, "allowed_from")
          .split(/[\s,]+/)
          .filter(Boolean),
        application_id: application || undefined,
        smtp: smtp || undefined,
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  if (!created.smtp_username) return { ok: true, secret: created.secret }
  const lines: [string, string][] = [
    [t("email.smtp.host"), SUBMISSION.hostname],
    [
      t("email.smtp.ports"),
      t("email.smtp.portsValue", {
        starttls: SUBMISSION.starttlsPort,
        tls: SUBMISSION.tlsPort,
      }),
    ],
    [t("email.smtp.username"), created.smtp_username],
    [t("email.smtp.password"), created.secret],
  ]
  const width = Math.max(...lines.map(([label]) => label.length)) + 2
  return {
    ok: true,
    secret: lines
      .map(([label, value]) => `${`${label}:`.padEnd(width)}${value}`)
      .join("\n"),
  }
}

export async function deleteKey(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/keys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
  )
}

/** The body of a rule from the new-rule form. */
function ruleInput(formData: FormData) {
  const match = text(formData, "match")
  const action = text(formData, "action")
  return {
    domain: text(formData, "domain"),
    match,
    local_part: match === "address" ? text(formData, "local_part") : undefined,
    name: text(formData, "name"),
    enabled: true,
    action,
    destinations:
      action === "forward" ? formData.getAll("destinations").map(String) : [],
    worker:
      action === "worker"
        ? {
            application_id: text(formData, "application_id"),
            environment: text(formData, "environment"),
            component: text(formData, "component"),
          }
        : undefined,
  }
}

export async function createRule(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/routing/rules`, {
      method: "POST",
      body: ruleInput(formData),
    })
  )
}

/** Turns a rule on or off; everything else stays. */
export async function toggleRule(
  tenant: string,
  rule: RoutingRule,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/routing/rules/${rule.id}`, {
      method: "PUT",
      body: {
        domain: rule.domain,
        match: rule.match,
        local_part: rule.local_part ?? undefined,
        name: rule.name,
        enabled: !rule.enabled,
        action: rule.action,
        destinations: rule.destinations,
        worker: rule.worker ?? undefined,
      },
    })
  )
}

export async function deleteRule(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/routing/rules/${id}`, {
      method: "DELETE",
    })
  )
}

export async function addDestination(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/routing/destinations`, {
      method: "POST",
      body: { address: text(formData, "address") },
    })
  )
}

export async function resendDestination(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/routing/destinations/${id}/resend`, {
      method: "POST",
    })
  )
}

export async function deleteDestination(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/routing/destinations/${id}`, {
      method: "DELETE",
    })
  )
}

const suppressionPath = (tenant: string, address?: string) =>
  `/tenants/${tenant}/email/suppressions${address ? `/${encodeURIComponent(address)}` : ""}`

/** Adds an address to the suppression list by hand (reason `manual`). */
export async function addSuppression(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(suppressionPath(tenant), {
      method: "POST",
      body: {
        address: text(formData, "address"),
        detail: text(formData, "detail") || undefined,
      },
    })
  )
}

/** Mail may go to the address again. */
export async function removeSuppression(
  tenant: string,
  address: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(suppressionPath(tenant, address), { method: "DELETE" })
  )
}

/** A webhook for delivery events; its signing secret is shown once. */
export async function createWebhook(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const events = formData.getAll("events").map(String)
  if (events.length === 0) {
    const t = await getT()
    return { error: t("email.webhooks.noEvents") }
  }
  let created: EmailWebhook & { secret: string }
  try {
    created = await control<EmailWebhook & { secret: string }>(
      `/tenants/${tenant}/email/webhooks`,
      {
        method: "POST",
        body: {
          url: text(formData, "url"),
          events,
          application_id: text(formData, "application_id") || undefined,
          description: text(formData, "description") || undefined,
        },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  return { ok: true, secret: created.secret }
}

/** Sends a signed test event to the webhook at once and reports what its endpoint answered. */
export async function testWebhook(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  let result: { ok: boolean; error: string | null }
  try {
    result = await control<{ ok: boolean; error: string | null }>(
      `/tenants/${tenant}/email/webhooks/${encodeURIComponent(id)}/test`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  if (result.ok) return { ok: true }
  const t = await getT()
  return {
    error: t("email.webhooks.testFailed", { error: result.error ?? "" }),
  }
}

export async function deleteWebhook(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(`/tenants/${tenant}/email/webhooks/${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
  )
}

/** Sends a test message as the signed-in member and opens its message page. */
export async function sendTestMessage(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let sent: EmailMessage
  try {
    sent = await control<EmailMessage>(`/tenants/${tenant}/email/messages`, {
      method: "POST",
      body: {
        from: `${text(formData, "local")}@${text(formData, "domain")}`,
        to: text(formData, "to")
          .split(/[\s,]+/)
          .filter(Boolean),
        subject: text(formData, "subject"),
        text: String(formData.get("text") ?? ""),
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  redirect(`/t/${tenant}/email/messages/${sent.id}`)
}
