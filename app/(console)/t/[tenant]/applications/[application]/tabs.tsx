import {
  ActivityIcon,
  ArrowUpRightIcon,
  BoxesIcon,
  FileCodeIcon,
  FileJsonIcon,
  GitCommitHorizontalIcon,
  GlobeIcon,
  MonitorPlayIcon,
  GitBranchIcon,
  GitPullRequestIcon,
  KeyRoundIcon,
  LayersIcon,
  ListOrderedIcon,
  RadioIcon,
  RocketIcon,
  RotateCcwIcon,
  TerminalIcon,
  Trash2Icon,
  TriangleAlertIcon,
  VariableIcon,
} from "lucide-react"
import Link from "next/link"

import {
  AppDiagram,
  appDomains,
  shortImage,
} from "@/components/app/app-diagram"
import {
  DeploymentBadge,
  DeploymentDot,
} from "@/components/opngw/deployment-status"
import {
  ContainerRestarts,
  HeapUsage,
} from "@/components/apps/container-restarts"
import { heapWarning } from "@/lib/container-restart"
import { LiveDeployment } from "@/components/apps/live-deployment"
import { LiveLogs } from "@/components/apps/live-logs"
import { WranglerPanel } from "@/components/apps/wrangler-panel"
import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { CopyButton, CopyValue } from "@/components/app/copy-button"
import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { CreateDialog } from "@/components/app/create-dialog"
import { NewButton } from "@/components/app/new-button"
import { DangerZone } from "@/components/opngw/danger-zone"
import { DataTable } from "@/components/app/data-table"
import { EmptyState } from "@/components/opngw/empty-state"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { TocLayout } from "@/components/page/layouts"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { AppOverview } from "@/lib/app-overview"
import type { Translate } from "@/lib/i18n"
import type {
  Application,
  ApplicationDeployment,
  ApplicationInputs,
  ApplicationMetrics,
  ApplicationScale,
  ApplicationSecret,
  ApplicationSource,
  ComponentReplicas,
  DeploymentDns,
  DeploymentStatus,
  DnsProvider,
  EnvironmentView,
  GithubTrustList,
  ManagedRoute,
  Realm,
  RealmClient,
  ScaleState,
  WranglerTranslation,
} from "@/lib/types"

import {
  addGithubTrust,
  chooseSignIn,
  deleteApplication,
  deleteGithubTrust,
  deleteSecret,
  redeploy,
  removeDnsBinding,
  removePreview,
  restorePostgres,
  saveInputs,
  setDnsBinding,
  setReplicas,
  setSource,
  syncDeploymentDns,
  updateManifest,
} from "../actions"
import { RequestMetricsDetail } from "./request-metrics"

/** Everything the tabs of the application page show, loaded once by the page. */
export interface Context {
  t: Translate
  tenant: string
  app: Application
  inputs: ApplicationInputs
  secrets: ApplicationSecret[]
  source: ApplicationSource | null
  /** The newest deployment with containers and builds. */
  latest: ApplicationDeployment | null
  history: { deployments: ApplicationDeployment[]; total: number }
  directories: { realm: Realm; clients: RealmClient[] }[]
  /** Trust rules for GitHub Actions; only loaded for the settings tab. */
  github: GithubTrustList | null
  /** The connected Workers project's translation (opngw ADR-0122); only for the settings tab. */
  wrangler: WranglerTranslation | null
  page: number
  writable: boolean
  deployable: boolean
  dateTime: Intl.DateTimeFormat
  /** Routes, metrics and deployers; only loaded for the overview. */
  overview: AppOverview | null
  /** Environments, replicas and deployed OpenAPI documents; only loaded for their tab. */
  environments: {
    list: EnvironmentView[]
    replicas: ComponentReplicas[]
    /** `<environment>/<component>` of `api` components with a deployed OpenAPI document. */
    openapi: string[]
    /** The environment the metrics are of. */
    metricsEnvironment: string | null
    /** Null when the environment has none or they could not be read. */
    metrics: ApplicationMetrics | null
    /** The tenant's DNS providers that manage records, for the DNS binding (ADR-0168 §3). */
    dnsProviders: DnsProvider[]
  } | null
  /** Environments that scale to zero; only loaded for the overview and environments tabs. */
  scale: ApplicationScale[] | null
  /** "3 hours ago" for an ISO time. */
  ago: (iso: string) => string
  /** "1.5 min" for milliseconds. */
  duration: (ms: number) => string
  locale: string
  /** Status to show: replaced live deployments are "superseded". */
  shown: (d: ApplicationDeployment) => DeploymentStatus
  logs: {
    component?: string
    tail?: string
    /** Live tail (Server-Sent Events) instead of the last lines. */
    live: boolean
    /** Environment of the live tail. */
    environment: string
    result: {
      lines: { replica: number; stream: string; time: string; text: string }[]
      error?: string
    } | null
  }
}

const environmentOptions = (app: Application) =>
  app.environments.map((env) => ({ value: env, label: env }))

const Muted = ({ children }: { children: React.ReactNode }) => (
  <span className="text-muted-foreground">{children}</span>
)

const Names = ({ names }: { names: string[] }) =>
  names.length > 0 ? (
    <span className="flex flex-wrap gap-1">
      {names.map((name) => (
        <Badge key={name} variant="outline">
          {name}
        </Badge>
      ))}
    </span>
  ) : (
    <Muted>–</Muted>
  )

/** Inputs the manifest asks for before the first deployment (overview and environment tabs). */
function MissingInputs({ ctx }: { ctx: Context }) {
  const { t, inputs, app, tenant } = ctx
  if (inputs.missing.length === 0) return null
  const title = (
    <span className="flex items-center gap-2">
      <TriangleAlertIcon className="size-4 text-warning" />
      {t("apps.missing")}
    </span>
  )
  const description = t("apps.missingHint", {
    environment: inputs.environment,
  })
  if (!ctx.writable) {
    return (
      <SectionCard title={title} description={description}>
        <Names names={inputs.missing.map((m) => m.name)} />
      </SectionCard>
    )
  }
  return (
    <ActionForm
      title={title}
      description={description}
      action={saveInputs.bind(null, tenant, app.id, inputs.environment)}
      submit={t("apps.saveInputs")}
    >
      {inputs.missing.map((m) =>
        m.kind === "secret" ? (
          <TextField
            key={`s-${m.name}`}
            id={`missing-secret-${m.name}`}
            name={`secret.${m.name}`}
            label={m.description ?? m.name}
            description={<code className="font-mono text-xs">{m.name}</code>}
            type="password"
            autoComplete="off"
            required
          />
        ) : (
          <TextField
            key={`v-${m.name}`}
            id={`missing-variable-${m.name}`}
            name={`variable.${m.name}`}
            label={m.description ?? m.name}
            description={<code className="font-mono text-xs">{m.name}</code>}
            required
          />
        )
      )}
    </ActionForm>
  )
}

export function OverviewTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, latest, source, history } = ctx
  const base = `/t/${tenant}`
  const routes = ctx.overview?.routes ?? []
  const domains = appDomains(app, routes)
  const primary = domains.find((d) => !d.startsWith("*"))
  const people = ctx.overview?.people ?? {}
  const repository = source?.repository.replace(/^https:\/\/github\.com\//, "")
  return (
    <>
      <MissingInputs ctx={ctx} />
      <ContainerRestarts
        t={t}
        tenant={tenant}
        application={app.id}
        deployment={latest}
        dateTime={ctx.dateTime}
      />
      <HeapUsage t={t} deployment={latest} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-xl border bg-card px-4 py-3 text-sm shadow-xs md:flex-row md:items-center md:gap-4">
          <span className="flex min-w-0 items-center gap-2">
            <GlobeIcon className="size-4 shrink-0 text-muted-foreground" />
            {primary ? (
              <a
                href={`https://${primary}`}
                target="_blank"
                rel="noreferrer"
                className="truncate font-medium hover:underline"
              >
                {primary}
              </a>
            ) : (
              <Muted>{t("apps.noDomains")}</Muted>
            )}
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground">
            {latest ? (
              <>
                <DeploymentDot
                  status={latest.status}
                  label={t(`apps.status.${latest.status}`)}
                />
                <span className="truncate">
                  {latest.message ??
                    t("appOverview.deployedTo", {
                      environment: latest.environment,
                      status: t(`apps.status.${latest.status}`),
                    })}
                </span>
              </>
            ) : (
              t("apps.notDeployed")
            )}
          </span>
          <span className="flex flex-wrap items-center gap-2 text-muted-foreground">
            {source && repository && (
              <Badge variant="outline" className="gap-1 font-normal">
                <GitBranchIcon />
                {source.repository.startsWith("https://") ? (
                  <a
                    href={source.repository}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    {repository}
                  </a>
                ) : (
                  repository
                )}
                <span className="text-muted-foreground">@{source.branch}</span>
              </Badge>
            )}
            {latest?.commit_sha && (
              <CommitCell
                sha={latest.commit_sha}
                repository={source?.repository}
              />
            )}
            {latest?.created_by && people[latest.created_by] && (
              <span>
                {t("appOverview.by", { person: people[latest.created_by] })}
              </span>
            )}
            {latest && <span>{ctx.ago(latest.created_at)}</span>}
          </span>
        </div>

        <AppDiagram
          t={t}
          base={base}
          app={app}
          latest={latest}
          routes={routes}
          manifestHref="?tab=settings#manifest"
          scale={ctx.scale}
        />

        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <AppMetrics ctx={ctx} />
            <SectionCard
              title={t("apps.recentDeployments")}
              href="?tab=deployments"
              hrefLabel={t("apps.tab.deployments")}
              flush
            >
              {history.deployments.length === 0 ? (
                <p className="px-4 pb-4 text-muted-foreground">
                  {t("apps.noDeployments")}
                </p>
              ) : (
                <ul className="divide-y">
                  {history.deployments.slice(0, 5).map((d) => {
                    const status = ctx.shown(d)
                    const done =
                      d.status === "succeeded" || d.status === "failed"
                    const person = d.created_by
                      ? people[d.created_by]
                      : undefined
                    return (
                      <li
                        key={d.id}
                        className="flex flex-col gap-2 px-4 py-3 text-sm md:flex-row md:items-center md:gap-4"
                      >
                        <span className="flex shrink-0 items-center gap-1">
                          <code className="font-mono text-xs">
                            {d.id.slice(0, 8)}
                          </code>
                          <CopyButton value={d.id} label={t("apps.copyId")} />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                          {d.message ??
                            t("appOverview.deployedTo", {
                              environment: d.environment,
                              status: t(`apps.status.${status}`),
                            })}
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <DeploymentDot
                              status={status}
                              label={t(`apps.status.${status}`)}
                            />
                            {t(`apps.status.${status}`)}
                            {done && (
                              <Muted>
                                {ctx.duration(
                                  Date.parse(d.updated_at) -
                                    Date.parse(d.created_at)
                                )}
                              </Muted>
                            )}
                          </span>
                          <Badge
                            variant="outline"
                            className="font-normal"
                            render={<Link href="?tab=deployments" />}
                          >
                            {t("apps.builds")}
                            <ArrowUpRightIcon />
                          </Badge>
                          <Badge variant="secondary" className="font-normal">
                            {d.environment}
                          </Badge>
                          <Muted>
                            {person
                              ? `${t("appOverview.by", { person })} · `
                              : ""}
                            {ctx.ago(d.created_at)}
                          </Muted>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </SectionCard>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <DomainsAndRoutes ctx={ctx} />
            <ScaleCard ctx={ctx} />
          </div>
        </div>
      </div>
    </>
  )
}

/** Requests, server errors and p95 latency of the application's routes (traffic log). */
function AppMetrics({ ctx }: { ctx: Context }) {
  const { t, tenant, locale } = ctx
  const metrics = ctx.overview?.metrics ?? null
  const missing = ctx.overview?.metricsMissing ?? "unavailable"
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  })
  const link = <Link href={`/t/${tenant}/traffic`} />
  if (!metrics) {
    return (
      <MetricStrip
        title={t("appOverview.metrics")}
        period={t("appOverview.last24h")}
        link={link}
        hrefLabel={t("appOverview.openTraffic")}
      >
        <p className="p-4 text-sm text-muted-foreground">
          {missing === "no_routes"
            ? t("appOverview.metricsNoRoutes")
            : missing === "not_served"
              ? `${t("appOverview.metricsNotServed")} ${notServedReason(ctx)}`
              : t("appOverview.metricsUnavailable")}
        </p>
      </MetricStrip>
    )
  }
  const ms = (v: number | null) => (v === null ? "–" : `${number.format(v)} ms`)
  const label = (at: number) => time.format(new Date(at))
  // Without any request there is nothing to draw, not a series of zeros.
  const none = metrics.requests === 0
  const rate =
    metrics.requests > 0 ? (metrics.errors / metrics.requests) * 100 : 0
  const counted = metrics.source === "gateway"
  const strip = (
    <MetricStrip
      title={t("appOverview.metrics")}
      period={
        counted
          ? t(RANGE_PERIOD[metrics.range ?? "24h"], {
              environment: metrics.environment ?? "",
            })
          : metrics.sampled
            ? t("appOverview.since", { time: label(metrics.from) })
            : t("appOverview.last24h")
      }
      link={link}
      hrefLabel={t("appOverview.openTraffic")}
      footer={[
        counted
          ? t("appOverview.metricsCounted")
          : metrics.sampled
            ? t("appOverview.sampled", {
                count: number.format(metrics.requests),
              })
            : t("appOverview.metricsSource"),
        metrics.skipped > 0
          ? t("appOverview.skipped", { count: String(metrics.skipped) })
          : null,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <MetricCell
        label={t("appOverview.requests")}
        value={number.format(metrics.requests)}
        noDataLabel={t("appOverview.noData")}
        points={metrics.series.map((p) => ({
          label: label(p.at),
          value: none ? null : p.requests,
          display: number.format(p.requests),
        }))}
      />
      <MetricCell
        label={t("appOverview.serverErrors")}
        value={number.format(metrics.errors)}
        hint={
          metrics.requests > 0
            ? t("appOverview.errorRate", { rate: number.format(rate) })
            : undefined
        }
        tone={metrics.errors > 0 ? "danger" : "default"}
        noDataLabel={t("appOverview.noData")}
        points={metrics.series.map((p) => ({
          label: label(p.at),
          value: none ? null : p.errors,
          display: number.format(p.errors),
        }))}
      />
      <MetricCell
        label={t("appOverview.p95")}
        value={ms(metrics.p95)}
        hint={
          counted && metrics.p50 !== undefined
            ? t("appOverview.p50p99", {
                p50: ms(metrics.p50 ?? null),
                p99: ms(metrics.p99 ?? null),
              })
            : undefined
        }
        noDataLabel={t("appOverview.noData")}
        points={metrics.series.map((p) => ({
          label: label(p.at),
          value: p.p95,
          display: ms(p.p95),
        }))}
      />
    </MetricStrip>
  )
  if (!counted) return strip
  return (
    <>
      {strip}
      <RequestMetricsDetail ctx={ctx} metrics={metrics} />
    </>
  )
}

/** The metric strip's period per range of the gateway-counted metrics. */
const RANGE_PERIOD = {
  "1h": "appOverview.period.1h",
  "24h": "appOverview.period.24h",
  "7d": "appOverview.period.7d",
  "30d": "appOverview.period.30d",
} as const

const SCALE_TONE: Record<ScaleState, Tone> = {
  running: "success",
  stopping: "warning",
  idle: "neutral",
  starting: "info",
}

/** The sleep state of an environment that scales to zero. */
export function ScaleBadge({ t, state }: { t: Translate; state: ScaleState }) {
  return (
    <StatusBadge
      tone={SCALE_TONE[state]}
      pulse={state === "stopping" || state === "starting"}
    >
      {t(`appEnvs.scale.${state}`)}
    </StatusBadge>
  )
}

/**
 * Scale to zero per environment (ADR-0085): its state, the idle period, the components that sleep,
 * the last request and the cold starts. Environments without `scale_to_zero` always run.
 */
function ScaleCard({ ctx }: { ctx: Context }) {
  const { t, locale } = ctx
  const scale = ctx.scale
  if (!scale) return null
  const number = new Intl.NumberFormat(locale)
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
    maximumFractionDigits: 0,
  })
  return (
    <SectionCard
      title={t("appScale.title")}
      description={scale.length > 0 ? t("appScale.hint") : undefined}
      flush={scale.length > 0}
    >
      {scale.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("appScale.none")}</p>
      ) : (
        <ul className="divide-y">
          {scale.map((s) => (
            <li
              key={s.environment}
              className="flex flex-col gap-1.5 px-4 py-3 text-sm"
            >
              <span className="flex items-center gap-2">
                <LayersIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {s.environment}
                </span>
                <ScaleBadge t={t} state={s.state} />
              </span>
              <span className="pl-6 text-xs text-muted-foreground">
                {[
                  t("appScale.idleAfter", {
                    duration: ctx.duration(s.idle_seconds * 1000),
                  }),
                  s.last_activity_at
                    ? t("appScale.lastRequest", {
                        time: ctx.ago(s.last_activity_at),
                      })
                    : t("appScale.noRequest"),
                ].join(" · ")}
              </span>
              <span className="pl-6 text-xs text-muted-foreground">
                {[
                  t("appScale.coldStarts", {
                    count: number.format(s.cold_starts),
                  }),
                  s.last_cold_start_ms !== null
                    ? t("appEnvs.lastColdStart", {
                        duration: ms.format(s.last_cold_start_ms),
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span className="flex flex-wrap items-center gap-1 pl-6">
                <span className="text-xs text-muted-foreground">
                  {t("appScale.sleeping")}
                </span>
                <Names names={s.components} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

const ACCESS = ["public", "api_key", "oauth", "mtls", "zero_trust"] as const

/** Why the gateways serve none of the application's declared routes right now. */
function notServedReason({ t, latest }: Context): string {
  if (!latest) return t("appOverview.notServed.notDeployed")
  if (latest.status === "failed") return t("appOverview.notServed.failed")
  if (latest.status !== "succeeded" && latest.status !== "superseded") {
    return t("appOverview.notServed.deploying", {
      status: t(`apps.status.${latest.status}`),
    })
  }
  return t("appOverview.notServed.stopped")
}

/** Whether every environment of these routes is scaled to zero (or scaling down) right now. */
function asleep(ctx: Context, routes: ManagedRoute[]): boolean {
  const sleeping = new Set(
    (ctx.scale ?? [])
      .filter((s) => s.state === "idle" || s.state === "stopping")
      .map((s) => s.environment)
  )
  return routes.length > 0 && routes.every((r) => sleeping.has(r.environment))
}

/** Declared routes (`host/prefix`) by host, `*` for routes without a host. */
function declaredHosts(app: Application) {
  const hosts = new Map<string, { prefix: string; component: string }[]>()
  for (const c of app.components) {
    for (const route of c.routes) {
      const slash = route.indexOf("/")
      const host = (slash < 0 ? route : route.slice(0, slash)) || "*"
      const prefix = slash < 0 ? "/" : route.slice(slash)
      hosts.set(host, [
        ...(hosts.get(host) ?? []),
        { prefix, component: c.name },
      ])
    }
  }
  return [...hosts]
}

function HostLabel({ t, host }: { t: Context["t"]; host: string }) {
  return host === "*" ? (
    <span className="min-w-0 flex-1 truncate font-mono text-xs">
      {t("appOverview.anyHost")}
    </span>
  ) : (
    <a
      href={`https://${host}`}
      target="_blank"
      rel="noreferrer"
      className="min-w-0 flex-1 truncate font-mono text-xs hover:underline"
    >
      {host}
    </a>
  )
}

/** The hosts the gateways serve for the application, with their paths and access. */
function DomainsAndRoutes({ ctx }: { ctx: Context }) {
  const { t, app } = ctx
  const routes = ctx.overview?.routes ?? []
  const hosts = [...new Set(routes.map((r) => r.host ?? "*"))]
  const declared = declaredHosts(app)
  return (
    <SectionCard
      title={t("appOverview.domainsAndRoutes")}
      description={
        routes.length === 0 && declared.length > 0
          ? `${t("appOverview.notLive")} ${notServedReason(ctx)}`
          : undefined
      }
      flush
    >
      {routes.length === 0 ? (
        declared.length === 0 ? (
          <p className="px-4 pb-4 text-muted-foreground">
            {t("appOverview.noRoutes")}
          </p>
        ) : (
          <ul className="divide-y">
            {declared.map(([host, own]) => (
              <li key={host} className="flex flex-col gap-2 px-4 py-3">
                <span className="flex items-center gap-2">
                  <GlobeIcon className="size-4 shrink-0 text-muted-foreground" />
                  <HostLabel t={t} host={host} />
                  <StatusBadge tone="neutral">
                    {t("appOverview.notServing")}
                  </StatusBadge>
                </span>
                <ul className="flex flex-col gap-1.5 pl-6">
                  {own.map((d) => (
                    <li
                      key={`${d.component}|${d.prefix}`}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <code className="font-mono text-xs">{d.prefix}</code>
                      <Badge variant="outline" className="font-normal">
                        {d.component}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )
      ) : (
        <ul className="divide-y">
          {hosts.map((host) => {
            const own = routes.filter((r) => (r.host ?? "*") === host)
            const serving = own.some((r) => r.targets > 0)
            const sleeping = !serving && asleep(ctx, own)
            return (
              <li key={host} className="flex flex-col gap-2 px-4 py-3">
                <span className="flex items-center gap-2">
                  <GlobeIcon className="size-4 shrink-0 text-muted-foreground" />
                  <HostLabel t={t} host={host} />
                  <StatusBadge
                    tone={
                      serving ? "success" : sleeping ? "neutral" : "warning"
                    }
                  >
                    {serving
                      ? t("appOverview.serving")
                      : sleeping
                        ? t("appOverview.asleep")
                        : t("appOverview.noTargets")}
                  </StatusBadge>
                </span>
                <ul className="flex flex-col gap-1.5 pl-6">
                  {own.map((r) => (
                    <li
                      key={`${r.environment}|${r.prefix}`}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <code className="font-mono text-xs">{r.prefix}</code>
                      <Badge variant="secondary" className="font-normal">
                        {r.environment}
                      </Badge>
                      {ACCESS.filter((a) => r.access.includes(a)).map((a) => (
                        <Badge
                          key={a}
                          variant="outline"
                          className="font-normal"
                        >
                          {t(`appOverview.access.${a}`)}
                        </Badge>
                      ))}
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}

/** Deployments that do not change any more. */
const FINISHED = new Set<DeploymentStatus>([
  "succeeded",
  "failed",
  "superseded",
])

const SCHEMA_REASONS = new Set(["managed_elsewhere", "differs", "in_use"])
const ENTRY_KINDS = new Set(["role", "group", "attribute"])

/** `role:admin` as "role admin" (opngw ADR-0076 addendum "directory schema"). */
function schemaEntry(entry: string, t: Translate) {
  const at = entry.indexOf(":")
  const kind = entry.slice(0, at)
  if (at < 0 || !ENTRY_KINDS.has(kind)) return entry
  return t(`apps.warning.entry.${kind as "role" | "group" | "attribute"}`, {
    name: entry.slice(at + 1),
  })
}

/** What a live deployment could not apply: withheld routes, directory schema entries. */
function DeploymentWarnings({
  warnings,
  t,
}: {
  warnings?: ApplicationDeployment["warnings"]
  t: Translate
}) {
  if (!warnings?.length) return null
  return (
    <ul className="flex max-w-xs flex-col gap-1">
      {warnings.map((w, i) => {
        const schema = w.code === "directory_schema"
        const heap = w.code === "isolate_heap_oom" ? heapWarning(w) : null
        return (
          <li
            key={i}
            className="flex items-start gap-1.5 text-xs whitespace-normal"
          >
            <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-warning" />
            <span className="flex flex-col">
              <span>
                {heap
                  ? heap.recommended
                    ? t("apps.warning.heap.recommend", {
                        components: heap.components.join(", "),
                        memory: heap.recommended,
                      })
                    : t("apps.warning.heap.largest", {
                        components: heap.components.join(", "),
                      })
                  : schema && SCHEMA_REASONS.has(w.reason)
                    ? t(
                        `apps.warning.schema.${w.reason as "managed_elsewhere" | "differs" | "in_use"}`,
                        { directory: w.directory }
                      )
                    : w.message}
              </span>
              {schema && w.entries && w.entries.length > 0 && (
                <span className="text-muted-foreground">
                  {w.entries.map((e) => schemaEntry(e, t)).join(", ")}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The commit page of `sha` in `repository`, for GitHub only (other hosts have their own URL
 * patterns, and their repositories may not be public); null otherwise.
 */
export function commitUrl(
  repository: string | undefined,
  sha: string
): string | null {
  const match = repository?.match(
    /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/
  )
  if (!match || !/^[0-9a-f]{40}$/.test(sha)) return null
  return `https://github.com/${match[1]}/${match[2]}/commit/${sha}`
}

/** A deployment's commit: seven characters, linked on GitHub; "–" without one. */
function CommitCell({
  sha,
  repository,
}: {
  sha: string | null
  repository: string | undefined
}) {
  if (!sha) return <span className="text-muted-foreground">–</span>
  const short = (
    <code className="font-mono text-xs" title={sha}>
      {sha.slice(0, 7)}
    </code>
  )
  const url = commitUrl(repository, sha)
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 hover:underline"
    >
      <GitCommitHorizontalIcon className="size-3.5 text-muted-foreground" />
      {short}
    </a>
  ) : (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <GitCommitHorizontalIcon className="size-3.5" />
      {short}
    </span>
  )
}

export function DeploymentsTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, history, latest, dateTime } = ctx
  return (
    <>
      <ContainerRestarts
        t={t}
        tenant={tenant}
        application={app.id}
        deployment={latest}
        dateTime={dateTime}
      />
      <SectionCard
        title={t("apps.deployments")}
        description={t("apps.deploymentsHint")}
        flush
      >
        <DataTable
          bare
          id="app-deployments"
          // The API has no sort: these headers sort only the loaded page in the browser.
          columns={[
            {
              id: "environment",
              header: t("apps.environment"),
              sortable: true,
            },
            { id: "id", header: "ID" },
            { id: "commit", header: t("apps.commit") },
            { id: "status", header: t("apps.status"), sortable: true },
            { id: "images", header: t("apps.images") },
            { id: "deployedAt", header: t("apps.deployedAt"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("apps.noDeployments")}
          emptyIcon={RocketIcon}
          rows={history.deployments.map((d) => ({
            id: d.id,
            sortValues: {
              environment: d.environment,
              status: ctx.shown(d),
              deployedAt: d.created_at,
            },
            cells: {
              environment: (
                <NameCell icon={RocketIcon}>{d.environment}</NameCell>
              ),
              id: (
                <code
                  className="font-mono text-xs text-muted-foreground"
                  title={d.id}
                >
                  {d.id.slice(-8)}
                </code>
              ),
              commit: (
                <CommitCell
                  sha={d.commit_sha}
                  repository={ctx.source?.repository}
                />
              ),
              status: (
                <div className="flex flex-col items-start gap-1">
                  <DeploymentBadge
                    status={ctx.shown(d)}
                    label={t(`apps.status.${ctx.shown(d)}`)}
                  />
                  {d.message && (
                    <span className="max-w-xs text-xs whitespace-normal text-muted-foreground">
                      {d.message}
                    </span>
                  )}
                  <DeploymentWarnings warnings={d.warnings} t={t} />
                </div>
              ),
              images: (
                <code className="block max-w-sm font-mono text-xs whitespace-normal text-muted-foreground">
                  {Object.entries(d.images)
                    .map(([c, image]) => `${c}: ${shortImage(image)}`)
                    .join(", ") || "–"}
                </code>
              ),
              deployedAt: (
                <span className="whitespace-nowrap text-muted-foreground">
                  {dateTime.format(new Date(d.created_at))}
                </span>
              ),
              actions:
                ctx.writable && d.status !== "pending" ? (
                  <div className="flex items-center justify-end gap-1">
                    <ActionForm
                      action={redeploy.bind(
                        null,
                        tenant,
                        app.id,
                        d.id,
                        "deployment"
                      )}
                      submit={t("apps.rollback")}
                      confirm={
                        d.commit_sha
                          ? t("apps.rollbackConfirm", {
                              commit: d.commit_sha.slice(0, 7),
                            })
                          : t("apps.rollbackConfirmNoCommit")
                      }
                      icon={<RotateCcwIcon />}
                    />
                    <ActionForm
                      action={redeploy.bind(
                        null,
                        tenant,
                        app.id,
                        d.id,
                        "current"
                      )}
                      submit={t("apps.redeployCurrent")}
                      confirm={t("apps.redeployCurrentConfirm")}
                      icon={<FileCodeIcon />}
                    />
                  </div>
                ) : null,
            },
          }))}
        />
      </SectionCard>
      <Pager
        page={ctx.page}
        total={history.total}
        params={{ tab: "deployments" }}
      />
      {latest?.dns && <DeploymentDnsCard ctx={ctx} dns={latest.dns} />}
      {latest && !FINISHED.has(latest.status) ? (
        <LiveDeployment
          key={latest.id}
          url={`/t/${tenant}/applications/${app.id}/deployments/${latest.id}/events`}
          initial={latest}
        />
      ) : (
        latest?.builds &&
        latest.builds.length > 0 && (
          <SectionCard
            title={t("apps.builds")}
            description={t("apps.buildsHint")}
            flush
          >
            <ul className="divide-y">
              {latest.builds.map((b) => (
                <li key={b.component}>
                  <details className="group/build [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3 transition-colors hover:bg-muted/50">
                      <code className="font-mono text-xs">{b.component}</code>
                      <StatusBadge
                        tone={
                          b.status === "failed"
                            ? "danger"
                            : b.status === "succeeded"
                              ? "success"
                              : "warning"
                        }
                        pulse={b.status === "running"}
                      >
                        {t(`apps.build.${b.status}`)}
                      </StatusBadge>
                      {b.error && (
                        <span className="text-xs text-destructive">
                          {b.error}
                        </span>
                      )}
                    </summary>
                    <Code
                      value={b.log || "–"}
                      size="sm"
                      className="mx-4 mb-4 w-auto"
                      contentClassName="max-h-96"
                    />
                  </details>
                </li>
              ))}
            </ul>
          </SectionCard>
        )
      )}
    </>
  )
}

const ENVIRONMENT_ICON = {
  production: GlobeIcon,
  branch: GitBranchIcon,
  previews: LayersIcon,
  preview: GitPullRequestIcon,
} as const

/** Production, branch and preview environments with their last deployment, and replicas. */
export function EnvironmentsTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant } = ctx
  const list = ctx.environments?.list ?? []
  const openapi = new Set(ctx.environments?.openapi ?? [])
  const documents = (environment: string) =>
    app.components
      .filter((c) => openapi.has(`${environment}/${c.name}`))
      .map((c) => c.name)
  // The KV browser, the queues (ADR-0090) and the Durable Objects (ADR-0091) of a deployed
  // environment; strings, as lib/types does not list durable_object yet.
  const kinds = new Set<string>(app.resources.map((r) => r.kind))
  const stores = (environment: string, live: boolean) =>
    live
      ? [
          ...(kinds.has("kv")
            ? [
                {
                  key: "kv",
                  icon: KeyRoundIcon,
                  label: t("appKv.title"),
                  href: `/t/${tenant}/applications/${app.id}/kv?${new URLSearchParams({ env: environment })}`,
                },
              ]
            : []),
          ...(kinds.has("queue")
            ? [
                {
                  key: "queues",
                  icon: ListOrderedIcon,
                  label: t("appQueues.title"),
                  href: `/t/${tenant}/applications/${app.id}/queues?${new URLSearchParams({ env: environment })}`,
                },
              ]
            : []),
          ...(kinds.has("browser")
            ? [
                {
                  key: "browser",
                  icon: MonitorPlayIcon,
                  label: t("appBrowser.title"),
                  href: `/t/${tenant}/applications/${app.id}/browser?${new URLSearchParams({ env: environment })}`,
                },
              ]
            : []),
          ...(kinds.has("sqlite") || kinds.has("postgres")
            ? [
                {
                  key: "changes",
                  icon: ActivityIcon,
                  label: t("appChanges.title"),
                  href: `/t/${tenant}/applications/${app.id}/changes?${new URLSearchParams({ env: environment })}`,
                },
              ]
            : []),
          ...(kinds.has("durable_object")
            ? [
                {
                  key: "objects",
                  icon: BoxesIcon,
                  label: t("appObjects.title"),
                  href: `/t/${tenant}/applications/${app.id}/objects?${new URLSearchParams({ env: environment })}`,
                },
              ]
            : []),
        ]
      : []
  return (
    <>
      <EnvironmentMetrics ctx={ctx} />
      <SectionCard
        title={t("appEnvs.title")}
        description={t("appEnvs.hint")}
        flush
      >
        <DataTable
          bare
          id="app-environments"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            { id: "source", header: t("appEnvs.source") },
            { id: "urls", header: t("appEnvs.urls") },
            ...(ctx.scale
              ? [{ id: "scale", header: t("appScale.title") }]
              : []),
            {
              id: "deployment",
              header: t("appEnvs.lastDeployment"),
              sortable: true,
            },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("appEnvs.empty")}
          emptyIcon={LayersIcon}
          rows={list.map((e) => {
            const docs = documents(e.name)
            const data = stores(e.name, e.live !== null)
            const sleep = ctx.scale?.find((s) => s.environment === e.name)
            return {
              id: e.name,
              sortValues: {
                name: e.name,
                deployment: e.deployment?.updated_at ?? "",
              },
              cells: {
                name: (
                  <NameCell
                    icon={ENVIRONMENT_ICON[e.kind]}
                    extra={
                      <Badge variant="secondary" className="font-normal">
                        {t(`appEnvs.kind.${e.kind}`)}
                      </Badge>
                    }
                  >
                    {e.name}
                  </NameCell>
                ),
                source: e.pull_request ? (
                  <a
                    href={e.pull_request.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block max-w-xs truncate hover:underline"
                    title={e.pull_request.title}
                  >
                    #{e.pull_request.number} {e.pull_request.title}
                  </a>
                ) : e.branch ? (
                  <code className="font-mono text-xs">{e.branch}</code>
                ) : (
                  <Muted>–</Muted>
                ),
                urls:
                  e.urls.length > 0 || docs.length > 0 || data.length > 0 ? (
                    <span className="flex flex-col items-start gap-1">
                      {e.urls.map((url) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-xs hover:underline"
                        >
                          {url.replace(/^https?:\/\//, "")}
                        </a>
                      ))}
                      {docs.length > 0 && (
                        <span className="flex flex-wrap gap-1">
                          {docs.map((component) => (
                            <Badge
                              key={component}
                              variant="outline"
                              className="font-normal"
                              render={
                                <a
                                  href={`/t/${tenant}/applications/${app.id}/openapi/${encodeURIComponent(e.name)}/${encodeURIComponent(component)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={t("appEnvs.openapiHint", {
                                    component,
                                  })}
                                />
                              }
                            >
                              <FileJsonIcon />
                              {docs.length > 1
                                ? `${t("appEnvs.openapi")} · ${component}`
                                : t("appEnvs.openapi")}
                            </Badge>
                          ))}
                        </span>
                      )}
                      {data.length > 0 && (
                        <span className="flex flex-wrap gap-1">
                          {data.map((d) => (
                            <Badge
                              key={d.key}
                              variant="outline"
                              className="font-normal"
                              render={<Link href={d.href} />}
                            >
                              <d.icon />
                              {d.label}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </span>
                  ) : (
                    <Muted>–</Muted>
                  ),
                scale: sleep ? (
                  <div className="flex flex-col items-start gap-1">
                    <ScaleBadge t={t} state={sleep.state} />
                    <span className="text-xs whitespace-nowrap text-muted-foreground">
                      {t("appScale.idleAfter", {
                        duration: ctx.duration(sleep.idle_seconds * 1000),
                      })}
                    </span>
                  </div>
                ) : (
                  <Muted>{t("appScale.alwaysOn")}</Muted>
                ),
                deployment: e.deployment ? (
                  <div className="flex flex-col items-start gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <DeploymentBadge
                        status={e.deployment.status}
                        label={t(`apps.status.${e.deployment.status}`)}
                      />
                      <Muted>
                        <span
                          className="whitespace-nowrap"
                          title={ctx.dateTime.format(
                            new Date(e.deployment.updated_at)
                          )}
                        >
                          {ctx.ago(e.deployment.updated_at)}
                        </span>
                      </Muted>
                    </span>
                    {e.deployment.message && (
                      <span className="max-w-xs text-xs whitespace-normal text-muted-foreground">
                        {e.deployment.message}
                      </span>
                    )}
                  </div>
                ) : (
                  <Muted>{t("apps.notDeployed")}</Muted>
                ),
                actions:
                  ctx.deployable && e.kind === "preview" && e.pull_request ? (
                    <ActionForm
                      action={removePreview.bind(
                        null,
                        tenant,
                        app.id,
                        e.pull_request.number
                      )}
                      submit={t("appEnvs.removePreview")}
                      confirm={t("appEnvs.removePreviewConfirm", {
                        number: String(e.pull_request.number),
                      })}
                      success={t("appEnvs.previewRemoved")}
                      icon={<Trash2Icon />}
                      variant="destructive"
                    />
                  ) : null,
              },
            }
          })}
        />
      </SectionCard>
      <DnsBindingsCard ctx={ctx} />
      <ReplicasCard ctx={ctx} />
    </>
  )
}

const DNS_TONE: Record<DeploymentDns["state"], Tone> = {
  synced: "success",
  pending: "warning",
  conflict: "warning",
  error: "danger",
}

const DNS_ACTION_TONE: Record<
  DeploymentDns["records"][number]["action"],
  Tone
> = {
  create: "success",
  update: "success",
  unchanged: "neutral",
  delete: "info",
  pending: "warning",
  conflict: "warning",
  skipped: "neutral",
  error: "danger",
}

/**
 * The DNS status of the newest deployment (opngw ADR-0168 §3): one row per record with what the
 * sync did, and a button that syncs again (provider failures never fail the deployment).
 */
function DeploymentDnsCard({ ctx, dns }: { ctx: Context; dns: DeploymentDns }) {
  const { t, app, tenant, latest } = ctx
  return (
    <SectionCard
      title={t("appDns.status")}
      description={t("appDns.statusHint", {
        time: ctx.dateTime.format(new Date(dns.synced_at)),
      })}
      action={
        <span className="flex items-center gap-2">
          <StatusBadge tone={DNS_TONE[dns.state]}>
            {t(`appDns.state.${dns.state}`)}
          </StatusBadge>
          {ctx.writable && latest?.status === "succeeded" && (
            <ActionForm
              action={syncDeploymentDns.bind(null, tenant, app.id, latest.id)}
              submit={t("appDns.sync")}
              success={t("appDns.synced")}
              icon={<RotateCcwIcon />}
              size="sm"
              variant="outline"
            />
          )}
        </span>
      }
      flush
    >
      <DataTable
        bare
        id="app-deployment-dns"
        columns={[
          { id: "name", header: t("appDns.record"), sortable: true },
          { id: "type", header: t("appDns.type") },
          { id: "action", header: t("appDns.result"), sortable: true },
          { id: "detail", header: t("appDns.detail") },
        ]}
        empty={t("appDns.noRecords")}
        emptyIcon={GlobeIcon}
        rows={dns.records.map((r, index) => ({
          id: `${r.name}/${r.type}/${index}`,
          sortValues: { name: r.name, action: r.action },
          cells: {
            name: r.name ? (
              <code className="font-mono text-xs">{r.name}</code>
            ) : (
              <Muted>–</Muted>
            ),
            type: r.type ? (
              <code className="font-mono text-xs">{r.type}</code>
            ) : (
              <Muted>–</Muted>
            ),
            action: (
              <StatusBadge tone={DNS_ACTION_TONE[r.action]}>
                {t(`appDns.action.${r.action}`)}
              </StatusBadge>
            ),
            detail: r.detail ? (
              <span className="max-w-md text-xs whitespace-normal text-muted-foreground">
                {r.detail}
              </span>
            ) : (
              <Muted>–</Muted>
            ),
          },
        }))}
      />
    </SectionCard>
  )
}

/**
 * The DNS binding of each environment (opngw ADR-0168 §3): a DNS provider of the tenant and a
 * zone. A binding declared in opngw.yaml is shown, not edited; pull request previews are never
 * published.
 */
function DnsBindingsCard({ ctx }: { ctx: Context }) {
  const { t, app, tenant } = ctx
  const providers = ctx.environments?.dnsProviders ?? []
  const environments = (ctx.environments?.list ?? []).filter(
    (e) => e.kind === "production" || e.kind === "branch"
  )
  return (
    <SectionCard title={t("appDns.title")} description={t("appDns.hint")} flush>
      <DataTable
        bare
        id="app-dns-bindings"
        columns={[
          { id: "environment", header: t("apps.environment"), sortable: true },
          { id: "binding", header: t("appDns.binding") },
          ...(ctx.writable
            ? [
                {
                  id: "actions",
                  header: "",
                  align: "right" as const,
                  className: "w-0",
                },
              ]
            : []),
        ]}
        empty={t("appEnvs.empty")}
        emptyIcon={GlobeIcon}
        rows={environments.map((e) => {
          const binding = e.dns ?? null
          const fromManifest = binding?.source === "manifest"
          return {
            id: e.name,
            sortValues: { environment: e.name },
            cells: {
              environment: (
                <NameCell icon={ENVIRONMENT_ICON[e.kind]}>{e.name}</NameCell>
              ),
              binding: binding ? (
                <span className="flex flex-col items-start gap-1">
                  <span className="text-sm">
                    {binding.provider || binding.provider_id} ·{" "}
                    <code className="font-mono text-xs">{binding.zone}</code>
                  </span>
                  {fromManifest && (
                    <span className="text-xs text-muted-foreground">
                      {t("appDns.fromManifest", { environment: e.name })}
                    </span>
                  )}
                </span>
              ) : (
                <Muted>{t("appDns.none")}</Muted>
              ),
              actions:
                ctx.writable && !fromManifest ? (
                  providers.length === 0 ? (
                    <Muted>{t("appDns.noProviders")}</Muted>
                  ) : (
                    <span className="flex items-end justify-end gap-1">
                      <ActionForm
                        action={setDnsBinding.bind(
                          null,
                          tenant,
                          app.id,
                          e.name
                        )}
                        submit={t("appDns.save")}
                        size="sm"
                        variant="outline"
                        success={t("appDns.saved")}
                        className="flex-row items-end gap-2"
                      >
                        <div className="w-40">
                          <SelectField
                            id={`dns-provider-${e.name}`}
                            name="provider"
                            label={t("appDns.provider")}
                            required
                            defaultValue={
                              binding?.provider_id ?? providers[0].id
                            }
                            options={providers.map((p) => ({
                              value: p.id,
                              label: p.name,
                            }))}
                          />
                        </div>
                        <div className="w-44">
                          <TextField
                            id={`dns-zone-${e.name}`}
                            name="zone"
                            label={t("appDns.zone")}
                            required
                            placeholder="example.com"
                            defaultValue={binding?.zone ?? ""}
                            className="h-8 font-mono"
                          />
                        </div>
                      </ActionForm>
                      {binding && (
                        <ActionForm
                          action={removeDnsBinding.bind(
                            null,
                            tenant,
                            app.id,
                            e.name
                          )}
                          submit={t("appDns.remove")}
                          confirm={t("appDns.removeConfirm", {
                            environment: e.name,
                          })}
                          success={t("appDns.removed")}
                          icon={<Trash2Icon />}
                          variant="destructive"
                        />
                      )}
                    </span>
                  )
                ) : null,
            },
          }
        })}
      />
    </SectionCard>
  )
}

/** Ready replicas, failing containers and scale to zero of one environment (URL param `metrics`). */
function EnvironmentMetrics({ ctx }: { ctx: Context }) {
  const { t, locale } = ctx
  const environments = (ctx.environments?.list ?? []).filter(
    (e) => e.kind !== "previews"
  )
  const environment = ctx.environments?.metricsEnvironment
  if (!environment) return null
  const metrics = ctx.environments?.metrics ?? null
  const number = new Intl.NumberFormat(locale)
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
    maximumFractionDigits: 0,
  })
  const picker =
    environments.length > 1 ? (
      <form method="get" className="flex items-center gap-2">
        <input type="hidden" name="tab" value="environments" />
        <NativeSelect
          name="metrics"
          size="sm"
          defaultValue={environment}
          aria-label={t("apps.environment")}
        >
          {environments.map((e) => (
            <NativeSelectOption key={e.name} value={e.name}>
              {e.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline" size="sm">
          {t("appEnvs.showMetrics")}
        </Button>
      </form>
    ) : undefined
  return (
    <MetricStrip title={t("appEnvs.metrics")} period={picker ?? environment}>
      {!metrics ? (
        <p className="p-4 text-sm text-muted-foreground">
          {t("appEnvs.metricsUnavailable")}
        </p>
      ) : metrics.components.length === 0 && !metrics.scale ? (
        <p className="p-4 text-sm text-muted-foreground">
          {t("appEnvs.metricsNone")}
        </p>
      ) : (
        <>
          {metrics.components.map((c) => (
            <MetricCell
              key={c.component}
              label={c.component}
              value={`${number.format(c.ready)}/${number.format(c.replicas)}`}
              hint={
                c.failing > 0
                  ? [
                      t("appEnvs.failing", { count: number.format(c.failing) }),
                      c.message,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : (c.message ??
                    t("appEnvs.readyOf", {
                      running: number.format(c.running),
                    }))
              }
              tone={
                c.failing > 0
                  ? "danger"
                  : c.ready < c.replicas
                    ? "warning"
                    : "default"
              }
            />
          ))}
          {metrics.scale && (
            <MetricCell
              label={t("appEnvs.coldStarts")}
              value={number.format(metrics.scale.cold_starts)}
              hint={[
                t(`appEnvs.scale.${metrics.scale.state}`),
                metrics.scale.last_cold_start_ms !== null
                  ? t("appEnvs.lastColdStart", {
                      duration: ms.format(metrics.scale.last_cold_start_ms),
                    })
                  : null,
                metrics.scale.last_activity_at
                  ? t("appEnvs.lastActivity", {
                      time: ctx.ago(metrics.scale.last_activity_at),
                    })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          )}
        </>
      )}
    </MetricStrip>
  )
}

/** Replicas per environment and component: manifest, override and what runs (ADR-0082). */
function ReplicasCard({ ctx }: { ctx: Context }) {
  const { t, app, tenant } = ctx
  const replicas = ctx.environments?.replicas ?? []
  const key = (r: ComponentReplicas) => `${r.environment}/${r.component}`
  return (
    <SectionCard
      title={t("appEnvs.replicas")}
      description={t("appEnvs.replicasHint")}
      flush
    >
      <DataTable
        bare
        id="app-replicas"
        columns={[
          {
            id: "environment",
            header: t("apps.environment"),
            sortable: true,
          },
          { id: "component", header: t("apps.component"), sortable: true },
          { id: "manifest", header: t("appEnvs.manifest"), align: "right" },
          { id: "override", header: t("appEnvs.override"), align: "right" },
          { id: "running", header: t("appEnvs.running"), align: "right" },
          ...(ctx.deployable
            ? [
                {
                  id: "actions",
                  header: "",
                  align: "right" as const,
                  className: "w-0",
                },
              ]
            : []),
        ]}
        empty={t("appEnvs.noReplicas")}
        emptyIcon={BoxesIcon}
        rows={replicas.map((r) => ({
          id: key(r),
          sortValues: { environment: r.environment, component: r.component },
          cells: {
            environment: <NameCell icon={LayersIcon}>{r.environment}</NameCell>,
            component: <code className="font-mono text-xs">{r.component}</code>,
            manifest: <span className="tabular-nums">{r.manifest}</span>,
            override:
              r.override === null ? (
                <Muted>–</Muted>
              ) : (
                <span className="font-medium tabular-nums">{r.override}</span>
              ),
            running: <span className="tabular-nums">{r.replicas}</span>,
            actions: ctx.deployable ? (
              <span className="flex items-end justify-end gap-1">
                <ActionForm
                  action={setReplicas.bind(
                    null,
                    tenant,
                    app.id,
                    r.environment,
                    r.component
                  )}
                  submit={t("appEnvs.setReplicas")}
                  size="sm"
                  variant="outline"
                  success={t("appEnvs.replicasSaved")}
                  className="flex-row items-end gap-2"
                >
                  <div className="w-20">
                    <TextField
                      id={`replicas-${key(r)}`}
                      name="replicas"
                      label={
                        <span className="sr-only">
                          {t("appEnvs.replicasFor", {
                            component: r.component,
                            environment: r.environment,
                          })}
                        </span>
                      }
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      step={1}
                      required
                      defaultValue={r.override ?? r.replicas}
                      className="h-8 tabular-nums"
                    />
                  </div>
                </ActionForm>
                {r.override !== null && (
                  <ActionForm
                    action={setReplicas.bind(
                      null,
                      tenant,
                      app.id,
                      r.environment,
                      r.component
                    )}
                    submit={t("appEnvs.resetReplicas")}
                    success={t("appEnvs.replicasSaved")}
                    icon={<RotateCcwIcon />}
                  />
                )}
              </span>
            ) : null,
          },
        }))}
      />
    </SectionCard>
  )
}

export function LogsTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, history, logs } = ctx
  if (history.total === 0) {
    return <EmptyState icon={TerminalIcon} title={t("apps.noDeployments")} />
  }
  const result = logs.result
  const components = app.components
    .filter((c) => c.kind !== "workflow")
    .map((c) => ({ value: c.name, label: c.name }))
  const component = logs.component ?? components[0]?.value
  const keep = new URLSearchParams({ tab: "logs" })
  if (logs.component) keep.set("logs", logs.component)
  if (!logs.live) keep.set("live", "1")
  const stream =
    logs.live && component
      ? `/t/${tenant}/applications/${app.id}/logs/stream?${new URLSearchParams({
          environment: logs.environment,
          component,
        })}`
      : null
  return (
    <SectionCard
      title={t("apps.logs")}
      description={logs.live ? t("apps.liveHint") : t("apps.logsHint")}
      action={
        <Button
          variant={logs.live ? "secondary" : "outline"}
          size="sm"
          nativeButton={false}
          render={<Link href={`?${keep}`} />}
        >
          <RadioIcon data-icon="inline-start" />
          {logs.live ? t("apps.liveStop") : t("apps.live")}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value="logs" />
          {logs.live && (
            <>
              <input type="hidden" name="live" value="1" />
              <div className="w-full sm:w-56">
                <SelectField
                  name="environment"
                  label={t("apps.environment")}
                  defaultValue={logs.environment}
                  options={environmentOptions(app)}
                />
              </div>
            </>
          )}
          <div className="w-full sm:w-56">
            <SelectField
              name="logs"
              label={t("apps.component")}
              defaultValue={component}
              options={components}
            />
          </div>
          {!logs.live && (
            <div className="w-full sm:w-44">
              <SelectField
                name="tail"
                label={t("apps.logLines")}
                defaultValue={logs.tail ?? "200"}
                options={["100", "200", "500", "1000"].map((n) => ({
                  value: n,
                  label: n,
                }))}
              />
            </div>
          )}
          <Button type="submit" variant="outline">
            <TerminalIcon data-icon="inline-start" />
            {t("apps.showLogs")}
          </Button>
        </form>
        {stream && <LiveLogs key={stream} url={stream} />}
        {!logs.live && result?.error && (
          <p className="text-sm text-destructive">{result.error}</p>
        )}
        {!logs.live && result && !result.error && (
          <Code
            value={
              result.lines.length === 0
                ? t("apps.noLogs")
                : result.lines
                    .map(
                      (l) =>
                        `${l.time.slice(0, 19).replace("T", " ")} #${l.replica}${l.stream === "stderr" ? " !" : "  "} ${l.text}`
                    )
                    .join("\n")
            }
            size="sm"
            copy={result.lines.length > 0}
            contentClassName="max-h-[32rem]"
          />
        )}
      </div>
    </SectionCard>
  )
}

export function EnvironmentTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, inputs, secrets, dateTime } = ctx
  const day = new Intl.DateTimeFormat(dateTime.resolvedOptions().locale, {
    dateStyle: "medium",
  })
  const newSecret = ctx.writable && (
    <NewButton
      href={`/t/${tenant}/applications/${app.id}/secrets/new?environment=${encodeURIComponent(inputs.environment)}`}
      variant="outline"
      size="sm"
    >
      {t("apps.setSecret")}
    </NewButton>
  )
  return (
    <>
      <MissingInputs ctx={ctx} />
      {inputs.variables.length > 0 &&
        (ctx.writable ? (
          <ActionForm
            title={t("apps.variables")}
            description={t("apps.variablesHint", {
              environment: inputs.environment,
            })}
            action={saveInputs.bind(null, tenant, app.id, inputs.environment)}
            submit={t("apps.saveInputs")}
          >
            {inputs.variables.map((v) => (
              <TextField
                key={v.name}
                id={`variable-${v.name}`}
                name={`variable.${v.name}`}
                label={<code className="font-mono text-xs">{v.name}</code>}
                description={v.description ?? undefined}
                defaultValue={v.value ?? ""}
                placeholder={v.default ?? ""}
              />
            ))}
          </ActionForm>
        ) : (
          <SectionCard
            title={t("apps.variables")}
            description={t("apps.variablesHint", {
              environment: inputs.environment,
            })}
            flush
          >
            <DataTable
              bare
              id="app-variables"
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "value", header: t("apps.value") },
              ]}
              empty="–"
              emptyIcon={VariableIcon}
              rows={inputs.variables.map((v) => ({
                id: v.name,
                sortValues: { name: v.name },
                cells: {
                  name: <NameCell icon={VariableIcon}>{v.name}</NameCell>,
                  value: v.value ?? v.default ?? "–",
                },
              }))}
            />
          </SectionCard>
        ))}
      <SectionCard
        title={t("apps.secrets")}
        description={t("apps.secretsHint")}
        flush
        action={newSecret}
      >
        <DataTable
          bare
          id="app-secrets"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            {
              id: "environment",
              header: t("apps.environment"),
              sortable: true,
            },
            { id: "source", header: t("apps.source") },
            { id: "changedAt", header: t("apps.changedAt"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("apps.noSecrets")}
          emptyIcon={KeyRoundIcon}
          emptyAction={newSecret}
          rows={secrets.map((s) => ({
            id: `${s.environment}/${s.name}`,
            sortValues: {
              name: s.name,
              environment: s.environment,
              changedAt: s.updated_at,
            },
            cells: {
              name: <NameCell icon={KeyRoundIcon}>{s.name}</NameCell>,
              environment: s.environment,
              source: t(
                `apps.source.${inputs.secrets.find((i) => i.name === s.name)?.source ?? "input"}`
              ),
              changedAt: (
                <span className="whitespace-nowrap">
                  {day.format(new Date(s.updated_at))}
                </span>
              ),
              actions: ctx.writable ? (
                <ActionForm
                  action={deleteSecret.bind(
                    null,
                    tenant,
                    app.id,
                    s.environment,
                    s.name
                  )}
                  submit={t("apps.deleteSecret")}
                  confirm={t("apps.deleteSecretConfirm")}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              ) : null,
            },
          }))}
        />
      </SectionCard>
    </>
  )
}

/**
 * Deploy from GitHub Actions without stored secrets (opngw ADR-0113): what a workflow needs, the
 * trust rules, and adding and deleting them (people with write and deploy rights).
 */
function GithubActions({
  ctx,
  github,
}: {
  ctx: Context
  github: GithubTrustList
}) {
  const { t, tenant, app } = ctx
  const manage = ctx.writable && ctx.deployable
  const workflow = `name: Deploy
on:
  push:
    branches: [main]
  pull_request:
    types: [opened, synchronize, reopened, closed]
permissions:
  id-token: write
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: benouarets-dev/opngw-action@v1
        with:
          url: ${github.audience}
          application: ${app.id}
`
  return (
    <SectionCard
      id="github-actions"
      title={t("apps.github.section")}
      description={t("apps.github.hint")}
      flush
      action={
        manage && (
          <CreateDialog
            variant="outline"
            size="sm"
            trigger={t("apps.github.add")}
            title={t("apps.github.add")}
            description={t("apps.github.addHint")}
            action={addGithubTrust.bind(null, tenant, app.id)}
            submit={t("apps.github.add")}
          >
            <TextField
              id="github-subject"
              name="subject"
              label={t("apps.github.subject")}
              description={t("apps.github.subjectHint")}
              placeholder="repo:owner/name:ref:refs/heads/main"
              required
              spellCheck={false}
              autoComplete="off"
              className="font-mono"
            />
            <TextField
              id="github-environments"
              name="environments"
              label={t("apps.github.environments")}
              description={t("apps.github.environmentsHint")}
              placeholder={app.environments[0] ?? "production"}
              spellCheck={false}
              autoComplete="off"
            />
          </CreateDialog>
        )
      }
    >
      <div className="flex flex-col gap-4 border-b p-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
          <dt className="text-muted-foreground">{t("apps.github.audience")}</dt>
          <dd className="min-w-0">
            <CopyValue value={github.audience} />
          </dd>
          <dt className="text-muted-foreground">{t("apps.github.endpoint")}</dt>
          <dd className="min-w-0">
            <CopyValue value={github.token_endpoint} />
          </dd>
        </dl>
        <Code
          value={workflow}
          language="yaml"
          title=".github/workflows/deploy.yml"
          size="sm"
        />
        <p className="text-xs text-muted-foreground">
          {t("apps.github.workflowHint")}
        </p>
      </div>
      <DataTable
        bare
        id="app-github-trust"
        columns={[
          { id: "subject", header: t("apps.github.subject") },
          { id: "kind", header: t("apps.github.kind") },
          { id: "environments", header: t("apps.github.environments") },
          { id: "repository", header: t("apps.github.repositoryId") },
          { id: "used", header: t("apps.github.lastUsed") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("apps.github.none")}
        emptyIcon={GitBranchIcon}
        rows={github.rules.map((rule) => ({
          id: rule.id,
          cells: {
            subject: <code className="font-mono text-xs">{rule.subject}</code>,
            kind: (
              <Badge variant="outline">
                {t(`apps.github.kind.${rule.kind}`)}
              </Badge>
            ),
            environments:
              rule.kind === "pull_request" ? (
                <Muted>{t("apps.github.previewOnly")}</Muted>
              ) : rule.environments.length > 0 ? (
                <Names names={rule.environments} />
              ) : (
                <Muted>{t("apps.github.allEnvironments")}</Muted>
              ),
            repository: rule.repository_id ? (
              <code className="font-mono text-xs">{rule.repository_id}</code>
            ) : (
              <Muted>{t("apps.github.notPinned")}</Muted>
            ),
            used: rule.last_used_at ? (
              ctx.ago(rule.last_used_at)
            ) : (
              <Muted>{t("apps.github.never")}</Muted>
            ),
            actions: ctx.writable ? (
              <ActionForm
                action={deleteGithubTrust.bind(null, tenant, app.id, rule.id)}
                submit={t("apps.github.delete")}
                confirm={t("apps.github.deleteConfirm", {
                  subject: rule.subject,
                })}
                success={t("apps.github.deleted")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
      />
    </SectionCard>
  )
}

/** Escapes a name for an HTML `pattern` (the delete confirmation must match it exactly). */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")

export function SettingsTab({ ctx }: { ctx: Context }) {
  const { t, app, tenant, inputs, source, directories } = ctx
  const postgres = app.components.filter((c) => c.postgres)
  return (
    <TocLayout
      label={t("apps.tab.settings")}
      toc={[
        ...inputs.sign_in.map((s) => ({
          id: `sign-in-${s.resource}`,
          label: t("apps.signInSection", { name: s.resource }),
        })),
        ...postgres.map((c) => ({
          id: `postgres-${c.name}`,
          label: t("apps.postgresSection", { name: c.name }),
        })),
        { id: "repository", label: t("apps.repositorySection") },
        ...(ctx.wrangler
          ? [{ id: "wrangler", label: t("wrangler.section") }]
          : []),
        ...(ctx.github
          ? [{ id: "github-actions", label: t("apps.github.section") }]
          : []),
        { id: "manifest", label: t("apps.manifest") },
        ...(ctx.writable
          ? [{ id: "danger", label: t("apps.dangerZone"), danger: true }]
          : []),
      ]}
    >
      {inputs.sign_in.map((s) => (
        <SectionCard
          id={`sign-in-${s.resource}`}
          key={s.resource}
          title={t("apps.signInSection", { name: s.resource })}
          description={t("apps.signInHint")}
          action={
            ctx.writable &&
            directories.length > 0 && (
              <CreateDialog
                variant="outline"
                size="sm"
                icon={false}
                trigger={t("apps.signInChoose")}
                title={t("apps.signInChoose")}
                description={t("apps.signInConfirm")}
                action={chooseSignIn.bind(null, tenant, app.id, s.resource)}
                submit={t("common.save")}
              >
                <SelectField
                  id={`sign-in-environment-${s.resource}`}
                  name="environment"
                  label={t("apps.environment")}
                  defaultValue={inputs.environment}
                  options={environmentOptions(app)}
                />
                <SelectField
                  id={`sign-in-choice-${s.resource}`}
                  name="choice"
                  label={t("apps.signInChoice")}
                  defaultValue={
                    s.directory
                      ? s.client
                        ? `${s.directory.id}/${s.client.id}`
                        : s.directory.id
                      : undefined
                  }
                  options={directories.flatMap(({ realm, clients }) => [
                    {
                      value: realm.id,
                      label: t("apps.signInNew", { directory: realm.name }),
                    },
                    ...clients.map((c) => ({
                      value: `${realm.id}/${c.id}`,
                      label: t("apps.signInExisting", {
                        directory: realm.name,
                        client: c.name,
                      }),
                    })),
                  ])}
                />
              </CreateDialog>
            )
          }
        >
          <p className="text-sm">
            {s.directory && s.client
              ? t("apps.signInBound", {
                  directory: s.directory.name,
                  client: s.client.name,
                })
              : s.directory
                ? t("apps.signInNoClient", { directory: s.directory.name })
                : s.domain
                  ? t("apps.signInCreates", {
                      directory: s.wanted,
                      domain: s.domain,
                    })
                  : t("apps.signInPending", { directory: s.wanted })}
          </p>
        </SectionCard>
      ))}
      {postgres.map((c) => (
        <SectionCard
          id={`postgres-${c.name}`}
          key={c.name}
          title={t("apps.postgresSection", { name: c.name })}
          description={t("apps.postgresHint")}
          action={
            ctx.deployable &&
            app.environments.length > 0 && (
              <CreateDialog
                variant="outline"
                size="sm"
                icon={<RotateCcwIcon data-icon="inline-start" />}
                trigger={t("apps.postgresRestore")}
                title={t("apps.postgresRestore")}
                description={t("apps.postgresRestoreConfirm")}
                action={restorePostgres.bind(null, tenant, app.id, c.name)}
                submit={t("apps.postgresRestore")}
              >
                <SelectField
                  id={`restore-environment-${c.name}`}
                  name="environment"
                  label={t("apps.environment")}
                  defaultValue={app.environments[0]}
                  options={environmentOptions(app)}
                />
                <TextField
                  id={`restore-at-${c.name}`}
                  name="at"
                  type="datetime-local"
                  label={t("databases.restoreAt")}
                  required
                />
              </CreateDialog>
            )
          }
        />
      ))}
      {ctx.writable ? (
        <div id="repository" className="scroll-mt-20">
          <ActionForm
            title={t("apps.repositorySection")}
            description={
              source
                ? t("apps.sourceHint", { repository: source.repository })
                : t("apps.noSource")
            }
            action={setSource.bind(null, tenant, app.id)}
            submit={t("apps.saveSource")}
          >
            <TextField
              id="source-repository"
              name="repository"
              label={t("apps.repository")}
              required
              type="url"
              defaultValue={source?.repository ?? ""}
              placeholder="https://github.com/acme/shop"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="source-branch"
                name="branch"
                label={t("apps.branch")}
                defaultValue={source?.branch ?? "main"}
                required
              />
              <TextField
                id="source-path"
                name="path"
                label={t("apps.path")}
                description={t("apps.pathHint")}
                defaultValue={source?.path ?? ""}
                placeholder="."
              />
            </div>
            <TextField
              id="source-token"
              name="token"
              label={t("apps.token")}
              description={
                source?.has_token ? t("apps.tokenKept") : t("apps.tokenHint")
              }
              type="password"
              autoComplete="off"
            />
          </ActionForm>
        </div>
      ) : (
        <SectionCard
          id="repository"
          title={t("apps.repositorySection")}
          description={
            source
              ? t("apps.sourceHint", { repository: source.repository })
              : t("apps.noSource")
          }
        />
      )}
      {ctx.wrangler && (
        <SectionCard
          id="wrangler"
          title={t("wrangler.section")}
          description={t("wrangler.sectionHint", {
            source: ctx.wrangler.source ?? "",
          })}
        >
          <WranglerPanel
            t={t}
            translation={ctx.wrangler}
            blocked={t("wrangler.blockedDeploy")}
          />
        </SectionCard>
      )}
      {ctx.github && <GithubActions ctx={ctx} github={ctx.github} />}
      {ctx.writable ? (
        <div id="manifest" className="scroll-mt-20">
          <ActionForm
            title={t("apps.manifest")}
            description={t("apps.importHint")}
            action={updateManifest.bind(null, tenant, app.id)}
            submit={t("apps.saveManifest")}
          >
            <TextAreaField
              name="manifest"
              label={<span className="sr-only">{t("apps.manifest")}</span>}
              defaultValue={app.manifest}
              required
              rows={24}
              spellCheck={false}
              className="font-mono text-xs"
            />
          </ActionForm>
        </div>
      ) : (
        <SectionCard
          id="manifest"
          title={t("apps.manifest")}
          description={t("apps.importHint")}
        >
          <Code
            value={app.manifest ?? ""}
            language="yaml"
            title="opngw.yaml"
            lineNumbers
          />
        </SectionCard>
      )}
      {ctx.writable && (
        <DangerZone
          id="danger"
          title={t("apps.dangerZone")}
          rows={[
            {
              title: t("apps.delete"),
              description: t("apps.deleteHint"),
              action: (
                <ActionForm
                  action={deleteApplication.bind(null, tenant, app.id)}
                  submit={
                    <>
                      <Trash2Icon data-icon="inline-start" />
                      {t("apps.delete")}
                    </>
                  }
                  confirm={t("apps.deleteConfirm")}
                  variant="destructive"
                  success={false}
                  className="sm:items-end"
                >
                  <TextField
                    id="delete-name"
                    name="confirm"
                    label={t("apps.deleteType", { name: app.name })}
                    required
                    pattern={literal(app.name)}
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono"
                  />
                </ActionForm>
              ),
            },
          ]}
        />
      )}
    </TocLayout>
  )
}
