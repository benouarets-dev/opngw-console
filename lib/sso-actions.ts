"use server"

import { revalidatePath } from "next/cache"

import { control, errorMessage } from "@/lib/control"
import type { FormState, GroupRole, TenantRole } from "@/lib/types"

// Server Actions for identity providers; `base` is `/platform` or `/tenants/<id>`.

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

export async function saveIdp(
  base: string,
  _state: FormState,
  formData: FormData
) {
  const secret = text(formData, "client_secret")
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
  return run(() =>
    control(`${base}/idp`, {
      method: "PUT",
      body: {
        name: text(formData, "name"),
        config,
        saml_metadata: saml ? optional("saml_metadata") : undefined,
        client_secret: saml ? "" : secret || undefined,
        enforce_new: formData.get("enforce_new") === "on",
      },
    })
  )
}

export async function deleteIdp(base: string, _state: FormState) {
  return run(() => control(`${base}/idp`, { method: "DELETE" }))
}

export async function bindAll(base: string, _state: FormState) {
  return run(
    () =>
      control<{ bound: number; conflicts: string[] }>(`${base}/idp/bind`, {
        method: "POST",
        body: { all: true },
      }),
    (r) => {
      const { conflicts } = r as { conflicts: string[] }
      return conflicts.length
        ? `Already bound to another identity provider: ${conflicts.join(", ")}`
        : undefined
    }
  )
}

export async function bindUser(base: string, user: string, _state: FormState) {
  return run(() =>
    control(`${base}/idp/bind`, { method: "POST", body: { user_id: user } })
  )
}

export async function unbindUser(
  base: string,
  user: string,
  _state: FormState
) {
  return run(() =>
    control(`${base}/idp/bindings/${user}`, { method: "DELETE" })
  )
}

/** Changes the group mapping of a tenant as it is now (not as the page showed it). */
async function changeGroups(
  base: string,
  change: (roles: GroupRole[]) => GroupRole[]
) {
  return run(async () => {
    const roles = await control<GroupRole[]>(`${base}/idp/groups`)
    return control(`${base}/idp/groups`, {
      method: "PUT",
      body: change(roles),
    })
  })
}

export async function addGroupRole(
  base: string,
  _state: FormState,
  formData: FormData
) {
  const group = text(formData, "group")
  const role = text(formData, "role") as TenantRole
  return changeGroups(base, (roles) => [...roles, { group, role }])
}

export async function moveGroupRoleUp(
  base: string,
  group: string,
  _state: FormState
) {
  return changeGroups(base, (roles) => {
    const at = roles.findIndex((r) => r.group === group)
    if (at < 1) return roles
    const moved = [...roles]
    ;[moved[at - 1], moved[at]] = [moved[at], moved[at - 1]]
    return moved
  })
}

export async function removeGroupRole(
  base: string,
  group: string,
  _state: FormState
) {
  return changeGroups(base, (roles) => roles.filter((r) => r.group !== group))
}

export async function createScimToken(
  base: string,
  _state: FormState,
  formData: FormData
) {
  return run(
    () =>
      control<{ secret: string }>(`${base}/idp/scim/tokens`, {
        method: "POST",
        body: {
          name: text(formData, "name"),
          expires_in_days: Number(text(formData, "expires_in_days")),
        },
      }),
    (r) => (r as { secret: string }).secret
  )
}

export async function revokeScimToken(
  base: string,
  id: string,
  _state: FormState
) {
  return run(() =>
    control(`${base}/idp/scim/tokens/${id}`, { method: "DELETE" })
  )
}
