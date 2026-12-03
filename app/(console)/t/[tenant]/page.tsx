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

import { DeploymentDot } from "@/components/apps/deployment-status"
import { ActionForm } from "@/components/page/action-form"
import { Checklist } from "@/components/page/checklist"
import { DetailList } from "@/components/page/detail-list"
import { DetailLayout } from "@/components/page/layouts"
import { LinkListCard, NextSteps } from "@/components/page/link-list"
import { PageHeader } from "@/components/page/page-header"
import { type Stat, StatCards } from "@/components/page/stat-cards"
import { Button } from "@/components/ui/button"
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
  LiveSnapshot,
  ManagedRoute,
  StorageBucket,
} from "@/lib/types"

import { hideGuide } from "./actions"

/**
 * Home of a tenant, hosting first (Cloudflare account home): a quick start until the first
 * application runs, health of the last five minutes, the resources at a glance and the gateway on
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
    snapshot,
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
    load<LiveSnapshot>(`/tenants/${tenant}/live?window=300`),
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
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t("overview.health")}</h2>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href={`${base}/live`} />}
          >
            {t("overview.openLiveView")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        <StatCards items={healthCards(snapshot, t, locale)} />
      </section>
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
 * Health at a glance (Resend's "Good / Poor"): a verdict from the share of requests without a
 * server error over the last five minutes, then traffic, errors and latency with sparklines.
 */
function healthCards(live: LiveSnapshot, t: Translate, locale: string): Stat[] {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
  })
  const total = live.series.reduce((sum, p) => sum + p.requests, 0)
  const availability = 1 - live.error_rate
  // The window has one point per second; the sparklines sum them per 30 s.
  const per = (values: number[], size = 30) => {
    const out: number[] = []
    for (let i = 0; i < values.length; i += size)
      out.push(values.slice(i, i + size).reduce((sum, v) => sum + v, 0))
    return out
  }
  const verdict: Stat =
    total === 0
      ? { label: t("overview.health"), value: t("overview.noTraffic") }
      : {
          label: t("overview.health"),
          value:
            availability >= 0.999
              ? t("overview.healthy")
              : availability >= 0.99
                ? t("overview.degraded")
                : t("overview.unhealthy"),
          tone:
            availability >= 0.999
              ? "success"
              : availability >= 0.99
                ? "warning"
                : "danger",
          hint: t("overview.availability", {
            value: percent.format(availability),
          }),
        }
  return [
    verdict,
    {
      label: t("live.rps"),
      value: number.format(live.rps),
      hint: t("live.total", { count: number.format(total) }),
      series: per(live.series.map((p) => p.requests)),
    },
    {
      label: t("live.errorRate"),
      value: percent.format(live.error_rate),
      tone:
        live.error_rate > 0.05
          ? "danger"
          : live.error_rate > 0.01
            ? "warning"
            : "default",
      series: per(live.series.map((p) => p.errors)),
    },
    {
      label: t("live.latency"),
      value: live.p95_ms === null ? "–" : `≤ ${number.format(live.p95_ms)} ms`,
      hint:
        live.p50_ms === null
          ? undefined
          : `${t("live.p50")} ≤ ${number.format(live.p50_ms)} ms`,
    },
  ]
}
