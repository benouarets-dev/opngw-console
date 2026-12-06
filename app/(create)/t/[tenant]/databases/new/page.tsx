import { SelectField, TextField } from "@/components/page/fields"
import { CreateFlow } from "@/components/app/create-flow"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createDatabase } from "@/app/(console)/t/[tenant]/databases/actions"

/** A new SQLite database of the tenant. */
export default async function NewDatabasePage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const back = `/t/${tenant}/databases`
  return (
    <CreateFlow
      title={t("databases.newSqlite")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createDatabase.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={back}
      steps={[
        {
          value: "database",
          label: t("databases.newSqlite"),
          description: t("databases.newSqliteHint"),
          content: (
            <>
              <TextField
                name="name"
                label={t("common.name")}
                required
                maxLength={63}
                pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                placeholder="shop"
              />
              <TextField
                name="max_megabytes"
                type="number"
                min={1}
                max={10240}
                label={t("databases.maxSize")}
                description={t("databases.maxSizeHint")}
              />
            </>
          ),
        },
        {
          value: "replication",
          label: t("databases.readReplication"),
          description: t("databases.readReplicationHint"),
          content: (
            <>
              <SelectField
                name="mode"
                label={t("databases.replicationMode")}
                defaultValue="disabled"
                options={[
                  {
                    value: "disabled",
                    label: t("databases.replicationDisabled"),
                  },
                  { value: "auto", label: t("databases.replicationAuto") },
                ]}
              />
              <TextField
                name="primary_region"
                label={t("databases.primaryRegion")}
                description={t("databases.primaryRegionHint")}
                placeholder="eu-central"
              />
              <TextField
                name="regions"
                label={t("databases.replicaRegions")}
                description={t("databases.replicaRegionsHint")}
                placeholder="eu-central, us-east"
              />
            </>
          ),
        },
      ]}
    />
  )
}
