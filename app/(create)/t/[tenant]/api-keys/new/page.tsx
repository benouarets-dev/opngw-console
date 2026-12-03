import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { FormTagInput } from "@/components/page/form-controls"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createApiKey } from "@/app/(console)/t/[tenant]/actions"

/** A new API key of the tenant; its secret is shown once on this page. */
export default async function NewApiKeyPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  return (
    <CreateFlow
      title={t("apiKeys.new")}
      description={t("apiKeys.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createApiKey.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/api-keys`}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="billing-service"
            />
          ),
        },
        {
          value: "access",
          label: t("apiKeys.scopes"),
          description: t("access.scopesHint"),
          content: (
            <>
              <FormTagInput
                name="scopes"
                label={t("apiKeys.scopes")}
                placeholder="orders:read"
              />
              <TextField
                name="expires_in_days"
                type="number"
                min={1}
                label={t("apiKeys.expiresInDays")}
                description={t("apiKeys.expiresHint")}
              />
            </>
          ),
        },
      ]}
    />
  )
}
