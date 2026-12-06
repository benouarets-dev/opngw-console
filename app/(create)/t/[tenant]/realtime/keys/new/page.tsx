import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createTurnKey } from "@/app/(console)/t/[tenant]/realtime/actions"

/**
 * A new TURN key (opngw ADR-0154), optionally of one application; its id and token are shown once
 * on this page.
 */
export default async function NewTurnKeyPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, applications] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<{ applications: { id: string; name: string }[] }>(
      `/tenants/${tenant}/applications?limit=200`
    ).catch(() => ({ applications: [] })),
  ])
  const steps: CreateStep[] = [
    {
      value: "key",
      label: t("common.name"),
      description: t("realtime.keysHint"),
      content: (
        <>
          <TextField
            name="name"
            label={t("common.name")}
            required
            maxLength={100}
            placeholder="calls"
          />
          {applications.applications.length > 0 && (
            <SelectField
              name="application_id"
              label={t("realtime.application")}
              description={t("realtime.applicationHint")}
              options={[
                { value: "", label: t("common.none") },
                ...applications.applications.map((a) => ({
                  value: a.id,
                  label: a.name,
                })),
              ]}
            />
          )}
        </>
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("realtime.newKey")}
      description={t("realtime.keysHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createTurnKey.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/realtime`}
      steps={steps}
      labels={{ secretDescription: t("realtime.keySecretHint") }}
    />
  )
}
