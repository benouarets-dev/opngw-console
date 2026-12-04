import { ArrowLeftIcon, BoxesIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { CopyButton } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { SectionCard } from "@/components/app/section-card"
import { DeploymentBadge } from "@/components/opngw/deployment-status"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type {
  Application,
  ApplicationDeployment,
  EnvironmentView,
} from "@/lib/types"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; application: string }>
}): Promise<Metadata> {
  const { tenant, application } = await params
  const [t, app] = await Promise.all([
    getT(),
    control<Application>(
      `/tenants/${tenant}/applications/${application}`
    ).catch(() => null),
  ])
  return {
    title: app
      ? `${t("appObjects.title")} · ${app.name}`
      : t("appObjects.title"),
  }
}

/**
 * The Durable Object namespaces of an application environment (ADR-0091) and the runner that
 * holds their objects. The namespaces come from the manifest (`kind: durable_object`); the API
 * has no list of objects. The runner is the one of the environment's live deployment (else its
 * newest): every deployment of an environment with Durable Objects goes to the runner recorded
 * at its first one, so it is the runner that stores them.
 */
export default async function DurableObjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{ env?: string }>
}) {
  const [{ tenant, application: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const base = `/tenants/${tenant}/applications/${id}`
  let app: Application
  try {
    app = await control<Application>(base)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  // Resource kinds since ADR-0091; lib/types does not list them yet.
  const namespaces = app.resources.filter(
    (r) => (r.kind as string) === "durable_object"
  )
  // Every isolate component gets the namespaces, except workflow components (ADR-0091 §2).
  const isolates = app.components
    .filter((c) => c.kind === "isolate")
    .map((c) => c.name)
  const environment =
    app.environments.find((e) => e === query.env) ?? app.environments[0] ?? null

  let deployment: ApplicationDeployment | null = null
  let live = false
  let problem: string | null = null
  if (environment && namespaces.length > 0) {
    try {
      const view = (
        await control<EnvironmentView[]>(`${base}/environments`)
      ).find((e) => e.name === environment)
      const deploymentId = view?.live ?? view?.deployment?.id ?? null
      live = Boolean(view?.live)
      deployment = deploymentId
        ? await control<ApplicationDeployment>(
            `${base}/deployments/${deploymentId}`
          )
        : null
      if (!deployment) problem = t("appObjects.notDeployed", { environment })
    } catch (error) {
      problem = t("appObjects.unavailable", { error: errorMessage(error) })
    }
  }
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const directory = environment ? `${tenant}/${app.id}/${environment}/` : ""

  return (
    <>
      <Link
        href={`/t/${tenant}/applications/${id}`}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {app.name}
      </Link>
      <PageHeader
        title={t("appObjects.title")}
        description={t("appObjects.hint")}
        meta={
          environment ? (
            <span>
              {t("apps.environment")}: {environment}
            </span>
          ) : undefined
        }
      />
      {namespaces.length > 0 && app.environments.length > 1 && (
        <form method="get" className="flex flex-wrap items-center gap-2">
          <NativeSelect
            name="env"
            size="sm"
            defaultValue={environment ?? ""}
            aria-label={t("apps.environment")}
          >
            {app.environments.map((e) => (
              <NativeSelectOption key={e} value={e}>
                {e}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button type="submit" variant="outline" size="sm">
            {t("appObjects.show")}
          </Button>
        </form>
      )}
      {namespaces.length === 0 ? (
        <EmptyState
          title={t("appObjects.none")}
          description={t("appObjects.noneHint")}
          icon={BoxesIcon}
        />
      ) : !environment ? (
        <EmptyState
          title={t("appObjects.noEnvironment")}
          description={t("appObjects.noEnvironmentHint")}
          icon={BoxesIcon}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
          <SectionCard
            title={t("appObjects.namespaces")}
            description={t("appObjects.namespacesHint")}
            flush
          >
            <DataTable
              bare
              id="durable-object-namespaces"
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "binding", header: t("appObjects.binding") },
                { id: "components", header: t("appObjects.reachedFrom") },
              ]}
              empty={t("appObjects.none")}
              emptyIcon={BoxesIcon}
              rows={namespaces.map((n) => ({
                id: n.name,
                sortValues: { name: n.name },
                cells: {
                  name: <NameCell icon={BoxesIcon}>{n.name}</NameCell>,
                  binding: (
                    <code className="font-mono text-xs">env.{n.name}</code>
                  ),
                  components:
                    isolates.length > 0 ? (
                      <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {isolates.map((c) => (
                          <code key={c} className="font-mono text-xs">
                            {c}
                          </code>
                        ))}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {t("appObjects.noIsolate")}
                      </span>
                    ),
                },
              }))}
            />
          </SectionCard>
          <div className="flex min-w-0 flex-col gap-4">
            {problem ? (
              <Alert>
                <AlertDescription>{problem}</AlertDescription>
              </Alert>
            ) : deployment ? (
              <DetailList
                title={t("appObjects.runner")}
                description={t("appObjects.runnerHint")}
                rows
                items={[
                  {
                    label: t("appObjects.runner"),
                    value: (
                      <span className="inline-flex items-center gap-1">
                        <code className="font-mono text-xs">
                          {deployment.node_id}
                        </code>
                        <CopyButton
                          value={deployment.node_id}
                          label={t("appObjects.copyRunner")}
                        />
                      </span>
                    ),
                  },
                  {
                    label: t("appObjects.deployment"),
                    value: (
                      <Link
                        href={`/t/${tenant}/applications/${id}?tab=deployments`}
                        className="inline-flex items-center gap-1.5 hover:underline"
                        title={dateTime.format(new Date(deployment.created_at))}
                      >
                        <DeploymentBadge
                          status={deployment.status}
                          label={
                            live
                              ? t("appOverview.state.live")
                              : t(`apps.status.${deployment.status}`)
                          }
                        />
                        <code className="font-mono text-xs">
                          {deployment.id.slice(0, 8)}
                        </code>
                      </Link>
                    ),
                  },
                ]}
              />
            ) : null}
            <DetailList
              title={t("appObjects.storage")}
              rows
              items={[
                {
                  label: t("appObjects.directory"),
                  value: (
                    <code className="font-mono text-xs break-all">
                      {directory}
                    </code>
                  ),
                },
                {
                  label: t("apps.database"),
                  value: t("appObjects.database"),
                },
              ]}
            />
          </div>
        </div>
      )}
    </>
  )
}
