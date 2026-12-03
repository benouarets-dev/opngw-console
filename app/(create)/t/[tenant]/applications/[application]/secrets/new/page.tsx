import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { Application } from "@/lib/types"

import { setSecret } from "@/app/(console)/t/[tenant]/applications/actions"

/** Sets a secret of an application in one environment (`?environment=` preselects it). */
export default async function NewSecretPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{ environment?: string }>
}) {
  const [{ tenant, application: id }, { environment }] = await Promise.all([
    params,
    searchParams,
  ])
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  let app: Application
  try {
    app = await control<Application>(`/tenants/${tenant}/applications/${id}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const back = `/t/${tenant}/applications/${id}?tab=environment`
  return (
    <CreateFlow
      title={t("apps.setSecret")}
      description={app.name}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={setSecret.bind(null, tenant, id)}
      submit={t("apps.setSecret")}
      cancelHref={back}
      steps={[
        {
          value: "secret",
          label: t("apps.setSecret"),
          description: t("apps.setSecretHint"),
          content: (
            <>
              <SelectField
                id="secret-environment"
                name="environment"
                label={t("apps.environment")}
                defaultValue={
                  app.environments.find((e) => e === environment) ??
                  app.environments[0]
                }
                options={app.environments.map((env) => ({
                  value: env,
                  label: env,
                }))}
              />
              <TextField
                id="secret-name"
                name="name"
                label={t("common.name")}
                required
                pattern="[A-Za-z0-9_\-]{1,128}"
                placeholder="database-url"
                className="font-mono"
              />
            </>
          ),
        },
        {
          value: "value",
          label: t("apps.secretValue"),
          content: (
            <TextAreaField
              id="secret-value"
              name="value"
              label={t("apps.secretValue")}
              required
              rows={3}
              spellCheck={false}
              autoComplete="off"
              className="font-mono text-xs"
            />
          ),
        },
      ]}
    />
  )
}
