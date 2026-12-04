import { ArrowLeftIcon, BoxesIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { CopyButton } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canDeploy, getTenant } from "@/lib/session"
import type {
  Application,
  ApplicationResource,
  EnvironmentView,
  ObjectRuntime,
  ObjectStorage,
} from "@/lib/types"

import { ObjectBackups } from "./backups"
import { ObjectHosts } from "./hosts"
import { LanguageBadge, runtimeLabel } from "./labels"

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
 * The Durable Object namespaces of an application environment (ADR-0091, ADR-0121), the hosts
 * that run their classes and the runner that holds their objects. The namespaces come from the
 * manifest (`kind: durable_object`) with their class, hosting component, runtime (workerd or a
 * class host) and language, and the components that reach them; the API has no list of objects.
 * The hosts are the runner's last report. The runner is the one the control plane recorded at the
 * environment's first deployment with Durable Objects (`object_storage` of the environments view):
 * every later deployment goes there.
 */
export default async function DurableObjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{ env?: string; cursor?: string; trail?: string }>
}) {
  const [{ tenant, application: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const base = `/tenants/${tenant}/applications/${id}`
  let app: Application
  try {
    app = await control<Application>(base)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const namespaces = app.resources.filter((r) => r.kind === "durable_object")
  // Control planes before ADR-0091's API addendum do not say who reaches a namespace: every
  // isolate component (ADR-0091 §2).
  const isolates = app.components
    .filter((c) => c.kind === "isolate")
    .map((c) => c.name)
  const environment =
    app.environments.find((e) => e === query.env) ?? app.environments[0] ?? null
  // Control planes before ADR-0121 do not report a namespace's runtime: the hosting component's
  // kind decides it (§1), and an isolate's class is JavaScript (§16).
  const runtimeOf = (n: ApplicationResource): ObjectRuntime | null => {
    if (n.runtime) return n.runtime
    const kind = app.components.find((c) => c.name === n.component)?.kind
    if (!kind) return null
    return kind === "isolate" ? "isolate" : "container"
  }

  let storage: ObjectStorage | null = null
  let problem: string | null = null
  if (environment && namespaces.length > 0) {
    try {
      const view = (
        await control<EnvironmentView[]>(`${base}/environments`)
      ).find((e) => e.name === environment)
      storage = view?.object_storage ?? null
      if (!storage) problem = t("appObjects.notPinned", { environment })
    } catch (error) {
      problem = t("appObjects.unavailable", { error: errorMessage(error) })
    }
  }

  // The backups' pages: the cursor of this one and the cursors before it (newest first).
  const trail = (query.trail ?? "").split(",").filter(Boolean)
  const backupsPage = (cursor: string | undefined, before: string[]) => {
    const search = new URLSearchParams()
    if (environment && app.environments.length > 1)
      search.set("env", environment)
    if (cursor) search.set("cursor", cursor)
    if (before.length > 0) search.set("trail", before.join(","))
    const s = search.toString()
    return `/t/${tenant}/applications/${id}/objects${s ? `?${s}` : ""}`
  }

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
                { id: "class", header: t("appObjects.class") },
                { id: "runtime", header: t("appObjects.runtime") },
                { id: "language", header: t("appObjects.language") },
                { id: "components", header: t("appObjects.reachedFrom") },
              ]}
              empty={t("appObjects.none")}
              emptyIcon={BoxesIcon}
              rows={namespaces.map((n) => {
                const reachedFrom = n.reachable_by ?? isolates
                const runtime = runtimeOf(n)
                const language =
                  n.language !== undefined
                    ? n.language
                    : runtime === "isolate"
                      ? "javascript"
                      : null
                return {
                  id: n.name,
                  sortValues: { name: n.name },
                  cells: {
                    name: (
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <NameCell icon={BoxesIcon}>{n.name}</NameCell>
                        <code
                          className="font-mono text-xs text-muted-foreground"
                          title={t("appObjects.binding")}
                        >
                          env.{n.name}
                        </code>
                      </div>
                    ),
                    class: n.class_name ? (
                      <span className="text-sm">
                        <code className="font-mono text-xs">
                          {n.class_name}
                        </code>
                        {n.component && (
                          <span className="text-muted-foreground">
                            {" "}
                            {t("appObjects.exportedBy", {
                              component: n.component,
                            })}
                          </span>
                        )}
                      </span>
                    ) : (
                      "–"
                    ),
                    runtime: runtime ? (
                      <Badge variant="outline" className="font-normal">
                        {runtimeLabel(runtime, t)}
                      </Badge>
                    ) : (
                      "–"
                    ),
                    language: <LanguageBadge language={language} t={t} />,
                    components:
                      reachedFrom.length > 0 ? (
                        <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                          {reachedFrom.map((c) => (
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
                }
              })}
            />
          </SectionCard>
          <div className="flex min-w-0 flex-col gap-4">
            {problem ? (
              <Alert>
                <AlertDescription>{problem}</AlertDescription>
              </Alert>
            ) : storage ? (
              <DetailList
                title={t("appObjects.runner")}
                description={t("appObjects.runnerHint")}
                rows
                items={[
                  {
                    label: t("common.name"),
                    value: storage.runner_name ?? (
                      <span className="text-muted-foreground">
                        {t("appObjects.runnerGone")}
                      </span>
                    ),
                  },
                  {
                    label: t("appObjects.runnerId"),
                    value: (
                      <span className="inline-flex items-center gap-1">
                        <code className="font-mono text-xs">
                          {storage.runner}
                        </code>
                        <CopyButton
                          value={storage.runner}
                          label={t("appObjects.copyRunner")}
                        />
                      </span>
                    ),
                  },
                  {
                    label: t("appObjects.runnerState"),
                    value: storage.available ? (
                      <StatusBadge tone="success">
                        {t("appObjects.available")}
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="danger">
                        {t("appObjects.unavailableRunner")}
                      </StatusBadge>
                    ),
                  },
                ]}
              />
            ) : null}
            {storage && !storage.available && (
              <Alert variant="destructive">
                <AlertDescription>
                  {t("appObjects.unavailableRunnerHint")}
                </AlertDescription>
              </Alert>
            )}
            {storage && (
              <DetailList
                title={t("appObjects.storage")}
                rows
                items={[
                  {
                    label: t("appObjects.directory"),
                    value: (
                      <code className="font-mono text-xs break-all">
                        {storage.directory}/
                      </code>
                    ),
                  },
                  {
                    label: t("apps.database"),
                    value: t("appObjects.database"),
                  },
                ]}
              />
            )}
          </div>
          <div className="lg:col-span-2">
            <ObjectHosts tenant={tenant} id={id} environment={environment} />
          </div>
          {storage && environment && (
            <div className="lg:col-span-2">
              <ObjectBackups
                tenant={tenant}
                id={id}
                environment={environment}
                deployable={canDeploy(entry)}
                cursor={query.cursor || undefined}
                trail={trail}
                href={backupsPage}
              />
            </div>
          )}
        </div>
      )}
    </>
  )
}
