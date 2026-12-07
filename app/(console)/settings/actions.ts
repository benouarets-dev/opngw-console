"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, clearSession, control, errorMessage } from "@/lib/control"
import type { Ceremony, DeletionBlocker, FormState } from "@/lib/types"

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

async function run(call: () => Promise<unknown>): Promise<FormState> {
  try {
    await call()
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function passkeyStart(formData: FormData) {
  try {
    const ceremony = await control<Ceremony>("/me/passkeys/start", {
      method: "POST",
      body: { name: text(formData, "name") },
    })
    return { ok: true as const, ceremony }
  } catch (error) {
    return { ok: false as const, error: errorMessage(error) }
  }
}

export async function passkeyFinish(ceremonyId: string, credential: unknown) {
  return run(() =>
    control("/me/passkeys/finish", {
      method: "POST",
      body: { ceremony_id: ceremonyId, credential },
    })
  )
}

export async function removePasskey(id: string, _state: FormState) {
  return run(() => control(`/me/passkeys/${id}`, { method: "DELETE" }))
}

export async function createTenant(_state: FormState, formData: FormData) {
  const org = text(formData, "organization")
  return run(() =>
    control(`/organizations/${org}/tenants`, {
      method: "POST",
      body: { name: text(formData, "name"), slug: text(formData, "slug") },
    })
  )
}

export async function invite(
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const org = text(formData, "organization")
  const tenant = text(formData, "tenant_id")
  try {
    const created = await control<{ url: string }>(
      `/organizations/${org}/invitations`,
      {
        method: "POST",
        body: {
          email: text(formData, "email"),
          org_role: text(formData, "org_role"),
          tenant_id: tenant || null,
          tenant_role: tenant ? text(formData, "tenant_role") : null,
        },
      }
    )
    revalidatePath("/settings")
    return { ok: true, secret: created.url }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function removeMember(
  org: string,
  user: string,
  _state: FormState
) {
  return run(() =>
    control(`/organizations/${org}/members/${user}`, { method: "DELETE" })
  )
}

export async function generateRecoveryCodes(
  _state: FormState
): Promise<FormState> {
  try {
    const { codes } = await control<{ codes: string[] }>("/me/recovery-codes", {
      method: "POST",
    })
    revalidatePath("/settings")
    return { ok: true, secret: codes.join("\n") }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function revokeSession(id: string, _state: FormState) {
  return run(() => control(`/account/sessions/${id}`, { method: "DELETE" }))
}

export async function createToken(_state: FormState, formData: FormData) {
  try {
    const created = await control<{ secret: string }>("/me/tokens", {
      method: "POST",
      body: {
        name: text(formData, "name"),
        tenant_id: text(formData, "tenant_id"),
        scopes: formData.getAll("scopes").map(String),
        expires_in_days: Number(text(formData, "expires_in_days")),
      },
    })
    revalidatePath("/settings/tokens")
    return { ok: true, secret: created.secret }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function revokeToken(id: string, _state: FormState) {
  return run(() => control(`/me/tokens/${id}`, { method: "DELETE" }))
}

/** Ends a login of the command line tool or docker (ADR-0077, ADR-0089). */
export async function revokeRegistryLogin(id: string, _state: FormState) {
  return run(() => control(`/me/registry-logins/${id}`, { method: "DELETE" }))
}

export async function setOrgRole(
  org: string,
  user: string,
  _state: FormState,
  formData: FormData
) {
  return run(() =>
    control(`/organizations/${org}/members/${user}`, {
      method: "PUT",
      body: { role: text(formData, "role") },
    })
  )
}

/**
 * Sets a member's role in each of `tenants` from the form (`tenant:<id>`, empty = no access);
 * only tenants whose role changes are called.
 */
export async function setTenantAccess(
  user: string,
  tenants: { id: string; role: string | null }[],
  _state: FormState,
  formData: FormData
) {
  return run(async () => {
    for (const tenant of tenants) {
      const role = text(formData, `tenant:${tenant.id}`)
      if (role === (tenant.role ?? "")) continue
      await control(
        `/tenants/${tenant.id}/members/${user}`,
        role ? { method: "PUT", body: { role } } : { method: "DELETE" }
      )
    }
  })
}

export async function addTenantMember(
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(() =>
    control(`/tenants/${tenant}/members/${text(formData, "user")}`, {
      method: "PUT",
      body: { role: text(formData, "role") },
    })
  )
}

export async function setTenantRole(
  tenant: string,
  user: string,
  _state: FormState,
  formData: FormData
) {
  return run(() =>
    control(`/tenants/${tenant}/members/${user}`, {
      method: "PUT",
      body: { role: text(formData, "role") },
    })
  )
}

export async function removeTenantMember(
  tenant: string,
  user: string,
  _state: FormState
) {
  return run(() =>
    control(`/tenants/${tenant}/members/${user}`, { method: "DELETE" })
  )
}

/** Everything stored about the signed-in account as a JSON download (GDPR Art. 15). */
export async function exportMyData(_state: FormState): Promise<FormState> {
  try {
    const data = await control<unknown>("/me/export")
    return {
      ok: true,
      download: {
        name: "opngw-account.json",
        type: "application/json",
        base64: Buffer.from(JSON.stringify(data, null, 2)).toString("base64"),
      },
    }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

/** Erases the signed-in account (GDPR Art. 17) after the e-mail address was repeated. */
export async function eraseAccount(
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await control("/me", {
      method: "DELETE",
      body: { email: text(formData, "email") },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  await clearSession()
  redirect("/login")
}

/** Pins a tenant to a data region (once; ADR-0042). */
export async function setTenantRegion(
  org: string,
  tenant: string,
  _state: FormState,
  formData: FormData
) {
  return run(() =>
    control(`/organizations/${org}/tenants/${tenant}/region`, {
      method: "PUT",
      body: { region: text(formData, "region") },
    })
  )
}

/** Adds a domain to an organization; it counts once its TXT record is found. */
export async function addDomain(_state: FormState, formData: FormData) {
  return run(() =>
    control(`/organizations/${text(formData, "organization")}/domains`, {
      method: "POST",
      body: { domain: text(formData, "domain") },
    })
  )
}

/** Looks for the domain's TXT record. */
export async function verifyDomain(
  org: string,
  domain: string,
  _state: FormState
) {
  return run(() =>
    control(
      `/organizations/${org}/domains/${encodeURIComponent(domain)}/verify`,
      { method: "POST" }
    )
  )
}

/** Sets the home tenant of a verified domain (just-in-time members). */
export async function setDomainHome(
  org: string,
  domain: string,
  _state: FormState,
  formData: FormData
) {
  const tenant = text(formData, "tenant_id")
  return run(() =>
    control(
      `/organizations/${org}/domains/${encodeURIComponent(domain)}/home`,
      {
        method: "PUT",
        body: tenant
          ? { tenant_id: tenant, role: text(formData, "role") }
          : { tenant_id: null },
      }
    )
  )
}

/** Removes a domain. */
export async function removeDomain(
  org: string,
  domain: string,
  _state: FormState
) {
  return run(() =>
    control(`/organizations/${org}/domains/${encodeURIComponent(domain)}`, {
      method: "DELETE",
    })
  )
}

/** The result of deleting an organization: an error, with the current blockers on a 409. */
export interface DeleteOrganizationState {
  error?: string
  blockers?: DeletionBlocker[]
}

/**
 * Deletes an organization (owners only): `confirm` is the typed slug, `cascade` also removes
 * all its resources. Leads to the start page, which picks another organization's tenant.
 */
export async function deleteOrganization(
  org: string,
  _state: DeleteOrganizationState,
  formData: FormData
): Promise<DeleteOrganizationState> {
  try {
    await control(`/organizations/${encodeURIComponent(org)}`, {
      method: "DELETE",
      body: {
        confirm: text(formData, "confirm"),
        cascade: text(formData, "cascade") === "true",
      },
    })
  } catch (error) {
    const blockers =
      error instanceof ApiError && Array.isArray(error.diagnostics?.blockers)
        ? (error.diagnostics.blockers as DeletionBlocker[])
        : undefined
    return { error: errorMessage(error), blockers }
  }
  revalidatePath("/", "layout")
  redirect("/")
}

/** A pairing code of the console's QR code, rendered as an SVG data URL (opngw ADR-0163 §2). */
export type Pairing =
  | { ok: true; id: string; url: string; qr: string; expiresAt: string }
  | { ok: false; error: string }

export async function createPairing(
  client: "app" | "authenticator"
): Promise<Pairing> {
  try {
    const answer = await control<{
      id: string
      url: string
      expires_at: string
    }>("/me/app-pairings", { method: "POST", body: { client } })
    const { toString } = await import("qrcode")
    const svg = await toString(answer.url, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
    })
    return {
      ok: true,
      id: answer.id,
      url: answer.url,
      qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
      expiresAt: answer.expires_at,
    }
  } catch (error) {
    return { ok: false, error: errorMessage(error) }
  }
}

/** Where a pairing stands after the scan (opngw ADR-0163 addendum "confirmed pairing"). */
export interface PairingStatus {
  status: "waiting" | "scanned" | "active" | "rejected" | "expired"
  number: number | null
  device_name: string | null
  expires_at: string
}

/** Follows a pairing of the console's QR code; `null` when it cannot be read. */
export async function pairingStatus(id: string): Promise<PairingStatus | null> {
  try {
    return await control<PairingStatus>(
      `/me/app-pairings/${encodeURIComponent(id)}`
    )
  } catch {
    return null
  }
}

/** Removes a device of the person: its app session and push registration end. */
export async function removeDevice(id: string, _state: FormState) {
  return run(() =>
    control(`/me/app-devices/${encodeURIComponent(id)}`, { method: "DELETE" })
  )
}
