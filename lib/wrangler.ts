import "server-only"

import { ApiError, control } from "@/lib/control"
import type {
  ApplicationSource,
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

/**
 * The dry run of the repository's Wrangler configuration, or null when it is not available: a
 * control plane without the endpoint (404, 501), a repository it cannot read (502) or a request it
 * refuses (400). Null never blocks anything; a signed-out session still leads to the login.
 */
export async function translateRepository(
  tenant: string,
  repo: WranglerRepository
): Promise<WranglerTranslation | null> {
  try {
    return await control<WranglerTranslation>(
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
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error
    return null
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
