import "server-only"

import { notFound } from "next/navigation"
import { cache } from "react"

import { load } from "./control"
import type { Me, MeTenant, Organization } from "./types"

/** The signed-in user, loaded once per request; redirects to /login without a session. */
export const getMe = cache(() => load<Me>("/me"))

/** A tenant the user can open, with its organization; 404 otherwise. */
export async function getTenant(
  id: string
): Promise<{ organization: Organization; entry: MeTenant }> {
  const me = await getMe()
  for (const org of me.organizations) {
    const entry = org.tenants.find((t) => t.tenant.id === id)
    if (entry) return { organization: org.organization, entry }
  }
  notFound()
}

/** Whether the role may change configuration / deploy (mirrors the control plane RBAC for the UI;
 * the control plane enforces it). */
export function canWrite(entry: MeTenant) {
  return entry.role === "admin" || entry.role === "editor"
}

export function canDeploy(entry: MeTenant) {
  return entry.role === "admin" || entry.role === "operator"
}
