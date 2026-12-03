import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import { createScimToken } from "@/lib/sso-actions"
import type { IdpView, ScimView } from "@/lib/types"

/** A new SCIM token for the tenant's identity provider; the token is shown once here. */
export default async function NewScimTokenPage({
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
  const scim = await load<ScimView>(`${base}/idp/scim`)
  if (!scim.base_url) notFound()
  return (
    <CreateFlow
      title={t("scim.new")}
      description={t("scim.newHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createScimToken.bind(null, base)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/sso`}
      steps={[
        {
          value: "token",
          label: t("common.name"),
          content: (
            <>
              <TextField
                id="scim-name"
                name="name"
                label={t("common.name")}
                required
                maxLength={100}
                defaultValue={view.idp.name}
              />
              <SelectField
                name="expires_in_days"
                label={t("tokens.validFor")}
                defaultValue="365"
              >
                {[90, 180, 365].map((d) => (
                  <option key={d} value={d}>
                    {t("tokens.days").replace("{days}", String(d))}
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
