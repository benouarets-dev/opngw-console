import "server-only"

import { ApiError, control, errorMessage, load } from "@/lib/control"
import type {
  ApplicationSource,
  OrgDomain,
  RepositoryDetection,
  WranglerTranslation,
} from "@/lib/types"

// Workers projects (opngw ADR-0122): a repository without an opngw.yaml but with a Wrangler
// configuration is translated by the control plane. The console only shows the dry run.

/** A repository to translate, as the import and the source settings name it. */
export interface WranglerRepository {
  /** `owner/name` or a GitHub URL. */
  repository: string
  branch: string
  path: string
  installation?: number | null
  token?: string
  /** The host the worker gets when the configuration has no `routes`. */
  host?: string
}

/** `owner/name` of a GitHub URL (`https://github.com/acme/shop(.git)`); anything else unchanged. */
function ownerName(repository: string): string {
  return repository
    .trim()
    .replace(/^https?:\/\/github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/+$/, "")
}

/** The `pattern` of a host input: DNS labels joined by dots, at least two of them. */
export const HOST_PATTERN =
  "[A-Za-z0-9]([A-Za-z0-9\\-]*[A-Za-z0-9])?(\\.[A-Za-z0-9]([A-Za-z0-9\\-]*[A-Za-z0-9])?)+"

const HOST = new RegExp(`^(?:${HOST_PATTERN})$`)

/** A host as typed, lower case, without a scheme, path or trailing dot (`https://Web.Example.com/` → `web.example.com`). */
export function normalizeHost(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "")
}

/** Whether a normalized host is a valid host name (the control plane checks it again). */
export function isHost(host: string): boolean {
  return host.length <= 253 && HOST.test(host)
}

/** Whether the translation warns that the worker has no route (no `routes` and no host given). */
export function hasNoRoute(translation: WranglerTranslation): boolean {
  return translation.diagnostics.some((d) => d.code === "no_route")
}

/**
 * The host suggested for a worker without routes: `<application>.<domain>` with the first verified
 * domain of the organization that belongs to the tenant, or empty when the console knows none.
 */
export async function suggestedHost(
  organization: string,
  tenant: string,
  translation: WranglerTranslation
): Promise<string> {
  const name = /^name:\s*["']?([a-z0-9][a-z0-9-]*)/m.exec(
    translation.manifest ?? ""
  )?.[1]
  if (!name) return ""
  const domains = await load<OrgDomain[]>(
    `/organizations/${organization}/domains`
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) throw error
    return [] as OrgDomain[]
  })
  const domain = domains
    .filter((d) => d.tenant_id === tenant && d.verified_at)
    .map((d) => d.domain)
    .sort()[0]
  return domain ? `${name}.${domain}` : ""
}

/**
 * The dry run of the repository's Wrangler configuration, or null when it is not available: a
 * control plane without the endpoint (404, 501), a repository it cannot read (502) or a request it
 * refuses (400). Null never blocks anything; a signed-out session still leads to the login.
 */
export async function translateRepository(
  tenant: string,
  repo: WranglerRepository
): Promise<WranglerTranslation | null> {
  return (await translateChecked(tenant, repo)).translation
}

/**
 * The dry run like `translateRepository`, with the reason when a given host is refused: a
 * malformed host (400) or a reserved domain (403 `reserved_domain`, opngw ADR-0113).
 */
export async function translateChecked(
  tenant: string,
  repo: WranglerRepository
): Promise<{ translation: WranglerTranslation | null; error: string | null }> {
  try {
    const translation = await control<WranglerTranslation>(
      `/tenants/${tenant}/applications/translate`,
      {
        method: "POST",
        body: {
          repository: ownerName(repo.repository),
          branch: repo.branch || "main",
          ...(repo.path ? { path: repo.path } : {}),
          ...(repo.installation != null
            ? { installation_id: repo.installation }
            : {}),
          ...(repo.token ? { token: repo.token } : {}),
          ...(repo.host ? { host: repo.host } : {}),
        },
      }
    )
    return { translation, error: null }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error
    const refused =
      repo.host &&
      error instanceof ApiError &&
      (error.status === 400 || error.status === 403)
    return { translation: null, error: refused ? errorMessage(error) : null }
  }
}

/** A translation of a Workers project (a Wrangler file was found), or null. */
export function workersProject(
  translation: WranglerTranslation | null
): WranglerTranslation | null {
  return translation?.source ? translation : null
}

/**
 * The translation of an application's connected repository when it is a Workers project: it has
 * a Wrangler file and no `opngw.yaml` (which wins, ADR-0122 §1). Null otherwise or when it cannot
 * be read (a token stored with the source never leaves the control plane, so a private repository
 * without a GitHub installation reads as unavailable).
 */
export async function sourceWorkers(
  tenant: string,
  source: ApplicationSource | null
): Promise<WranglerTranslation | null> {
  if (!source) return null
  const repository = {
    repository: source.repository,
    branch: source.branch,
    path: source.path,
  }
  const workers = workersProject(
    await translateRepository(tenant, {
      ...repository,
      installation: source.installation_id,
    })
  )
  if (!workers) return null
  const detected = await control<RepositoryDetection>(
    `/tenants/${tenant}/applications/detect`,
    {
      method: "POST",
      body: {
        ...repository,
        ...(source.installation_id !== null
          ? { installation_id: source.installation_id }
          : {}),
      },
    }
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) throw error
    return null
  })
  return detected?.manifest ? null : workers
}
