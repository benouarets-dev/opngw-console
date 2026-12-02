"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { parse as parseYaml } from "yaml"

import { ApiError, control, controlText, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { guideCookie } from "@/lib/setup"
import type {
  FirewallRule,
  FormState,
  PendingChanges,
  Pool,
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

export async function createApi(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis`, {
      method: "POST",
      body: { name: text(formData, "name") },
    })
  )
}

/** OpenAPI document from the form: an uploaded file or pasted text, JSON or YAML. */
async function openApiDocument(formData: FormData): Promise<unknown> {
  const file = formData.get("file")
  const source =
    file instanceof File && file.size > 0
      ? await file.text()
      : text(formData, "document")
  if (!source)
    throw new Error("OpenAPI document: upload a file or paste the document")
  try {
    return JSON.parse(source)
  } catch {
    return parseYaml(source)
  }
}

export async function setApiSchema(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, async () =>
    control(`/tenants/${tenant}/apis/${id}/schema`, {
      method: "PUT",
      body: {
        mode: text(formData, "mode") || "monitor",
        document: await openApiDocument(formData),
      },
    })
  )
}

/** Imports an OpenAPI document: API, version, validation document and route (draft). */
export async function importApi(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, async () =>
    control(`/tenants/${tenant}/apis/import`, {
      method: "POST",
      body: {
        document: await openApiDocument(formData),
        api_id: text(formData, "api_id") || null,
        version: text(formData, "version") || null,
        status: text(formData, "version") ? text(formData, "status") : null,
        mode: text(formData, "mode") || "monitor",
        pool_id: text(formData, "pool_id"),
        host: text(formData, "host") || null,
        access: access(formData),
      },
    })
  )
}

export async function setVersionSchema(
  tenant: string,
  api: string,
  version: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, async () =>
    control(`/tenants/${tenant}/apis/${api}/versions/${version}/schema`, {
      method: "PUT",
      body: {
        mode: text(formData, "mode") || "monitor",
        document: await openApiDocument(formData),
      },
    })
  )
}

export async function deleteVersionSchema(
  tenant: string,
  api: string,
  version: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis/${api}/versions/${version}/schema`, {
      method: "DELETE",
    })
  )
}

export async function deleteApiSchema(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis/${id}/schema`, { method: "DELETE" })
  )
}

export async function createVersion(
  tenant: string,
  api: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis/${api}/versions`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        status: text(formData, "status") || "draft",
      },
    })
  )
}

export async function updateVersion(
  tenant: string,
  api: string,
  name: string,
  _state: FormState,
  formData: FormData
) {
  const sunset = text(formData, "sunset_at")
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis/${api}/versions/${name}`, {
      method: "PUT",
      body: {
        status: text(formData, "status"),
        sunset_at: sunset
          ? new Date(`${sunset}T00:00:00Z`).toISOString()
          : null,
        link: text(formData, "link") || null,
      },
    })
  )
}

export async function deleteVersion(
  tenant: string,
  api: string,
  name: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis/${api}/versions/${name}`, {
      method: "DELETE",
    })
  )
}

export async function deleteApi(tenant: string, id: string, _state: FormState) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/apis/${id}`, { method: "DELETE" })
  )
}

export async function createPool(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  const targets = values(formData, "targets")
  const path = text(formData, "health_path")
  return run(tenant, () =>
    control(`/tenants/${tenant}/pools`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        targets,
        health_check: path ? { path } : null,
        tls: formData.get("tls") === "on",
        circuit_breaker: breaker(formData),
        slow_start_ms: Number(text(formData, "slow_start_s")) * 1000 || null,
        protocol: text(formData, "protocol") === "http2" ? "http2" : "http1",
      },
    })
  )
}

/** Adds a target address to a pool (the pool keeps its other settings). */
export async function addTarget(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  const id = text(formData, "pool_id")
  const address = text(formData, "address")
  return run(tenant, async () => {
    const pools = await control<Pool[]>(`/tenants/${tenant}/pools`)
    const pool = pools.find((p) => p.id === id)
    if (!pool) throw new Error("target pool not found")
    if (pool.targets.includes(address)) return
    await control(`/tenants/${tenant}/pools/${id}`, {
      method: "PUT",
      body: poolInput(pool, [...pool.targets, address]),
    })
  })
}

/** Removes a target address from every pool it belongs to. */
export async function removeTarget(
  tenant: string,
  address: string,
  _state: FormState
) {
  return run(tenant, async () => {
    const pools = await control<Pool[]>(`/tenants/${tenant}/pools`)
    for (const pool of pools.filter((p) => p.targets.includes(address))) {
      await control(`/tenants/${tenant}/pools/${pool.id}`, {
        method: "PUT",
        body: poolInput(
          pool,
          pool.targets.filter((t) => t !== address)
        ),
      })
    }
  })
}

const poolInput = (pool: Pool, targets: string[]) => ({
  name: pool.name,
  targets,
  health_check: pool.health_check,
  tls: pool.tls,
  circuit_breaker: pool.circuit_breaker ?? null,
  slow_start_ms: pool.slow_start_ms ?? null,
  protocol: pool.protocol ?? "http1",
})

/** Circuit breaker from the pool form (ADR-0029); off unless switched on. */
function breaker(formData: FormData) {
  if (formData.get("breaker") !== "on") return null
  return {
    consecutive_failures: Number(text(formData, "breaker_failures")) || 5,
    open_ms: (Number(text(formData, "breaker_open_s")) || 30) * 1000,
  }
}

/** `Name: value` lines of a textarea as a header map. */
function headerLines(formData: FormData, name: string) {
  const entries = text(formData, name)
    .split("\n")
    .map((line) => {
      const colon = line.indexOf(":")
      return colon > 0
        ? [line.slice(0, colon).trim(), line.slice(colon + 1).trim()]
        : null
    })
    .filter((entry): entry is string[] => entry !== null && entry[0] !== "")
  return Object.fromEntries(entries)
}

/** Rewrites from the route form; `null` if nothing is changed. */
function rewrite(formData: FormData) {
  const result = {
    prefix: text(formData, "rewrite_prefix") || null,
    request_headers: {
      set: headerLines(formData, "req_set"),
      remove: values(formData, "req_remove"),
    },
    response_headers: {
      set: headerLines(formData, "res_set"),
      remove: values(formData, "res_remove"),
    },
  }
  const empty = (h: { set: object; remove: string[] }) =>
    Object.keys(h.set).length === 0 && h.remove.length === 0
  return result.prefix ||
    !empty(result.request_headers) ||
    !empty(result.response_headers)
    ? result
    : null
}

/** CORS from the route form; off without origins. */
function cors(formData: FormData) {
  const origins = values(formData, "cors_origins")
  if (origins.length === 0) return null
  const methods = values(formData, "cors_methods")
  return {
    origins,
    methods: methods.length
      ? methods.map((m) => m.toUpperCase())
      : ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"],
    headers: values(formData, "cors_headers"),
    expose_headers: values(formData, "cors_expose"),
    credentials: formData.get("cors_credentials") === "on",
    max_age_seconds: Number(text(formData, "cors_max_age") || 600),
  }
}

/** Retries from the route form: `0` attempts = none. */
function retries(formData: FormData) {
  const attempts = Number(text(formData, "retry_attempts"))
  if (!attempts) return null
  const perTry = Number(text(formData, "retry_per_try_ms"))
  const on = values(formData, "retry_on").map(Number)
  return {
    attempts,
    per_try_timeout_ms: perTry || null,
    on: on.length ? on : [502, 503, 504],
  }
}

export async function deletePool(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/pools/${id}`, { method: "DELETE" })
  )
}

const words = values

/** Access rule from the route form (default-deny: the control plane rejects an empty rule). */
function access(formData: FormData) {
  const mode = text(formData, "access")
  const scopes = words(formData, "scopes")
  const apiKey = mode === "api_key" || mode === "both" ? { scopes } : undefined
  const oauth =
    mode === "oauth" || mode === "both"
      ? {
          directory: text(formData, "directory_id"),
          scopes,
          permissions: words(formData, "permissions"),
          organization: formData.get("organization") === "on",
        }
      : undefined
  return { public: mode === "public", api_key: apiKey, oauth }
}

/** Rate limits from the route form: one optional rule per key. */
function rateLimits(formData: FormData) {
  return (["ip", "credential", "route"] as const).flatMap((key) => {
    const requests = Number(text(formData, `rl_${key}_requests`))
    const window = Number(text(formData, `rl_${key}_window`))
    return requests > 0 ? [{ key, requests, window_seconds: window }] : []
  })
}

/** Quota from the route form: per credential (falls back to the client address). */
function quotas(formData: FormData) {
  const requests = Number(text(formData, "quota_requests"))
  return requests > 0
    ? [
        {
          key: "credential",
          requests,
          period: text(formData, "quota_period") || "month",
        },
      ]
    : []
}

export async function createRoute(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/routes`, {
      method: "POST",
      body: {
        api_id: text(formData, "api_id"),
        pool_id: text(formData, "pool_id"),
        host: text(formData, "host") || null,
        prefix: text(formData, "prefix"),
        strip_prefix: formData.get("strip_prefix") === "on",
        access: access(formData),
        rate_limits: rateLimits(formData),
        quotas: quotas(formData),
        max_body_bytes: Number(text(formData, "max_body_kib")) * 1024 || null,
        version: text(formData, "version") || null,
        timeout_ms: Number(text(formData, "timeout_ms")) || null,
        retries: retries(formData),
        rewrite: rewrite(formData),
        cors: cors(formData),
        websockets: formData.get("websockets") === "on",
      },
    })
  )
}

export async function deleteRoute(
  tenant: string,
  id: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/routes/${id}`, { method: "DELETE" })
  )
}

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
