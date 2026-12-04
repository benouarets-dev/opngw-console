import {
  ArrowRightIcon,
  DatabaseIcon,
  FileBadgeIcon,
  HardDriveIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SirenIcon,
} from "lucide-react"
import Link from "next/link"

import { DeploymentDot } from "@/components/opngw/deployment-status"
import { ActionForm } from "@/components/app/action-form"
import { Checklist } from "@/components/opngw/checklist"
import { DetailList } from "@/components/opngw/detail-list"
import { DetailLayout } from "@/components/page/layouts"
import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { LinkListCard, NextSteps } from "@/components/page/link-list"
import { PageHeader } from "@/components/opngw/page-header"
import { Button } from "@/components/ui/button"
import { type AppMetrics, trafficMetrics } from "@/lib/app-overview"
import { load } from "@/lib/control"
import type { Translate } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import { guideDismissed } from "@/lib/setup"
import type {
  Application,
  CertificateInfo,
  GitHubConnection,
  HostedDatabase,
  ManagedRoute,
  StorageBucket,
} from "@/lib/types"

import { hideGuide } from "./actions"

/**
 * Home of a tenant, hosting first (Cloudflare account home): a quick start until the first
 * application runs, the metrics of the last 24 hours, the resources at a glance and the gateway on
 * the side.
 */
export default async function Overview({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [
    { entry },
    t,
    locale,
    certificates,
    dismissed,
    apps,
    databases,
    buckets,
    github,
    managed,
    metrics,
  ] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<CertificateInfo[]>(`/tenants/${tenant}/certificates`),
    guideDismissed(tenant),
    load<{ applications: Application[]; total: number }>(
      `/tenants/${tenant}/applications`
    ),
    load<{ databases: HostedDatabase[]; total: number }>(
      `/tenants/${tenant}/databases`
    ),
    load<{ buckets: StorageBucket[]; total: number }>(
      `/tenants/${tenant}/storage/buckets`
    ),
    load<GitHubConnection>(`/tenants/${tenant}/github`),
    load<ManagedRoute[]>(`/tenants/${tenant}/managed-routes`),
    trafficMetrics(tenant),
  ])
  const base = `/t/${tenant}`
  // Rendered per request on the server, so the current time is the request time.
  // eslint-disable-next-line react-hooks/purity
  const soon = Date.now() + 30 * 24 * 3600 * 1000
  const expiring = certificates.filter(
    (c) => !c.revoked_at && new Date(c.not_after).getTime() < soon
  ).length
  const first = apps.applications[0]
  const steps = [
    {
      id: "github",
      title: t("start.github"),
      done: github.installations.length > 0,
      hint: t("start.githubHint"),
      href: "/settings/github",
    },
    {
      id: "app",
      title: t("start.app"),
      done: apps.total > 0,
      hint: t("start.appHint"),
      href: `${base}/applications`,
    },
    {
      id: "deploy",
      title: t("start.deploy"),
      done: apps.applications.some(
        (a) => a.latest_deployment?.status === "succeeded"
      ),
      hint: t("start.deployHint"),
      href: first ? `${base}/applications/${first.id}` : `${base}/applications`,
    },
    {
      id: "data",
      title: t("start.data"),
      done: databases.total + buckets.total > 0,
      hint: t("start.dataHint"),
      href: `${base}/databases`,
    },
  ]
  const showStart = !dismissed && steps.some((s) => !s.done)

  return (
    <>
      <PageHeader title={entry.tenant.name} description={t("overview.hint")} />
      {showStart && (
        <Checklist
          title={t("start.title")}
          description={t("start.hint")}
          progress={t("start.progress")}
          footer={
            canWrite(entry) ? (
              <ActionForm
                action={hideGuide.bind(null, tenant)}
                submit={t("setup.hide")}
                success={false}
                variant="ghost"
                size="sm"
              />
            ) : undefined
          }
          steps={steps.map((step) => ({
            id: step.id,
            title: step.title,
            done: step.done,
            content: (
              <div className="flex flex-col items-start gap-3">
                <p className="text-muted-foreground">{step.hint}</p>
                <Button
                  size="sm"
                  variant={step.done ? "outline" : "default"}
                  nativeButton={false}
                  render={<Link href={step.href} />}
                >
                  {t("start.open")}
                </Button>
              </div>
            ),
          }))}
        />
      )}
      <TenantMetrics metrics={metrics} t={t} locale={locale} base={base} />
      <DetailLayout
        rail={
          <>
            <DetailList
              title={t("overview.gateway")}
              action={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  nativeButton={false}
                  aria-label={t("nav.applications")}
                  render={<Link href={`${base}/applications`} />}
                >
                  <ArrowRightIcon />
                </Button>
              }
              rows
              items={[
                { label: t("overview.routes"), value: managed.length },
                {
                  label: t("overview.readyTargets"),
                  value: managed.reduce((sum, r) => sum + r.targets, 0),
                },
                { label: t("overview.expiring"), value: expiring },
              ].map((item) => ({
                label: item.label,
                value: <span className="tabular-nums">{item.value}</span>,
              }))}
            />
            <NextSteps
              title={t("overview.nextSteps")}
              steps={[
                {
                  href: `${base}/firewall?tab=managed`,
                  icon: ShieldAlertIcon,
                  title: t("overview.exploreWaf"),
                  description: t("overview.exploreWafHint"),
                },
                {
                  href: `${base}/directories`,
                  icon: ShieldCheckIcon,
                  title: t("overview.exploreIdentity"),
                  description: t("overview.exploreIdentityHint"),
                },
                {
                  href: `${base}/certificates`,
                  icon: FileBadgeIcon,
                  title: t("overview.exploreCerts"),
                  description: t("overview.exploreCertsHint"),
                },
                {
                  href: `${base}/security-events`,
                  icon: SirenIcon,
                  title: t("nav.securityEvents"),
                  description: t("overview.eventsHint"),
                },
              ]}
            />
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <LinkListCard
            title={t("nav.applications")}
            href={`${base}/applications`}
            total={apps.total}
            icon={LayersIcon}
            empty={t("overview.none")}
            items={apps.applications.slice(0, 5).map((a) => {
              const status = a.latest_deployment?.status ?? null
              return {
                href: `${base}/applications/${a.id}`,
                label: a.name,
                aside: (
                  <DeploymentDot
                    status={status}
                    label={
                      status
                        ? t(`apps.status.${status}`)
                        : t("apps.notDeployed")
                    }
                  />
                ),
              }
            })}
          />
          <LinkListCard
            title={t("nav.databases")}
            href={`${base}/databases`}
            total={databases.total}
            icon={DatabaseIcon}
            empty={t("overview.none")}
            items={databases.databases.slice(0, 5).map((d) => ({
              href: `${base}/databases/${d.id}`,
              label: d.name,
            }))}
          />
          <LinkListCard
            title={t("nav.buckets")}
            href={`${base}/storage`}
            total={buckets.total}
            icon={HardDriveIcon}
            empty={t("overview.none")}
            items={buckets.buckets.slice(0, 5).map((b) => ({
              href: `${base}/storage`,
              label: b.name,
            }))}
          />
        </div>
      </DetailLayout>
    </>
  )
}

/**
 * "Metrics · Last 24 hours" from the tenant's traffic log: a health verdict from the share of
 * requests without a server error (Resend's "Good / Poor"), then requests, server errors and p95
 * latency, each with its sparkline. No deltas: the log has no previous window to compare with.
 */
function TenantMetrics({
  metrics,
  t,
  locale,
  base,
}: {
  metrics: AppMetrics | null
  t: Translate
  locale: string
  base: string
}) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
  })
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  })
  const label = (at: number) => time.format(new Date(at))
  const footer = (note: string) => (
    <span className="flex flex-wrap items-center justify-between gap-2">
      <span>{note}</span>
      <Link
        href={`${base}/live`}
        className="inline-flex items-center gap-1 text-foreground hover:underline"
      >
        {t("overview.openLiveView")}
        <ArrowRightIcon className="size-3.5" aria-hidden />
      </Link>
    </span>
  )
  const strip = {
    title: t("appOverview.metrics"),
    link: <Link href={`${base}/traffic`} />,
    hrefLabel: t("appOverview.openTraffic"),
  }
  if (!metrics) {
    return (
      <MetricStrip
        {...strip}
        period={t("appOverview.last24h")}
        footer={footer(t("overview.metricsSource"))}
      >
        <p className="p-4 text-sm text-muted-foreground">
          {t("appOverview.metricsUnavailable")}
        </p>
      </MetricStrip>
    )
  }
  const ms = (v: number | null) => (v === null ? "–" : `${number.format(v)} ms`)
  // Without any request there is nothing to draw, not a series of zeros.
  const none = metrics.requests === 0
  const availability = none ? 1 : 1 - metrics.errors / metrics.requests
  const verdict =
    availability >= 0.999
      ? ({ value: t("overview.healthy"), tone: "success" } as const)
      : availability >= 0.99
        ? ({ value: t("overview.degraded"), tone: "warning" } as const)
        : ({ value: t("overview.unhealthy"), tone: "danger" } as const)
  const noData = t("metrics.noData")
  return (
    <MetricStrip
      {...strip}
      period={
        metrics.sampled
          ? t("appOverview.since", { time: label(metrics.from) })
          : t("appOverview.last24h")
      }
      footer={footer(
        metrics.sampled
          ? t("overview.sampled", { count: number.format(metrics.requests) })
          : t("overview.metricsSource")
      )}
    >
      <MetricCell
        label={t("overview.health")}
        value={none ? t("overview.noTraffic") : verdict.value}
        tone={none ? "default" : verdict.tone}
        hint={
          none
            ? undefined
            : t("overview.availabilityShare", {
                value: percent.format(availability),
              })
        }
        noDataLabel={noData}
        points={metrics.series.map((p) => {
          const share = p.requests > 0 ? 1 - p.errors / p.requests : null
          return {
            label: label(p.at),
            value: share === null ? null : share * 100,
            display: share === null ? "–" : percent.format(share),
          }
        })}
      />
      <MetricCell
        label={t("appOverview.requests")}
        value={number.format(metrics.requests)}
        noDataLabel={noData}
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
          none
            ? undefined
            : t("appOverview.errorRate", {
                rate: number.format((metrics.errors / metrics.requests) * 100),
              })
        }
        tone={metrics.errors > 0 ? "danger" : "default"}
        noDataLabel={noData}
        points={metrics.series.map((p) => ({
          label: label(p.at),
          value: none ? null : p.errors,
          display: number.format(p.errors),
        }))}
      />
      <MetricCell
        label={t("appOverview.p95")}
        value={ms(metrics.p95)}
        noDataLabel={noData}
        points={metrics.series.map((p) => ({
          label: label(p.at),
          value: p.p95,
          display: ms(p.p95),
        }))}
      />
    </MetricStrip>
  )
}
