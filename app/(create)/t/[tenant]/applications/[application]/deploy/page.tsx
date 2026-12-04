import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/app/create-flow"
import { WranglerPanel } from "@/components/apps/wrangler-panel"
import { SelectField, TextField } from "@/components/page/fields"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { Application, ApplicationSource } from "@/lib/types"
import { sourceWorkers } from "@/lib/wrangler"

import { deploy } from "@/app/(console)/t/[tenant]/applications/actions"

/**
 * A new deployment of an application into one of its environments (`?environment=` preselects
 * it), optionally with pinned images per component. A connected Workers project whose Wrangler
 * file has errors (opngw ADR-0122) shows them first; the control plane refuses such a deployment.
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
  const source = await control<ApplicationSource>(
    `/tenants/${tenant}/applications/${id}/source`
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  })
  const wrangler = await sourceWorkers(tenant, source)
  const blocked = wrangler && !wrangler.ok ? wrangler : null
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
        ...(blocked
          ? [
              {
                value: "wrangler",
                label: t("wrangler.section"),
                description: t("wrangler.blockedHint"),
                content: (
                  <WranglerPanel
                    t={t}
                    translation={blocked}
                    blocked={t("wrangler.blockedDeploy")}
                  />
                ),
              },
            ]
          : []),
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
