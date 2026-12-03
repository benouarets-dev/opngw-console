"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { Application, FormState } from "@/lib/types"

// Server Actions for hosted applications. The control plane validates the manifest and authorizes
// every change.

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

async function created(tenant: string, body: unknown): Promise<FormState> {
  let app: Application
  try {
    app = await control<Application>(`/tenants/${tenant}/applications`, {
      method: "POST",
      body,
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications`, "layout")
  redirect(`/t/${tenant}/applications/${app.id}`)
}

export async function createApplication(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const preset = text(formData, "preset")
  return created(tenant, {
    starter: {
      name: text(formData, "name"),
      kind: text(formData, "kind"),
      preset: preset || null,
    },
  })
}

export async function importApplication(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  // The manifest keeps its whitespace so positions in problems match the file.
  return created(tenant, { manifest: String(formData.get("manifest") ?? "") })
}

export async function updateManifest(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/applications/${id}`, {
      method: "PUT",
      body: { manifest: String(formData.get("manifest") ?? "") },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications`, "layout")
  return { ok: true }
}

export async function deleteApplication(
  tenant: string,
  id: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/applications/${id}`, {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications`, "layout")
  redirect(`/t/${tenant}/applications`)
}

export async function setSecret(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const environment = encodeURIComponent(text(formData, "environment"))
  const name = encodeURIComponent(text(formData, "name"))
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/secrets/${environment}/${name}`,
      // The value keeps its whitespace; only the form field is trimmed by the browser.
      { method: "PUT", body: { value: String(formData.get("value") ?? "") } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

export async function deleteSecret(
  tenant: string,
  id: string,
  environment: string,
  name: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/secrets/${encodeURIComponent(environment)}/${encodeURIComponent(name)}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

export async function deploy(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const images: Record<string, string> = {}
  for (const [key, value] of formData.entries()) {
    const image = String(value).trim()
    if (key.startsWith("image.") && image) images[key.slice(6)] = image
  }
  try {
    await control(`/tenants/${tenant}/applications/${id}/deployments`, {
      method: "POST",
      body: { environment: text(formData, "environment"), images },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

export async function redeploy(
  tenant: string,
  id: string,
  deployment: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/deployments/${deployment}/redeploy`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Saves the inputs of one environment: `secret.<name>` and `variable.<name>` fields. */
export async function saveInputs(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const env = encodeURIComponent(environment)
  try {
    for (const [key, raw] of formData.entries()) {
      const value = String(raw)
      if (!value) continue
      const [kind, ...rest] = key.split(".")
      const name = encodeURIComponent(rest.join("."))
      if (kind === "secret") {
        await control(
          `/tenants/${tenant}/applications/${id}/secrets/${env}/${name}`,
          {
            method: "PUT",
            body: { value },
          }
        )
      } else if (kind === "variable") {
        await control(
          `/tenants/${tenant}/applications/${id}/variables/${env}/${name}`,
          {
            method: "PUT",
            body: { value },
          }
        )
      }
    }
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Creates an application from a GitHub repository (its opngw.yaml) and connects it. */
export async function importRepository(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  // From the picker: "<installation> <url> <default branch>".
  const [pickedInstallation, pickedRepository, pickedBranch] = text(
    formData,
    "pick"
  ).split(" ")
  if (pickedRepository) {
    formData.set("repository", pickedRepository)
    formData.set("installation", pickedInstallation)
    if (!text(formData, "branch")) formData.set("branch", pickedBranch)
  }
  let created: { id: string }
  try {
    created = await control<{ id: string }>(
      `/tenants/${tenant}/applications/import`,
      {
        method: "POST",
        body: {
          repository: text(formData, "repository"),
          branch: text(formData, "branch") || "main",
          path: text(formData, "path").replace(/^\.$/, ""),
          token: String(formData.get("token") ?? ""),
          ...(text(formData, "installation")
            ? {
                installation_id: Number(text(formData, "installation")),
                auto_deploy: formData.get("auto_deploy") === "on",
              }
            : {}),
        },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications`, "layout")
  redirect(`/t/${tenant}/applications/${created.id}`)
}

/** Connects or changes the repository; an empty token keeps the stored one. */
export async function setSource(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const token = String(formData.get("token") ?? "")
  try {
    await control(`/tenants/${tenant}/applications/${id}/source`, {
      method: "PUT",
      body: {
        repository: text(formData, "repository"),
        branch: text(formData, "branch") || "main",
        path: text(formData, "path").replace(/^\.$/, ""),
        ...(token ? { token } : {}),
      },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Restores a PostgreSQL resource to a point in time (UTC) and rolls the environment out again. */
/** Chooses the user directory (and optionally an existing client) of a sign-in resource. */
export async function chooseSignIn(
  tenant: string,
  id: string,
  resource: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const environment = String(formData.get("environment") ?? "")
  // "<directory>" (a new client) or "<directory>/<client>".
  const [directory, client] = String(formData.get("choice") ?? "").split("/")
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/sign-in/${encodeURIComponent(environment)}/${encodeURIComponent(resource)}`,
      {
        method: "PUT",
        body: { directory, ...(client ? { client } : {}) },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

export async function restorePostgres(
  tenant: string,
  id: string,
  resource: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const environment = String(formData.get("environment") ?? "")
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/postgres/${encodeURIComponent(environment)}/${encodeURIComponent(resource)}/restore`,
      {
        method: "POST",
        body: { at: `${String(formData.get("at") ?? "")}:00Z` },
      }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Removes the preview of a pull request (ADR-0100). */
export async function removePreview(
  tenant: string,
  id: string,
  number: number,
  _state: FormState
): Promise<FormState> {
  try {
    await control(`/tenants/${tenant}/applications/${id}/previews/${number}`, {
      method: "DELETE",
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/**
 * Overrides the replicas of a component in an environment (ADR-0082); without a `replicas` field
 * the manifest's value applies again. The live version changes right away.
 */
export async function setReplicas(
  tenant: string,
  id: string,
  environment: string,
  component: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  let replicas: number | null = null
  if (formData.has("replicas")) {
    const value = text(formData, "replicas")
    replicas = value === "" ? Number.NaN : Number(value)
    if (!Number.isInteger(replicas) || replicas < 0 || replicas > 100) {
      return { error: (await getT())("appEnvs.replicasInvalid") }
    }
  }
  try {
    await control(`/tenants/${tenant}/applications/${id}/replicas`, {
      method: "PUT",
      body: { environment, component, replicas },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}
