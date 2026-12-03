import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { TENANT_ROLES } from "@/lib/roles"
import { getTenant } from "@/lib/session"
import type { Member, OrgRole, TenantRole } from "@/lib/types"

import { addTenantMember } from "@/app/(console)/settings/actions"

/** Gives a member of the organization a role in the tenant. Tenant admins only. */
export default async function NewTenantMemberPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  if (entry.role !== "admin") notFound()
  const [members, orgMembers] = await Promise.all([
    load<Member<TenantRole>[]>(`/tenants/${tenant}/members`),
    load<Member<OrgRole>[]>(
      `/organizations/${entry.tenant.organization_id}/members`
    ),
  ])
  // Owners and admins of the organization have access through it already.
  const candidates = orgMembers.filter(
    (m) =>
      m.role !== "owner" &&
      m.role !== "admin" &&
      !members.some((d) => d.user.id === m.user.id)
  )
  if (candidates.length === 0) notFound()
  return (
    <CreateFlow
      title={t("members.add")}
      description={t("members.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={addTenantMember.bind(null, tenant)}
      submit={t("members.add")}
      cancelHref={`/t/${tenant}/members`}
      steps={[
        {
          value: "person",
          label: t("members.person"),
          description: t("members.addHint"),
          content: (
            <>
              <SelectField name="user" label={t("members.person")} required>
                {candidates.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {`${m.user.display_name} (${m.user.email})`}
                  </option>
                ))}
              </SelectField>
              <SelectField
                name="role"
                label={t("common.role")}
                defaultValue="viewer"
              >
                {TENANT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.tenant.${r}`)}
                  </option>
                ))}
              </SelectField>
            </>
          ),
        },
      ]}
    />
  )
}
