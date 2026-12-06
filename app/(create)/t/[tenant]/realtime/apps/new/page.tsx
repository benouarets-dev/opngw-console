import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createRealtimeApp } from "@/app/(console)/t/[tenant]/realtime/app-actions"

/** A new realtime app (opngw ADR-0155); its id and secret are shown once on this page. */
export default async function NewRealtimeAppPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const steps: CreateStep[] = [
    {
      value: "app",
      label: t("common.name"),
      description: t("realtime.appsHint"),
      content: (
        <TextField
          name="name"
          label={t("common.name")}
          required
          maxLength={100}
          placeholder="calls"
        />
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("realtime.newApp")}
      description={t("realtime.appsHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createRealtimeApp.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/realtime/apps`}
      steps={steps}
      labels={{ secretDescription: t("realtime.appSecretHint") }}
    />
  )
}
