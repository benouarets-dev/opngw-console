import { CreateFlow } from "@/components/page/create-flow"
import { CheckboxField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createRealm } from "@/app/(console)/t/[tenant]/realms/actions"

/** A new user directory of the tenant (ADR-0048). */
export default async function NewRealmPage({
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
      title={t("realms.new")}
      description={t("realms.newHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createRealm.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/realms`}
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
              placeholder="customers"
            />
          ),
        },
        {
          value: "domain",
          label: t("realms.domain"),
          description: t("realms.domainHint"),
          content: (
            <>
              <TextField
                name="domain"
                label={t("realms.domain")}
                required
                placeholder="id.example.com"
                className="font-mono"
              />
              <CheckboxField
                name="passwords"
                label={t("realms.passwords")}
                defaultChecked
              />
            </>
          ),
        },
      ]}
    />
  )
}
