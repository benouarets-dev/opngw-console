"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control, controlUpload, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  Branding,
  FormState,
  Realm,
  RealmAttribute,
  RealmAttributeValues,
  RealmClient,
} from "@/lib/types"

// Server Actions for user directories. The control plane validates and authorizes every change.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()
const lines = (formData: FormData, name: string) =>
  text(formData, name).split(/\s+/).filter(Boolean)

async function run<T>(
  tenant: string,
  call: () => Promise<T>,
  secret?: (result: T) => string | null | undefined
): Promise<FormState> {
  let result: T
  try {
    result = await call()
  } catch (error) {
    // An application's manifest took the entry over since the page was loaded.
    if (error instanceof ApiError && error.code === "managed_by_manifest") {
      revalidatePath(`/t/${tenant}/realms`, "layout")
      return { error: (await getT())("realms.managed.conflict") }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realms`, "layout")
  return { ok: true, secret: secret?.(result) ?? undefined }
}

export async function createRealm(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let realm: Realm
  try {
    realm = await control<Realm>(`/tenants/${tenant}/realms`, {
      method: "POST",
      body: {
        name: text(formData, "name"),
        domain: text(formData, "domain"),
        passwords: formData.get("passwords") === "on",
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realms`, "layout")
  redirect(`/t/${tenant}/realms/${realm.id}?tab=settings`)
}

export async function updateRealm(
  tenant: string,
  realm: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}`, {
      method: "PUT",
      body: {
        name: text(formData, "name"),
        audience: text(formData, "audience"),
        passwords: formData.get("passwords") === "on",
        sign_up: formData.get("sign_up") === "on",
        require_mfa: formData.get("require_mfa") === "on",
      },
    })
  )
}

export async function verifyRealmDomain(
  tenant: string,
  realm: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/verify-domain`, {
      method: "POST",
    })
  )
}

export async function createGroup(
  tenant: string,
  realm: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/groups`, {
      method: "POST",
      body: { name: text(formData, "name") },
    })
  )
}

export async function saveProfileAttribute(
  tenant: string,
  realm: string,
  attribute: RealmAttribute | null,
  _state: FormState,
  data: FormData
) {
  const key = attribute?.key ?? text(data, "key")
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/attributes/${encodeURIComponent(key)}`,
      {
        method: "PUT",
        body: {
          label: text(data, "label"),
          kind: attribute?.kind ?? text(data, "kind"),
        },
      }
    )
  )
}

export async function removeProfileAttribute(
  tenant: string,
  realm: string,
  key: string
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/attributes/${encodeURIComponent(key)}`,
      { method: "DELETE" }
    )
  )
}

export async function setProfileAttributes(
  tenant: string,
  realm: string,
  user: string,
  fields: RealmAttribute[],
  _state: FormState,
  data: FormData
) {
  const values: RealmAttributeValues = {}
  for (const field of fields) {
    const value = data.get(field.key)
    if (typeof value !== "string" || value === "") continue
    if (field.kind === "integer") {
      const integer = Number(value)
      if (!Number.isSafeInteger(integer))
        return { error: (await getT())("realms.attribute.invalidInteger") }
      values[field.key] = integer
    } else {
      values[field.key] = field.kind === "boolean" ? value === "true" : value
    }
  }
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}/attributes`, {
      method: "PUT",
      body: values,
    })
  )
}

export async function createRealmProvider(
  tenant: string,
  realm: string,
  _state: FormState,
  data: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/providers`, {
      method: "POST",
      body: {
        name: text(data, "name"),
        issuer: text(data, "issuer"),
        client_id: text(data, "client_id"),
        client_secret: String(data.get("client_secret") ?? "") || undefined,
        sign_up: data.get("sign_up") === "on",
      },
    })
  )
}

export async function removeRealmProvider(
  tenant: string,
  realm: string,
  provider: string
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/providers/${provider}`, {
      method: "DELETE",
    })
  )
}

export async function linkRealmProvider(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState,
  data: FormData
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/users/${user}/providers/${encodeURIComponent(text(data, "provider"))}`,
      {
        method: "PUT",
        body: { subject: String(data.get("subject") ?? "") },
      }
    )
  )
}

export async function unlinkRealmProvider(
  tenant: string,
  realm: string,
  user: string,
  provider: string
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/users/${user}/providers/${provider}`,
      { method: "DELETE" }
    )
  )
}

export async function deleteGroup(
  tenant: string,
  realm: string,
  group: string
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/groups/${encodeURIComponent(group)}`,
      {
        method: "DELETE",
      }
    )
  )
}

export async function setUserGroups(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}/groups`, {
      method: "PUT",
      body: { groups: formData.getAll("groups").map(String) },
    })
  )
}

export async function rotateRealmKey(
  tenant: string,
  realm: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/rotate-key`, {
      method: "POST",
    })
  )
}

export async function deleteRealm(
  tenant: string,
  realm: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/realms/${realm}`, { method: "DELETE" })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realms`, "layout")
  redirect(`/t/${tenant}/realms`)
}

// ---------------------------------------------------------------- applications

const clientInput = (formData: FormData) => ({
  name: text(formData, "name"),
  kind: text(formData, "kind"),
  redirect_uris: lines(formData, "redirect_uris"),
  logout_uris: lines(formData, "logout_uris"),
  scopes: lines(formData, "scopes"),
  home_url: text(formData, "home_url") || null,
  organizations: text(formData, "organizations") || "none",
})

type Created = { client: RealmClient; secret: string | null }

export async function createClient(
  tenant: string,
  realm: string,
  _state: FormState,
  formData: FormData
) {
  return run(
    tenant,
    () =>
      control<Created>(`/tenants/${tenant}/realms/${realm}/clients`, {
        method: "POST",
        body: clientInput(formData),
      }),
    (created) => created.secret
  )
}

export async function updateClient(
  tenant: string,
  realm: string,
  client: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/clients/${client}`, {
      method: "PUT",
      body: clientInput(formData),
    })
  )
}

export async function newClientSecret(
  tenant: string,
  realm: string,
  client: string,
  _state: FormState
) {
  return run(
    tenant,
    () =>
      control<Created>(
        `/tenants/${tenant}/realms/${realm}/clients/${client}/secret`,
        { method: "POST" }
      ),
    (created) => created.secret
  )
}

export async function deleteClient(
  tenant: string,
  realm: string,
  client: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/clients/${client}`, {
      method: "DELETE",
    })
  )
}

// ---------------------------------------------------------------- people

export async function inviteToRealm(
  tenant: string,
  realm: string,
  organization: string | null,
  _state: FormState,
  formData: FormData
) {
  return run(
    tenant,
    () =>
      control<{ link: string; mailed: boolean }>(
        `/tenants/${tenant}/realms/${realm}/invitations`,
        {
          method: "POST",
          body: {
            email: text(formData, "email"),
            client_id: text(formData, "client_id") || null,
            organization_id: organization,
            roles: formData.getAll("roles").map(String),
            language: text(formData, "language"),
            mail: formData.get("show") !== "on",
          },
        }
      ),
    (created) => (created.mailed ? null : created.link)
  )
}

export async function withdrawInvitation(
  tenant: string,
  realm: string,
  email: string,
  organization: string | null,
  _state: FormState
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/invitations/${encodeURIComponent(email)}${organization ? `?organization_id=${organization}` : ""}`,
      { method: "DELETE" }
    )
  )
}

export async function setRealmUserDisabled(
  tenant: string,
  realm: string,
  user: string,
  name: string,
  disabled: boolean,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}`, {
      method: "PUT",
      body: { display_name: name, disabled },
    })
  )
}

export async function signOutRealmUser(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}/sign-out`, {
      method: "POST",
    })
  )
}

/** Link to regain access: by mail if possible, else shown once. */
export async function recoverRealmUser(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState,
  formData: FormData
) {
  return run(
    tenant,
    () =>
      control<{ link: string | null }>(
        `/tenants/${tenant}/realms/${realm}/users/${user}/recovery`,
        {
          method: "POST",
          body: {
            language: text(formData, "language"),
            show: formData.get("show") === "on",
          },
        }
      ),
    (created) => created.link
  )
}

/** Everything stored about a person, as a file (GDPR Art. 15). */
export async function exportRealmUser(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState
): Promise<FormState> {
  try {
    const data = await control<unknown>(
      `/tenants/${tenant}/realms/${realm}/users/${user}/export`
    )
    return {
      ok: true,
      download: {
        name: `person-${user}.json`,
        type: "application/json",
        base64: Buffer.from(JSON.stringify(data, null, 2)).toString("base64"),
      },
    }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}

export async function removeRealmUserTotp(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}/totp`, {
      method: "DELETE",
    })
  )
}

export async function deleteRealmUser(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}`, {
      method: "DELETE",
    })
  )
}

// ---------------------------------------------------------------- organizations and roles

const roleInput = (formData: FormData) => ({
  name: text(formData, "name"),
  description: text(formData, "description"),
  kind: text(formData, "kind"),
  permissions: lines(formData, "permissions"),
  manage_members: formData.get("manage_members") === "on",
})

/** Creates a role, or changes the one with the id. */
export async function saveRole(
  tenant: string,
  realm: string,
  role: string | null,
  _state: FormState,
  formData: FormData
) {
  const base = `/tenants/${tenant}/realms/${realm}/roles`
  return run(tenant, () =>
    control(role ? `${base}/${role}` : base, {
      method: role ? "PUT" : "POST",
      body: roleInput(formData),
    })
  )
}

export async function deleteRole(
  tenant: string,
  realm: string,
  role: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/roles/${role}`, {
      method: "DELETE",
    })
  )
}

/** Roles a person has everywhere in the directory. */
export async function setUserRoles(
  tenant: string,
  realm: string,
  user: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(`/tenants/${tenant}/realms/${realm}/users/${user}/roles`, {
      method: "PUT",
      body: { roles: formData.getAll("roles").map(String) },
    })
  )
}

export async function createOrganization(
  tenant: string,
  realm: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let organization: { id: string }
  try {
    organization = await control<{ id: string }>(
      `/tenants/${tenant}/realms/${realm}/organizations`,
      { method: "POST", body: { name: text(formData, "name") } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realms`, "layout")
  redirect(`/t/${tenant}/realms/${realm}/organizations/${organization.id}`)
}

export async function updateOrganization(
  tenant: string,
  realm: string,
  organization: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/organizations/${organization}`,
      {
        method: "PUT",
        body: {
          name: text(formData, "name"),
          disabled: formData.get("disabled") === "on",
        },
      }
    )
  )
}

export async function deleteOrganization(
  tenant: string,
  realm: string,
  organization: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/realms/${realm}/organizations/${organization}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/realms`, "layout")
  redirect(`/t/${tenant}/realms/${realm}?tab=organizations`)
}

export async function setMember(
  tenant: string,
  realm: string,
  organization: string,
  user: string,
  _state: FormState,
  formData: FormData
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/organizations/${organization}/members/${user}`,
      {
        method: "PUT",
        body: { roles: formData.getAll("roles").map(String) },
      }
    )
  )
}

export async function removeMember(
  tenant: string,
  realm: string,
  organization: string,
  user: string,
  _state: FormState
) {
  return run(tenant, () =>
    control(
      `/tenants/${tenant}/realms/${realm}/organizations/${organization}/members/${user}`,
      { method: "DELETE" }
    )
  )
}

// ---------------------------------------------------------------- look

/** Settings and pictures of the sign-in pages, of the directory or of one application. */
export async function saveBranding(
  tenant: string,
  realm: string,
  client: string | null,
  _state: FormState,
  formData: FormData
) {
  const optional = (name: string) => text(formData, name) || undefined
  // A color input always has a value; the checkbox says whether it counts.
  const color = (name: string) =>
    formData.get(`${name}_on`) === "on" ? optional(name) : undefined
  const radius = text(formData, "radius")
  const branding: Branding = {
    title: optional("title"),
    primary: color("primary"),
    primary_dark: color("primary_dark"),
    background: color("background"),
    background_dark: color("background_dark"),
    radius: radius === "" ? undefined : Number(radius),
    layout: optional("layout") as Branding["layout"],
    theme: optional("theme") as Branding["theme"],
    texts: Object.fromEntries(
      ["en", "de"].map((language) => [
        language,
        {
          heading: optional(`heading_${language}`),
          text: optional(`text_${language}`),
        },
      ])
    ),
    links: {
      imprint: optional("imprint"),
      privacy: optional("privacy"),
      terms: optional("terms"),
      support: optional("support"),
    },
  }
  const base = `/tenants/${tenant}/realms/${realm}`
  const owner = client ?? realm
  return run(tenant, async () => {
    await control(
      client ? `${base}/clients/${client}/branding` : `${base}/branding`,
      {
        method: "PUT",
        body: branding,
      }
    )
    for (const kind of ["logo", "logo_dark", "background", "favicon"]) {
      const file = formData.get(`${kind}_file`)
      if (file instanceof File && file.size > 0)
        await controlUpload(
          `${base}/assets/${owner}/${kind}`,
          await file.arrayBuffer()
        )
      else if (formData.get(`${kind}_remove`) === "on")
        await control(`${base}/assets/${owner}/${kind}`, { method: "DELETE" })
    }
  })
}
