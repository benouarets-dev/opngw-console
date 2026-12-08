"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { realtimeFailure } from "@/lib/realtime-changes"
import type { Application, FormState, RepositoryDetection } from "@/lib/types"
import {
  isHost,
  normalizeHost,
  translateChecked,
  workersProject,
} from "@/lib/wrangler"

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
  // `sqlite` (the default), `postgres` or `none` (opngw ADR-0083 addendum). The default is left
  // out: control planes before the addendum reject the unknown field.
  const database = text(formData, "database")
  return created(tenant, {
    starter: {
      name: text(formData, "name"),
      kind: text(formData, "kind"),
      preset: preset || null,
      ...(database && database !== "sqlite" ? { database } : {}),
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
    // A Workers project whose Wrangler file has errors (opngw ADR-0122 §1): the message lists
    // them; the deploy page shows them with their docs.
    if (error instanceof ApiError && error.code === "wrangler_unsupported") {
      const t = await getT()
      return { error: `${t("wrangler.blockedDeploy")} ${error.message}` }
    }
    // Realtime changes on a runner without `query-claims` (opngw ADR-0170 §6).
    if (error instanceof ApiError && error.code === "runner_outdated") {
      return { error: realtimeFailure(error, "deploy", await getT()) }
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/**
 * Deploys an earlier deployment again. `deployment` is a rollback to exactly what it deployed
 * (images, opngw.yaml, OpenAPI documents, commit); `current` keeps its images with the current
 * opngw.yaml. Databases, data, secrets and variables are never rolled back.
 */
export async function redeploy(
  tenant: string,
  id: string,
  deployment: string,
  source: "deployment" | "current",
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/deployments/${deployment}/redeploy`,
      source === "current"
        ? { method: "POST", body: { source: "current" } }
        : { method: "POST" }
    )
  } catch (error) {
    // The repository is read only for `current`; a rollback does not need it.
    if (
      error instanceof ApiError &&
      (error.code === "reference_not_found" ||
        error.code === "repository_unreachable")
    ) {
      const t = await getT()
      return {
        error: t(
          error.code === "reference_not_found"
            ? "apps.redeployReferenceNotFound"
            : "apps.redeployRepositoryUnreachable"
        ),
      }
    }
    if (error instanceof ApiError && error.code === "runner_outdated") {
      return { error: realtimeFailure(error, "deploy", await getT()) }
    }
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
  // The route of a Workers project whose Wrangler file has no `routes` (opngw ADR-0122).
  const host = normalizeHost(text(formData, "host"))
  if (host && !isHost(host)) {
    return { error: (await getT())("wrangler.hostInvalid") }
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
          ...(host ? { host } : {}),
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
    // Without an opngw.yaml the framework is detected and offered as a preset instead; a
    // Wrangler file with errors (opngw ADR-0122) shows its diagnostics there.
    if (
      error instanceof ApiError &&
      (error.code === "no_manifest" || error.code === "wrangler_unsupported")
    ) {
      redirect(
        `/t/${tenant}/applications/new/preset?${repositoryQuery(formData)}`
      )
    }
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications`, "layout")
  redirect(`/t/${tenant}/applications/${created.id}`)
}

/**
 * Translates a Workers project again with the host typed on the preset page (the page reads it from
 * the URL); an empty host is kept so the page does not suggest one again.
 */
export async function checkWranglerHost(tenant: string, formData: FormData) {
  redirect(`/t/${tenant}/applications/new/preset?${repositoryQuery(formData)}`)
}

/** The repository fields of an import as URL parameters (never the token). */
function repositoryQuery(formData: FormData): URLSearchParams {
  const query = new URLSearchParams({
    repository: text(formData, "repository"),
    branch: text(formData, "branch") || "main",
    path: text(formData, "path").replace(/^\.$/, ""),
  })
  if (text(formData, "installation")) {
    query.set("installation", text(formData, "installation"))
    query.set("auto_deploy", formData.get("auto_deploy") === "on" ? "1" : "0")
  }
  if (formData.has("host")) query.set("host", text(formData, "host"))
  return query
}

/** What a repository holds: an opngw.yaml or a recognized framework (ADR-0100). */
async function detectRepository(
  tenant: string,
  repository: { repository: string; branch: string; path: string },
  installation: number | null
): Promise<RepositoryDetection> {
  return control<RepositoryDetection>(
    `/tenants/${tenant}/applications/detect`,
    {
      method: "POST",
      body: {
        ...repository,
        ...(installation !== null ? { installation_id: installation } : {}),
      },
    }
  )
}

/**
 * Creates an application from the starter manifest of the detected framework and connects the
 * repository (no opngw.yaml there). The starter is detected again here rather than taken from the
 * form. A Workers project (a Wrangler file, opngw ADR-0122) is created from its translation and
 * refused while the translation has errors.
 */
export async function createWithPreset(
  tenant: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const repository = {
    repository: text(formData, "repository"),
    branch: text(formData, "branch") || "main",
    path: text(formData, "path").replace(/^\.$/, ""),
  }
  const installation = text(formData, "installation")
    ? Number(text(formData, "installation"))
    : null
  const token = String(formData.get("token") ?? "")
  const host = normalizeHost(text(formData, "host"))
  if (host && !isHost(host)) {
    return { error: (await getT())("wrangler.hostInvalid") }
  }
  let created: Application
  try {
    const [detected, checked] = await Promise.all([
      detectRepository(tenant, repository, installation),
      translateChecked(tenant, { ...repository, installation, token, host }),
    ])
    if (checked.error) return { error: checked.error }
    const translation = checked.translation
    // opngw.yaml wins over a Wrangler file (ADR-0122 §1).
    const workers = detected.manifest ? null : workersProject(translation)
    if (workers && !workers.ok) {
      return { error: (await getT())("wrangler.blockedCreate") }
    }
    const manifest = workers?.manifest ?? detected.starter
    if (!manifest) {
      return { error: (await getT())("appPreset.none") }
    }
    created = await control<Application>(`/tenants/${tenant}/applications`, {
      method: "POST",
      body: { manifest },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications`, "layout")
  let connected = true
  try {
    await control(`/tenants/${tenant}/applications/${created.id}/source`, {
      method: "PUT",
      body: {
        ...repository,
        ...(token ? { token } : {}),
        ...(installation !== null
          ? {
              installation_id: installation,
              auto_deploy: formData.get("auto_deploy") === "on",
            }
          : {}),
      },
    })
  } catch {
    // The application exists; its settings connect the repository again.
    connected = false
  }
  redirect(
    connected
      ? `/t/${tenant}/applications/${created.id}`
      : `/t/${tenant}/applications/${created.id}?tab=settings#repository`
  )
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
/** Trusts GitHub Actions' ID tokens whose `sub` matches the pattern (opngw ADR-0113). */
export async function addGithubTrust(
  tenant: string,
  id: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const environments = text(formData, "environments")
    .split(/[\s,]+/)
    .filter(Boolean)
  try {
    await control(`/tenants/${tenant}/applications/${id}/github-trust`, {
      method: "POST",
      body: { subject: text(formData, "subject"), environments },
    })
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Removes a trust rule; its deploy tokens stop working at once. */
export async function deleteGithubTrust(
  tenant: string,
  id: string,
  rule: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/github-trust/${rule}`,
      { method: "DELETE" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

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

/**
 * Binds an environment to a DNS provider and zone (opngw ADR-0168 §3): its route hosts are
 * published there after every deployment; the live deployment's hosts right away.
 */
export async function setDnsBinding(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  const provider = text(formData, "provider")
  const zone = text(formData, "zone")
  if (!provider || !zone) {
    return { error: (await getT())("appDns.required") }
  }
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}`,
      { method: "PATCH", body: { dns: { provider, zone } } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Removes an environment's DNS binding; opngw deletes the records it wrote for it. */
export async function removeDnsBinding(
  tenant: string,
  id: string,
  environment: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}`,
      { method: "PATCH", body: { dns: null } }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}

/** Publishes a live deployment's hosts in DNS again and waits for the result. */
export async function syncDeploymentDns(
  tenant: string,
  id: string,
  deployment: string,
  _state: FormState
): Promise<FormState> {
  try {
    await control(
      `/tenants/${tenant}/applications/${id}/deployments/${deployment}/dns-sync`,
      { method: "POST" }
    )
  } catch (error) {
    return { error: errorMessage(error) }
  }
  revalidatePath(`/t/${tenant}/applications/${id}`)
  return { ok: true }
}
