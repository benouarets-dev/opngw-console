import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { Application } from "@/lib/types"

import { deploy } from "@/app/(console)/t/[tenant]/applications/actions"

/**
 * A new deployment of an application into one of its environments (`?environment=` preselects
 * it), optionally with pinned images per component.
 */
export default async function DeployPage({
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
  const back = `/t/${tenant}/applications/${id}`
  const images = app.components.filter((c) => c.kind !== "workflow")
  return (
    <CreateFlow
      title={t("apps.deploy")}
      description={app.name}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={deploy.bind(null, tenant, id)}
      submit={t("apps.deploy")}
      cancelHref={back}
      doneHref={`${back}?tab=deployments`}
      steps={[
        {
          value: "environment",
          label: t("apps.environment"),
          description: t("apps.deployHint"),
          content: (
            <SelectField
              id="deploy-environment"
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
          ),
        },
        ...(images.length > 0
          ? [
              {
                value: "images",
                label: t("apps.images"),
                content: images.map((component) => (
                  <TextField
                    key={component.name}
                    name={`image.${component.name}`}
                    label={t("apps.imageOf", { component: component.name })}
                    placeholder="ghcr.io/acme/app@sha256:…"
                    spellCheck={false}
                    className="font-mono text-xs"
                  />
                )),
              },
            ]
          : []),
      ]}
    />
  )
}
