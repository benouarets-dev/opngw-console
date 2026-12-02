import type { OrgRole, TenantRole } from "@/lib/types"

/** Organization roles, most rights first (PLAN §4.2). */
export const ORG_ROLES: OrgRole[] = ["owner", "admin", "compliance", "member"]

/** Tenant roles, most rights first (PLAN §4.2). */
export const TENANT_ROLES: TenantRole[] = [
  "admin",
  "editor",
  "operator",
  "viewer",
  "auditor",
]
