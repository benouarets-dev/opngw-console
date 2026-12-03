"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import { ApiError, control, controlText, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { guideCookie } from "@/lib/setup"
import type {
  FirewallRule,
  FormState,
  PendingChanges,
  WafSettings,
} from "@/lib/types"

// Server Actions for the tenant configuration. The control plane validates and authorizes every
// change; errors are returned to the form.

/**
 * Deploys right after a change, so changes go live without a separate publishing step. Without
 * the deploy permission the change stays a draft (the banner offers it to someone who may deploy);
 * a rejected deployment (e.g. a route conflict) is reported and the draft is kept.
 */
async function autoDeploy(tenant: string): Promise<string | null> {
  try {
    const changes = await control<PendingChanges>(`/tenants/${tenant}/changes`)
    const pending = [
      changes.apis,
      changes.pools,
      changes.routes,
      changes.rules,
      changes.lists,
      changes.waf,
    ].some((c) => c.added + c.changed + c.removed > 0)
    if (pending) {
      await control(`/tenants/${tenant}/deployments`, { method: "POST" })
    }
    return null
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return null
    return (await getT())("deploy.autoFailed", { reason: errorMessage(error) })
  }
}

async function run(
  tenant: string,
  call: () => Promise<unknown>
): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return { error: errorMessage(error) }
  }
  const failed = await autoDeploy(tenant)
  revalidatePath(`/t/${tenant}`, "layout")
  return failed ? { error: failed } : { ok: true }
}

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

/** Values of a tag input (one entry each) or of a text field (comma or space separated). */
const values = (formData: FormData, name: string) =>
  formData
    .getAll(name)
    .flatMap((v) => String(v).split(/[\s,]+/))
    .filter(Boolean)

const words = values

export async function discardChanges(tenant: string, _state: FormState) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/changes/discard`, { method: "POST" })
  )
}

export async function deploy(tenant: string, _state: FormState) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/deployments`, { method: "POST" })
  )
}

export async function rollback(
  tenant: string,
  revision: number,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/deployments/${revision}/rollback`, {
      method: "POST",
    })
  )
}

async function withSecret(
  tenant: string,
  call: () => Promise<{ key: string }>
): Promise<FormState> {
  let key: string
  try {
    key = (await call()).key
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}`, "layout")
  return { ok: true, secret: key }
}

export async function createApiKey(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  const days = Number(text(formData, "expires_in_days"))
  return withSecret(tenant, () =>
    control(`/tenants/${tenant}/api-keys`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        scopes: words(formData, "scopes"),
        expires_in_days: days > 0 ? days : null,
      },
    })
  )
}

export async function rotateApiKey(
  tenant: string,
  id: string,
  _state: FormState
) {
  return withSecret(tenant, () =>
    control(`/tenants/${tenant}/api-keys/${id}/rotate`, {
      method: "POST",
      body: { overlap_hours: 24 },
    })
  )
}

export async function revokeApiKey(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/api-keys/${id}`, { method: "DELETE" })
  )
}

export async function createDirectory(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/directories`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        issuer: text(formData, "issuer"),
        jwks_uri: text(formData, "jwks_uri"),
        audiences: words(formData, "audiences"),
        introspection: text(formData, "introspection_endpoint")
          ? {
              endpoint: text(formData, "introspection_endpoint"),
              client_id: text(formData, "introspection_client_id"),
              client_secret: text(formData, "introspection_secret") || null,
            }
          : null,
      },
    })
  )
}

export async function deleteDirectory(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/directories/${id}`, { method: "DELETE" })
  )
}

export async function issueCertificate(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const csr = text(formData, "csr")
  const password = text(formData, "pkcs12_password")
  try {
    const issued = await control<{
      chain_pem: string
      private_key_pem: string | null
      pkcs12_base64: string | null
    }>(`/tenants/${tenant}/certificates`, {
      method: "POST",
      body: {
        profile: text(formData, "profile"),
        common_name: text(formData, "common_name"),
        names: words(formData, "names"),
        validity_days: Number(text(formData, "validity_days")) || null,
        csr: csr || null,
        pkcs12_password: password || null,
      },
    })
    revalidatePath(`/t/${tenant}`, "layout")
    const parts = [
      issued.chain_pem,
      issued.private_key_pem,
      issued.pkcs12_base64 && `PKCS#12 (base64):\n${issued.pkcs12_base64}`,
    ]
    return { ok: true, secret: parts.filter(Boolean).join("\n") }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function revokeCertificate(
  tenant: string,
  serial: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/certificates/${serial}/revoke`, {
      method: "POST",
    })
  )
}

export async function requestPublicCertificate(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/public-certificates`, {
      method: "POST",
      body: {
        hosts: words(formData, "hosts"),
        challenge: text(formData, "challenge") || "http-01",
        dns_provider_id: text(formData, "dns_provider_id") || null,
      },
    })
  )
}

export async function createDnsProvider(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  const propagation = text(formData, "propagation_seconds")
  return run(tenant, () =>
    control(`/tenants/${tenant}/dns-providers`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        kind: text(formData, "kind"),
        url: text(formData, "url") || null,
        secret: text(formData, "secret"),
        propagation_seconds: propagation === "" ? null : Number(propagation),
      },
    })
  )
}

export async function deleteDnsProvider(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/dns-providers/${id}`, { method: "DELETE" })
  )
}

export async function deletePublicCertificate(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/public-certificates/${id}`, {
      method: "DELETE",
    })
  )
}

export async function createEabKey(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    const created = await control<{
      key: { id: string }
      hmac_key: string
      directory: string | null
    }>(`/tenants/${tenant}/acme-server/eab-keys`, {
      method: "POST",
      body: { name: text(formData, "name") },
    })
    revalidatePath(`/t/${tenant}`, "layout")
    const server = created.directory ?? "<directory URL>"
    return {
      ok: true,
      secret: [
        `Directory: ${server}`,
        `EAB kid: ${created.key.id}`,
        `EAB HMAC key: ${created.hmac_key}`,
        "",
        `certbot certonly --standalone --server ${server} --eab-kid ${created.key.id} --eab-hmac-key ${created.hmac_key} -d <target name>`,
      ].join("\n"),
    }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function deleteEabKey(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/acme-server/eab-keys/${id}`, {
      method: "DELETE",
    })
  )
}

/** Rule action from the rule form. */
function ruleAction(formData: FormData) {
  switch (text(formData, "action")) {
    case "block":
      return { type: "block", status: Number(text(formData, "status")) || 403 }
    case "set_header":
      return {
        type: "set_header",
        name: text(formData, "header_name"),
        value: text(formData, "header_value"),
      }
    case "skip":
      return { type: "skip" }
    case "challenge":
      return { type: "challenge" }
    case "rate_limit":
      return {
        type: "rate_limit",
        requests: Number(text(formData, "requests")) || 0,
        window_seconds: Number(text(formData, "window_seconds")) || 60,
        keys: text(formData, "keys")
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean),
      }
    default:
      return { type: "log" }
  }
}

export async function createRule(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/firewall/rules`, {
      method: "POST",
      body: {
        description: text(formData, "description"),
        expression: text(formData, "expression"),
        action: ruleAction(formData),
      },
    })
  )
}

export async function setRuleEnabled(
  tenant: string,
  rule: FirewallRule,
  enabled: boolean,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/firewall/rules/${rule.id}`, {
      method: "PUT",
      body: {
        description: rule.description,
        expression: rule.expression,
        action: rule.action,
        position: rule.position,
        enabled,
      },
    })
  )
}

export async function deleteRule(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/firewall/rules/${id}`, { method: "DELETE" })
  )
}

export async function createRuleList(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/firewall/lists`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        items: words(formData, "items"),
      },
    })
  )
}

export async function deleteRuleList(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/firewall/lists/${id}`, { method: "DELETE" })
  )
}

const WAF_CATEGORIES = ["sqli", "xss", "cmdi", "lfi", "ssrf", "protocol"]

async function putWaf(
  tenant: string,
  change: (current: WafSettings) => WafSettings
) {
  const current = await control<WafSettings>(`/tenants/${tenant}/firewall/waf`)
  const next = change(current)
  return control(`/tenants/${tenant}/firewall/waf`, {
    method: "PUT",
    body: {
      mode: next.mode,
      disabled: next.disabled,
      exceptions: next.exceptions,
      spam: next.spam,
    },
  })
}

/** The managed rules tab in one go: mode, categories and spam protection. */
export async function saveManaged(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  const enabled = formData.getAll("category").map(String)
  return run(tenant, () =>
    putWaf(tenant, (w) => ({
      ...w,
      mode: text(formData, "mode") as WafSettings["mode"],
      disabled: WAF_CATEGORIES.filter((c) => !enabled.includes(c)),
      spam: {
        enabled: formData.get("spam_enabled") === "on",
        honeypots: values(formData, "honeypots"),
        duplicates: Number(text(formData, "duplicates")) || 0,
        bursts: Number(text(formData, "bursts")) || 0,
      },
    }))
  )
}

export async function addWafException(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    putWaf(tenant, (w) => ({
      ...w,
      exceptions: [
        ...w.exceptions,
        {
          rule: text(formData, "rule"),
          path_prefix: text(formData, "path_prefix") || null,
          location: text(formData, "location") || null,
        },
      ],
    }))
  )
}

/**
 * Removes an exception. Used as `formAction` of a button inside the managed rules form (forms
 * cannot be nested), so it receives that form's data, which it ignores.
 */
export async function removeWafException(
  tenant: string,
  index: number
): Promise<void> {
  await run(tenant, () =>
    putWaf(tenant, (w) => ({
      ...w,
      exceptions: w.exceptions.filter((_, i) => i !== index),
    }))
  )
}

/** Hides the setup guide on the overview (it stays reachable from there). */
export async function hideGuide(tenant: string, _state: FormState) {
  ;(await cookies()).set(guideCookie(tenant), "hidden", {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  })
  revalidatePath(`/t/${tenant}`, "layout")
  return { ok: true }
}

/** The tenant's audit records with their hashes as a JSON Lines download (ADR-0037). */
export async function exportAudit(
  tenant: string,
  slug: string,
  _state: FormState
): Promise<FormState> {
  try {
    const lines = await controlText(`/tenants/${tenant}/audit/export`)
    return {
      ok: true,
      download: {
        name: `opngw-audit-${slug}.jsonl`,
        type: "application/x-ndjson",
        base64: Buffer.from(lines).toString("base64"),
      },
    }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

/** Sets the tenant's retention periods (tenant admins; shorter periods delete data within the hour). */
export async function setRetention(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/retention`, {
      method: "PUT",
      body: {
        traffic_days: Number(text(formData, "traffic_days")),
        security_event_days: Number(text(formData, "security_event_days")),
        usage_days: Number(text(formData, "usage_days")),
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/retention`)
  return { ok: true }
}

/** Erases what the gateways recorded for one API key or OAuth client (tenant admins). */
export async function eraseCredentialData(
  tenant: string,
  credential: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/credentials/${encodeURIComponent(credential)}/data`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}`, "layout")
  return { ok: true }
}

/** Adds a log export destination; a webhook's signing key is shown once. */
export async function createLogExport(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    const created = await control<{ secret: string | null }>(
      `/tenants/${tenant}/log-exports`,
      {
        method: "POST",
        body: {
          name: text(formData, "name"),
          kind: text(formData, "kind"),
          endpoint: text(formData, "endpoint"),
          streams: formData.getAll("streams").map(String),
          token: text(formData, "token") || null,
        },
      }
    )
    revalidatePath(`/t/${tenant}/log-exports`)
    return created.secret ? { ok: true, secret: created.secret } : { ok: true }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

/** Switches a log export destination on or off. */
export async function setLogExportEnabled(
  tenant: string,
  id: string,
  enabled: boolean,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/log-exports/${id}`, {
      method: "PUT",
      body: { enabled },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/log-exports`)
  return { ok: true }
}

/** Removes a log export destination. */
export async function deleteLogExport(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/log-exports/${id}`, { method: "DELETE" })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/log-exports`)
  return { ok: true }
}
