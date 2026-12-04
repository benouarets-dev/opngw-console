"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState } from "@/lib/types"

// Server Actions of enterprise SSO of a directory organization (opngw ADR-0109); `base` is
// `/tenants/<id>/realms/<id>/organizations/<id>/sso`.

async function run(
  call: () => Promise<unknown>,
  secret?: (result: unknown) => string | undefined
): Promise<FormState> {
  let result: unknown
  try {
    result = await call()
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath("/", "layout")
  return { ok: true, secret: secret?.(result) }
}

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

const list = (value: string) =>
  value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)

/** `left = right` per line. */
const pairs = (value: string) =>
  value
    .split("\n")
    .map((line) => line.split("="))
    .filter((parts) => parts.length === 2 && parts[0].trim() && parts[1].trim())
    .map(([left, right]) => [left.trim(), right.trim()] as const)

/** Protocol settings from the identity provider form (`components/sso/idp-form`). */
function protocol(formData: FormData) {
  const optional = (name: string) => text(formData, name) || undefined
  const saml = text(formData, "protocol") === "saml"
  const config = saml
    ? {
        protocol: "saml",
        entity_id: optional("entity_id"),
        sso_url: optional("sso_url"),
        certificates: text(formData, "certificates")
          .split(/\n\s*\n/)
          .map((c) => c.trim())
          .filter(Boolean),
        email_attribute: optional("email_attribute"),
        name_attribute: optional("name_attribute"),
        groups_attribute: optional("groups_attribute"),
      }
    : {
        protocol: "oidc",
        issuer: text(formData, "issuer"),
        client_id: text(formData, "client_id"),
        scopes: text(formData, "scopes").split(/\s+/).filter(Boolean),
        groups_claim: optional("groups_claim"),
      }
  return {
    name: text(formData, "name"),
    config,
    saml_metadata: saml ? optional("saml_metadata") : undefined,
    client_secret: saml ? "" : text(formData, "client_secret") || undefined,
  }
}

/** Saves the protocol settings; the mapping and enforcement stay. */
export async function saveConnection(
  base: string,
  _state: FormState,
  formData: FormData
) {
  return run(() => control(base, { method: "PUT", body: protocol(formData) }))
}

/** Saves switch, enforcement, provisioning and the mapping. */
export async function saveSettings(
  base: string,
  current: { name: string; config: unknown },
  _state: FormState,
  formData: FormData
) {
  return run(() =>
    control(base, {
      method: "PUT",
      body: {
        ...current,
        enabled: formData.get("enabled") === "on",
        enforcement:
          text(formData, "enforcement") === "sso_only"
            ? "sso_only"
            : "fallback",
        jit: formData.get("jit") === "on",
        default_roles: list(text(formData, "default_roles")),
        group_roles: pairs(text(formData, "group_roles")).map(
          ([group, roles]) => ({ group, roles: list(roles) })
        ),
        attributes: Object.fromEntries(pairs(text(formData, "attributes"))),
      },
    })
  )
}

export async function deleteConnection(base: string, _state: FormState) {
  return run(() => control(base, { method: "DELETE" }))
}

export async function addDomain(
  base: string,
  _state: FormState,
  formData: FormData
) {
  return run(() =>
    control(`${base}/domains`, {
      method: "POST",
      body: { domain: text(formData, "domain") },
    })
  )
}

export async function verifyDomain(
  base: string,
  domain: string,
  _state: FormState
) {
  return run(() =>
    control(`${base}/domains/${encodeURIComponent(domain)}/verify`, {
      method: "POST",
    })
  )
}

export async function removeDomain(
  base: string,
  domain: string,
  _state: FormState
) {
  return run(() =>
    control(`${base}/domains/${encodeURIComponent(domain)}`, {
      method: "DELETE",
    })
  )
}

/** Starts a test sign-in; the link to open is shown once. */
export async function startTest(base: string, _state: FormState) {
  return run(
    () => control<{ link: string }>(`${base}/test`, { method: "POST" }),
    (r) => (r as { link: string }).link
  )
}

export async function createSetupLink(
  base: string,
  _state: FormState,
  formData: FormData
) {
  const hours = Number(text(formData, "hours")) || 72
  return run(
    () =>
      control<{ link: string }>(`${base}/setup-links`, {
        method: "POST",
        body: { hours },
      }),
    (r) => (r as { link: string }).link
  )
}

export async function revokeSetupLink(
  base: string,
  id: string,
  _state: FormState
) {
  return run(() => control(`${base}/setup-links/${id}`, { method: "DELETE" }))
}

export async function createScimToken(
  base: string,
  _state: FormState,
  formData: FormData
) {
  return run(
    () =>
      control<{ token: string }>(`${base}/scim-tokens`, {
        method: "POST",
        body: {
          name: text(formData, "name"),
          days: Number(text(formData, "days")) || undefined,
        },
      }),
    (r) => (r as { token: string }).token
  )
}

export async function revokeScimToken(
  base: string,
  id: string,
  _state: FormState
) {
  return run(() => control(`${base}/scim-tokens/${id}`, { method: "DELETE" }))
}
