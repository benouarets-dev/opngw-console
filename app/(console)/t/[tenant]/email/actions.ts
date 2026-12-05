"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  CloudflareEnvelope,
  EmailDnsResult,
  EmailDomain,
  EmailKeyCreated,
  EmailSendResult,
  EmailWebhook,
  FormState,
  RoutingRule,
  SuppressionBulkResult,
  SuppressionImportItem,
  SuppressionImportState,
  SuppressionScope,
} from "@/lib/types"

import { emailErrorMessage } from "./errors"
import { SUBMISSION } from "./submission"

// Server Actions of the Email area: sending domains with their DNS plan and sending keys
// (opngw ADR-0108), routing domains, rules and destination addresses (ADR-0111), automatic DNS,
// suppressions, webhooks and test messages (ADR-0108 addendum §10–§13; sending, suppressions and
// domain settings after Cloudflare's API, ADR-0117). A sending key's and a webhook's secret are
// only in the response to their creation and are shown once.

async function run(
  tenant: string,
  call: () => Promise<unknown>
): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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

// Suppressions (ADR-0117 §6): Cloudflare's management API under `…/email/sending/suppressions`
// with ids and scopes; answers come in Cloudflare's envelope.

const suppressionPath = (tenant: string, id?: string) =>
  `/tenants/${tenant}/email/sending/suppressions${id ? `/${encodeURIComponent(id)}` : ""}`

const DAY = 24 * 60 * 60 * 1000

/** Expiry presets of the forms, in days. */
const EXPIRY_DAYS: Record<string, number> = {
  "1d": 1,
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "365d": 365,
}

/**
 * The expiry a form chose under `name`: an ISO time, `null` (never), `undefined` (`keep`, or
 * nothing chosen), or `"invalid"` for an unreadable custom date. A custom date is read as UTC.
 */
function expiryOf(
  formData: FormData,
  name: string
): string | null | undefined | "invalid" {
  const choice = text(formData, name)
  if (choice === "" || choice === "keep") return undefined
  if (choice === "never") return null
  if (choice in EXPIRY_DAYS)
    return new Date(Date.now() + EXPIRY_DAYS[choice] * DAY).toISOString()
  const custom = text(formData, `${name}_custom`)
  const at = new Date(/Z|[+-]\d\d:?\d\d$/.test(custom) ? custom : `${custom}Z`)
  return custom && !Number.isNaN(at.getTime()) ? at.toISOString() : "invalid"
}

/** The scope a form chose (`scope_type` and `scope_value` under `prefix`), or `"missing"`. */
function scopeOf(
  formData: FormData,
  prefix = ""
): SuppressionScope | "missing" {
  if (text(formData, `${prefix}scope_type`) !== "sending_domain")
    return { type: "account" }
  const value = text(formData, `${prefix}scope_value`)
  return value ? { type: "sending_domain", value } : "missing"
}

/** Suppresses an address by hand (reason `manual`), in a scope and with an optional expiry. */
export async function addSuppression(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const t = await getT()
  const expires = expiryOf(formData, "expires")
  if (expires === "invalid") return { error: t("email.suppression.badDate") }
  const scope = scopeOf(formData)
  if (scope === "missing")
    return { error: t("email.suppression.scopeValueMissing") }
  return run(tenant, () =>
    control(suppressionPath(tenant), {
      method: "POST",
      body: {
        email: text(formData, "email"),
        expires_at: expires ?? undefined,
        note: text(formData, "note") || undefined,
        scope,
      },
    })
  )
}

/** Changes an entry's note and expiry; its scope cannot change. */
export async function updateSuppression(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const expires = expiryOf(formData, "expires")
  if (expires === "invalid") {
    const t = await getT()
    return { error: t("email.suppression.badDate") }
  }
  return run(tenant, () =>
    control(suppressionPath(tenant, id), {
      method: "PATCH",
      body: {
        note: text(formData, "note"),
        ...(expires === undefined ? {} : { expires_at: expires }),
      },
    })
  )
}

/** Mail may go to the address again in the entry's scope. */
export async function deleteSuppression(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  return run(tenant, () =>
    control(suppressionPath(tenant, id), { method: "DELETE" })
  )
}

/** Items per bulk call (the API's limit). */
const BATCH = 1000
/** Items per import: the API takes 10 imports a minute. */
const MOST = 10 * BATCH
/** Failed items listed in the result. */
const SHOWN_FAILURES = 100

/** An import item and where it came from (a line, or an item of a JSON array). */
type Source = { item: SuppressionImportItem; line: number }

/** A scope written as `account` or a domain, or Cloudflare's object. */
function scopeFrom(value: unknown): SuppressionScope | undefined {
  if (typeof value === "string") {
    const v = value.trim()
    if (!v) return undefined
    return v.toLowerCase() === "account"
      ? { type: "account" }
      : { type: "sending_domain", value: v }
  }
  if (value && typeof value === "object") {
    const o = value as { type?: unknown; value?: unknown }
    if (o.type === "account") return { type: "account" }
    if (o.type === "sending_domain" && typeof o.value === "string")
      return { type: "sending_domain", value: o.value }
  }
  return undefined
}

/** `expires_at` of an import line: empty is the default, `never` is permanent. */
function expiryFrom(value: unknown): string | null | undefined {
  if (value === null) return null
  if (typeof value !== "string" || !value.trim()) return undefined
  return value.trim().toLowerCase() === "never" ? null : value.trim()
}

/** Lines `email[,expires_at[,scope]]`; `#` comments, empty lines and a header are skipped. */
function parseLines(content: string): Source[] {
  const out: Source[] = []
  content.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith("#")) return
    const [email = "", expires = "", scope = ""] = line
      .split(",")
      .map((f) => f.trim().replace(/^"(.*)"$/, "$1"))
    if (out.length === 0 && email.toLowerCase() === "email") return
    out.push({
      line: i + 1,
      item: {
        email,
        expires_at: expiryFrom(expires),
        scope: scopeFrom(scope),
      },
    })
  })
  return out
}

/** A JSON array of addresses or `{email, expires_at?, scope?, note?}` objects. */
function parseJson(content: string): Source[] | null {
  let data: unknown
  try {
    data = JSON.parse(content)
  } catch {
    return null
  }
  if (!Array.isArray(data)) return null
  return data.map((entry: unknown, i) => {
    if (typeof entry === "string")
      return { line: i + 1, item: { email: entry.trim() } }
    const o = (entry ?? {}) as Record<string, unknown>
    return {
      line: i + 1,
      item: {
        email: typeof o.email === "string" ? o.email.trim() : "",
        expires_at: expiryFrom(o.expires_at),
        scope: scopeFrom(o.scope),
        note: typeof o.note === "string" ? o.note : undefined,
      },
    }
  })
}

/**
 * Imports many entries: pasted text and an uploaded `.csv`/`.txt` (lines
 * `email[,expires_at[,scope]]`) or `.json` file, with a default expiry and scope for items that
 * name none. Sends batches of at most 1,000 items and adds up their results; stops at the first
 * failed call (e.g. the rate limit) and counts what was not sent.
 */
export async function importSuppressions(
  tenant: string,
  _state: SuppressionImportState,
  formData: FormData
): Promise<SuppressionImportState> {
  const t = await getT()
  const parts: { content: string; json: boolean }[] = []
  const file = formData.get("file")
  if (file instanceof File && file.size > 0) {
    parts.push({
      content: await file.text(),
      json: /\.json$/i.test(file.name),
    })
  }
  const pasted = String(formData.get("entries") ?? "").trim()
  if (pasted) parts.push({ content: pasted, json: pasted.startsWith("[") })
  const sources: Source[] = []
  for (const part of parts) {
    if (part.json) {
      const parsed = parseJson(part.content)
      if (!parsed) return { error: t("email.import.badJson") }
      sources.push(...parsed)
    } else sources.push(...parseLines(part.content))
  }
  if (sources.length === 0) return { error: t("email.import.nothing") }
  if (sources.length > MOST)
    return {
      error: t("email.import.tooMany", {
        count: sources.length,
        most: MOST,
      }),
    }
  const expires = expiryOf(formData, "default_expires")
  if (expires === "invalid") return { error: t("email.suppression.badDate") }
  const scope = scopeOf(formData, "default_")
  if (scope === "missing")
    return { error: t("email.suppression.scopeValueMissing") }
  const items = sources.map(({ item }) => ({
    email: item.email,
    expires_at: item.expires_at !== undefined ? item.expires_at : expires,
    note: item.note || undefined,
    scope: item.scope ?? scope,
  }))

  const result = {
    total: items.length,
    processed: 0,
    deduplicated: 0,
    invalid: 0,
    skipped: 0,
    errors: 0,
    unsent: 0,
    failures: [] as NonNullable<SuppressionImportState["result"]>["failures"],
    more: 0,
  }
  let error: string | undefined
  for (let start = 0; start < items.length; start += BATCH) {
    let answer: SuppressionBulkResult
    try {
      answer = (
        await control<CloudflareEnvelope<SuppressionBulkResult>>(
          `${suppressionPath(tenant)}/bulk`,
          { method: "POST", body: { items: items.slice(start, start + BATCH) } }
        )
      ).result
    } catch (e) {
      error = await emailErrorMessage(e)
      result.unsent = items.length - start
      break
    }
    result.processed += answer.processed
    result.deduplicated += answer.deduplicated
    result.invalid += answer.invalid
    result.skipped += answer.skipped
    result.errors += answer.errors
    for (const item of answer.items) {
      if (item.status === "processed") continue
      if (result.failures.length >= SHOWN_FAILURES) {
        result.more += 1
        continue
      }
      const source = sources[start + item.index]
      result.failures.push({
        line: source?.line ?? start + item.index + 1,
        email: item.email ?? source?.item.email ?? "",
        status: item.status,
        error: item.error ?? null,
      })
    }
  }
  if (result.unsent < items.length)
    revalidatePath(`/t/${tenant}/email`, "layout")
  return { error, result }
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
    return { error: await emailErrorMessage(error) }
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
    return { error: await emailErrorMessage(error) }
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

/** Turns sending from a domain on or off and whether suppressed recipients are dropped. */
export async function saveSendingSettings(
  tenant: string,
  domain: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  return run(tenant, () =>
    control(domainPath(tenant, domain), {
      method: "PATCH",
      body: {
        enabled: formData.get("enabled") === "on",
        drop_suppressed_recipients:
          formData.get("drop_suppressed_recipients") === "on",
      },
    })
  )
}

/**
 * The console path of a sent message: `message_id` is `<{uuid simple}@{from domain}>`, the
 * message page takes its UUID (or the whole value).
 */
function messageHref(tenant: string, messageId: string) {
  const simple = /^<?([0-9a-f]{32})@/i.exec(messageId)?.[1]
  const id = simple
    ? simple.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")
    : encodeURIComponent(messageId)
  return `/t/${tenant}/email/messages/${id}`
}

/**
 * Sends a test message as the signed-in member through the REST send API (ADR-0117 §1) and
 * opens its message page; recipients dropped as suppressed (the domain's setting) are named
 * there.
 */
export async function sendTestMessage(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let sent: EmailSendResult
  try {
    sent = (
      await control<CloudflareEnvelope<EmailSendResult>>(
        `/tenants/${tenant}/email/sending/send`,
        {
          method: "POST",
          body: {
            from: `${text(formData, "local")}@${text(formData, "domain")}`,
            to: text(formData, "to")
              .split(/[\s,]+/)
              .filter(Boolean),
            subject: text(formData, "subject"),
            text: String(formData.get("text") ?? ""),
          },
        }
      )
    ).result
  } catch (error) {
    return { error: await emailErrorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/email`, "layout")
  const suppressed = sent.suppressed_recipients ?? []
  redirect(
    `${messageHref(tenant, sent.message_id)}${
      suppressed.length > 0
        ? `?${new URLSearchParams({ suppressed: suppressed.join(",") })}`
        : ""
    }`
  )
}
