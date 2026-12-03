import "server-only"

import { notFound } from "next/navigation"

import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { Realm } from "@/lib/types"

/**
 * What the create pages of a user directory share: the directory (404 if missing), the header
 * context and the link back to a tab of the directory. `admin` pages are for tenant admins only.
 */
export async function realmPage(
  tenant: string,
  id: string,
  { admin = false }: { admin?: boolean } = {}
) {
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  if (admin && entry.role !== "admin") notFound()
  let realm: Realm
  try {
    realm = await control<Realm>(`/tenants/${tenant}/realms/${id}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  return {
    t,
    realm,
    context: `${organization.name} · ${entry.tenant.name}`,
    back: (tab: string) => `/t/${tenant}/realms/${id}?tab=${tab}`,
  }
}
