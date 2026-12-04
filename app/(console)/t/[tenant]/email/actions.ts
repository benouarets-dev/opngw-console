"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  EmailDomain,
  EmailKeyCreated,
  FormState,
  RoutingRule,
} from "@/lib/types"

// Server Actions of the Email area: sending domains with their DNS plan and sending keys
// (opngw ADR-0108), routing domains, rules and destination addresses (ADR-0111). A sending key's
// secret is only in the response to its creation and is shown once.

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
  const result = await run(tenant, () =>
    control(domainPath(tenant, domain), { method: "DELETE" })
  )
  if (result.error) return result
  redirect(`/t/${tenant}/email`)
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

export async function createKey(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let created: EmailKeyCreated
  try {
    created = await control<EmailKeyCreated>(`/tenants/${tenant}/email/keys`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        allowed_from: text(formData, "allowed_from")
          .split(/[\s,]+/)
          .filter(Boolean),
        application_id: text(formData, "application_id") || undefined,
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  return { ok: true, secret: created.secret }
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
