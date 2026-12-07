import { RocketIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DeploymentBadge } from "@/components/opngw/deployment-status"
import { CopyButton } from "@/components/app/copy-button"
import { NewButton } from "@/components/app/new-button"
import { LinkTabs } from "@/components/app/link-tabs"
import { PageHeader } from "@/components/opngw/page-header"
import { loadOverview } from "@/lib/app-overview"
import { ApiError, control, controlFetch } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { now } from "@/lib/logs"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canDeploy, canWrite, getTenant } from "@/lib/session"
import type {
  Application,
  ApplicationDeployment,
  ApplicationInputs,
  ApplicationMetrics,
  ApplicationScale,
  ApplicationSecret,
  ApplicationSource,
  ComponentReplicas,
  DeploymentStatus,
  DnsProvider,
  EnvironmentView,
  GithubTrustList,
  Realm,
  RealmClient,
} from "@/lib/types"
import { sourceWorkers } from "@/lib/wrangler"

import {
  type Context,
  DeploymentsTab,
  EnvironmentTab,
  EnvironmentsTab,
  LogsTab,
  OverviewTab,
  SettingsTab,
} from "./tabs"
import { ApisTab, loadApis } from "./api-tab"
import { CronTab, loadCron, loadWorkflows, WorkflowsTab } from "./workflow-tabs"

const TABS = [
  "overview",
  "deployments",
  "environments",
  "apis",
  "workflows",
  "cron",
  "logs",
  "environment",
  "settings",
]

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; application: string }>
}): Promise<Metadata> {
  const { tenant, application } = await params
  const app = await control<Application>(
    `/tenants/${tenant}/applications/${application}`
  ).catch(() => null)
  return { title: app?.name }
}

/**
 * One hosted application: status and components, deployments and builds, logs, variables and
 * secrets, and its settings (sign-in, PostgreSQL restore, repository, manifest, delete).
 */
export default async function ApplicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{
    page?: string
    logs?: string
    tail?: string
    tab?: string
    live?: string
    environment?: string
    metrics?: string
    workflow?: string
    env?: string
    status?: string
    p?: string
    /** Environment and range of the overview's request metrics. */
    menv?: string
    mrange?: string
    /** API, environment, version and history page of the APIs tab. */
    api?: string
    aenv?: string
    aver?: string
    vpage?: string
  }>
}) {
  const [{ tenant, application: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let app: Application
  try {
    app = await control<Application>(`/tenants/${tenant}/applications/${id}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const base = `/tenants/${tenant}/applications/${id}`
  const search = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [history, secrets, inputs, source] = await Promise.all([
    control<{ deployments: ApplicationDeployment[]; total: number }>(
      `${base}/deployments?${search}`
    ),
    control<ApplicationSecret[]>(`${base}/secrets`),
    control<ApplicationInputs>(`${base}/inputs`),
    control<ApplicationSource>(`${base}/source`).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }),
  ])
  // Directories and their web applications to choose from, only for sign-in resources.
  const directories =
    inputs.sign_in.length > 0
      ? await Promise.all(
          (await control<Realm[]>(`/tenants/${tenant}/realms`)).map(
            async (realm) => ({
              realm,
              clients: (
                await control<RealmClient[]>(
                  `/tenants/${tenant}/realms/${realm.id}/clients`
                )
              ).filter((c) => c.kind === "web"),
            })
          )
        )
      : []
  // Logs are read from the runner only when asked for (it may be slow or offline).
  const logComponent = app.components.find((c) => c.name === query.logs)?.name
  const live = query.live === "1"
  const logs =
    logComponent && !live
      ? await control<{
          lines: {
            replica: number
            stream: string
            time: string
            text: string
          }[]
        }>(
          `${base}/logs?${new URLSearchParams({
            component: logComponent,
            tail: String(Math.min(Number(query.tail) || 200, 1000)),
          })}`
        ).catch((error: unknown) => ({
          lines: [],
          error: error instanceof Error ? error.message : String(error),
        }))
      : null
  const latest = history.deployments[0]
    ? await control<ApplicationDeployment>(
        `${base}/deployments/${history.deployments[0].id}`
      )
    : null
  // The newest succeeded deployment per environment is live; older succeeded ones are replaced.
  const liveIds = new Set(
    Object.values(
      Object.fromEntries(
        history.deployments
          .filter((d) => d.status === "succeeded")
          .reverse()
          .map((d) => [d.environment, d.id])
      )
    )
  )
  // The workflows tab only for applications with a workflow component.
  const tabs = TABS.filter(
    (value) =>
      (value !== "workflows" ||
        app.components.some((c) => c.kind === "workflow")) &&
      (value !== "apis" || app.components.some((c) => c.kind === "api"))
  )
  const tab = tabs.includes(query.tab ?? "")
    ? (query.tab as string)
    : query.logs
      ? "logs"
      : "overview"
  // Routes, request metrics and deployers only for the overview (the traffic log can be slow).
  const overview =
    tab === "overview"
      ? await loadOverview(tenant, app, {
          environment: query.menv,
          range: query.mrange,
        })
      : null
  const environments =
    tab === "environments"
      ? await loadEnvironments(tenant, base, app, query.metrics)
      : null
  // Scale to zero per environment (ADR-0085); an older control plane without it shows nothing.
  const scale =
    tab === "overview" || tab === "environments"
      ? await control<ApplicationScale[]>(`${base}/scale`).catch(() => null)
      : null
  const workflows =
    tab === "workflows" ? await loadWorkflows(tenant, app, query) : null
  const cron = tab === "cron" ? await loadCron(tenant, app, query) : null
  // The developer portal of the `api` components (opngw ADR-0082 addendum 2026-12-06).
  const apis = tab === "apis" ? await loadApis(tenant, app, query) : null
  // Trust rules for GitHub Actions (opngw ADR-0113), only for the settings; an older control
  // plane without them shows no section.
  const github =
    tab === "settings"
      ? await control<GithubTrustList>(`${base}/github-trust`).catch(() => null)
      : null
  // A connected Workers project (opngw ADR-0122): the dry run of its Wrangler file, only for the
  // settings; null when there is none or the control plane cannot translate yet.
  const wrangler =
    tab === "settings" ? await sourceWorkers(tenant, source) : null
  const at = now()
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  const ctx: Context = {
    t,
    tenant,
    app,
    inputs,
    secrets,
    source,
    latest,
    history,
    directories,
    github,
    wrangler,
    page,
    writable: canWrite(entry),
    deployable: canDeploy(entry),
    dateTime: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
    overview,
    environments,
    scale,
    ago: (iso) => {
      const seconds = Math.round((Date.parse(iso) - at) / 1000)
      const units: [Intl.RelativeTimeFormatUnit, number][] = [
        ["day", 86400],
        ["hour", 3600],
        ["minute", 60],
      ]
      for (const [unit, size] of units) {
        if (Math.abs(seconds) >= size) {
          return relative.format(Math.round(seconds / size), unit)
        }
      }
      return relative.format(seconds, "second")
    },
    duration: (ms) => {
      const seconds = Math.max(0, Math.round(ms / 1000))
      const unit = (value: number, u: "second" | "minute" | "hour") =>
        new Intl.NumberFormat(locale, {
          style: "unit",
          unit: u,
          unitDisplay: "narrow",
          maximumFractionDigits: 1,
        }).format(value)
      if (seconds < 60) return unit(seconds, "second")
      if (seconds < 3600) return unit(seconds / 60, "minute")
      return unit(seconds / 3600, "hour")
    },
    locale,
    shown: (d): DeploymentStatus =>
      d.status === "succeeded" && !liveIds.has(d.id) ? "superseded" : d.status,
    logs: {
      component: logComponent,
      tail: query.tail,
      result: logs,
      live,
      environment:
        query.environment && app.environments.includes(query.environment)
          ? query.environment
          : inputs.environment,
    },
  }
  const missing = inputs.missing.length
  return (
    <>
      <PageHeader
        title={app.name}
        badge={
          <DeploymentBadge
            status={latest?.status ?? null}
            label={
              latest ? t(`apps.status.${latest.status}`) : t("apps.notDeployed")
            }
          />
        }
        meta={
          <>
            <span>
              {t("apps.environments")}: {app.environments.join(", ") || "–"}
            </span>
            <span>
              {t("apps.createdAt")}:{" "}
              {ctx.dateTime.format(new Date(app.created_at))}
            </span>
            <span className="inline-flex items-center gap-1">
              <code className="font-mono text-xs">{app.id}</code>
              <CopyButton value={app.id} label={t("apps.copyId")} />
            </span>
          </>
        }
      >
        {ctx.writable && (
          <NewButton
            href={`/t/${tenant}/applications/${app.id}/deploy`}
            icon={<RocketIcon data-icon="inline-start" />}
          >
            {t("apps.deploy")}
          </NewButton>
        )}
      </PageHeader>
      <LinkTabs
        value={tab}
        tabs={tabs.map((value) => ({
          value,
          href: value === "overview" ? "?" : `?tab=${value}`,
          label: t(`apps.tab.${value}` as "apps.tab.overview"),
          badge: value === "environment" && missing > 0 ? missing : undefined,
        }))}
      />
      {tab === "overview" && <OverviewTab ctx={ctx} />}
      {tab === "deployments" && <DeploymentsTab ctx={ctx} />}
      {tab === "environments" && <EnvironmentsTab ctx={ctx} />}
      {workflows && <WorkflowsTab ctx={ctx} data={workflows} />}
      {cron && <CronTab ctx={ctx} data={cron} />}
      {apis && <ApisTab ctx={ctx} data={apis} />}
      {tab === "logs" && <LogsTab ctx={ctx} />}
      {tab === "environment" && <EnvironmentTab ctx={ctx} />}
      {tab === "settings" && <SettingsTab ctx={ctx} />}
    </>
  )
}

/**
 * Environments, replicas and which `api` components have a deployed OpenAPI document
 * (`<environment>/<component>`): the API does not say, so each live one is asked.
 */
async function loadEnvironments(
  tenant: string,
  base: string,
  app: Application,
  wanted: string | undefined
) {
  const [list, replicas, dnsProviders] = await Promise.all([
    control<EnvironmentView[]>(`${base}/environments`),
    control<ComponentReplicas[]>(`${base}/replicas`),
    // DNS providers that manage records, for the DNS binding (ADR-0165 §3); webhooks only answer
    // DNS-01. Without the right to read them the binding form shows none.
    control<DnsProvider[]>(`/tenants/${tenant}/dns-providers`)
      .then((all) => all.filter((p) => p.kind !== "webhook"))
      .catch(() => [] as DnsProvider[]),
  ])
  const apis = app.components.filter((c) => c.kind === "api")
  const candidates = list
    .filter((e) => e.live !== null)
    .flatMap((e) => apis.map((c) => `${e.name}/${c.name}`))
  const found = await Promise.all(
    candidates.map(async (key) => {
      const [environment, component] = key.split("/")
      const response = await controlFetch(
        `${base}/environments/${encodeURIComponent(environment)}/openapi/${encodeURIComponent(component)}`,
        { method: "GET" }
      ).catch(() => null)
      await response?.body?.cancel()
      return response?.ok ? key : null
    })
  )
  // Metrics of one environment: the one asked for, else production, else the first deployed.
  const deployed = list.filter((e) => e.kind !== "previews")
  const environment =
    deployed.find((e) => e.name === wanted)?.name ??
    deployed.find((e) => e.kind === "production")?.name ??
    deployed.find((e) => e.live !== null)?.name ??
    deployed[0]?.name ??
    null
  const metrics = environment
    ? await control<ApplicationMetrics>(
        `${base}/metrics?${new URLSearchParams({ environment })}`
      ).catch(() => null)
    : null
  return {
    list,
    replicas,
    openapi: found.filter((key): key is string => key !== null),
    metricsEnvironment: environment,
    metrics,
    dnsProviders,
  }
}
