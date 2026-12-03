import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { TENANT_ROLES } from "@/lib/roles"
import { getTenant } from "@/lib/session"
import { addGroupRole } from "@/lib/sso-actions"
import type { IdpView } from "@/lib/types"

/** Maps a group of the tenant's identity provider to a tenant role. Tenant admins only. */
export default async function NewGroupRolePage({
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
  const base = `/tenants/${tenant}`
  const view = await load<IdpView>(`${base}/idp`)
  if (!view.idp) notFound()
  return (
    <CreateFlow
      title={t("groups.add")}
      description={t("sso.tenantHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={addGroupRole.bind(null, base)}
      submit={t("groups.add")}
      cancelHref={`/t/${tenant}/sso`}
      steps={[
        {
          value: "group",
          label: t("groups.group"),
          content: (
            <>
              <TextField
                name="group"
                label={t("groups.group")}
                description={t("groups.groupHint")}
                required
                maxLength={256}
              />
              <SelectField
                name="role"
                label={t("settings.tenantRole")}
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
