import { SelectField, TextField } from "@/components/page/fields"
import { CreateFlow } from "@/components/page/create-flow"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createPostgres } from "@/app/(console)/t/[tenant]/databases/actions"

/** A new standalone PostgreSQL instance of the tenant. */
export default async function NewPostgresPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const back = `/t/${tenant}/databases?tab=postgres`
  return (
    <CreateFlow
      title={t("databases.newPostgres")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createPostgres.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={back}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          description: t("databases.newPostgresHint"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={63}
              pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
              placeholder="shop"
            />
          ),
        },
        {
          value: "version",
          label: t("databases.version"),
          content: (
            <SelectField
              name="version"
              label={t("databases.version")}
              defaultValue="18"
              options={["18", "17", "16"].map((v) => ({
                value: v,
                label: `PostgreSQL ${v}`,
              }))}
            />
          ),
        },
      ]}
    />
  )
}
