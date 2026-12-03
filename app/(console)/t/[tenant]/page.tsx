import {
  ChevronRightIcon,
  DatabaseIcon,
  FileBadgeIcon,
  HardDriveIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SirenIcon,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { DeploymentStatusDot } from "@/components/deployment-status"
import { PageHeader } from "@/components/page-header"
import {
  DetailLayout,
  NextSteps,
  Panel,
  QuickStart,
  SummaryRow,
} from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import { guideDismissed } from "@/lib/setup"
import type {
  Application,
  CertificateInfo,
  GitHubConnection,
  HostedDatabase,
  ManagedRoute,
  Rollout,
  StorageBucket,
} from "@/lib/types"

import { hideGuide } from "./actions"

/**
 * Home of a tenant, hosting first (like the Cloudflare account home): a quick start until the
 * first application runs, the tenant's resources at a glance, the gateway on the side.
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
    certificates,
    dismissed,
    apps,
    databases,
    buckets,
    github,
    rollout,
    managed,
  ] = await Promise.all([
    getTenant(tenant),
    getT(),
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
    load<Rollout>(`/tenants/${tenant}/rollout`),
    load<ManagedRoute[]>(`/tenants/${tenant}/managed-routes`),
  ])
  const base = `/t/${tenant}`
  // Rendered per request on the server, so the current time is the request time.
  // eslint-disable-next-line react-hooks/purity
  const soon = Date.now() + 30 * 24 * 3600 * 1000
  const expiring = certificates.filter(
    (c) => !c.revoked_at && new Date(c.not_after).getTime() < soon
  ).length
  const live = apps.applications.some(
    (a) => a.latest_deployment?.status === "succeeded"
  )
  const steps = [
    {
      id: "github",
      title: t("start.github"),
      done: github.installations.length > 0,
      hint: t("start.githubHint"),
      href: `${base}/github`,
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
      done: live,
      hint: t("start.deployHint"),
      href: apps.applications[0]
        ? `${base}/applications/${apps.applications[0].id}`
        : `${base}/applications`,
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
        <QuickStart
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
      <DetailLayout
        rail={
          <>
            <Panel
              title={t("overview.gateway")}
              href={`${base}/firewall?tab=history`}
              chip={
                rollout.revision === null ? undefined : (
                  <Badge variant="secondary">#{rollout.revision}</Badge>
                )
              }
            >
              <SummaryRow label={t("overview.routes")}>
                {managed.length}
              </SummaryRow>
              <SummaryRow label={t("overview.readyTargets")}>
                {managed.reduce((sum, r) => sum + r.targets, 0)}
              </SummaryRow>
              <SummaryRow label={t("overview.expiring")}>{expiring}</SummaryRow>
            </Panel>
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
        <div className="grid gap-6 lg:grid-cols-3">
          <QuickList
            title={t("nav.applications")}
            href={`${base}/applications`}
            total={apps.total}
            empty={t("overview.none")}
            icon={LayersIcon}
            items={apps.applications.slice(0, 5).map((a) => ({
              href: `${base}/applications/${a.id}`,
              label: a.name,
              aside: (
                <DeploymentStatusDot
                  status={a.latest_deployment?.status ?? null}
                  label=""
                />
              ),
            }))}
          />
          <QuickList
            title={t("nav.databases")}
            href={`${base}/databases`}
            total={databases.total}
            empty={t("overview.none")}
            icon={DatabaseIcon}
            items={databases.databases.slice(0, 5).map((d) => ({
              href: `${base}/databases/${d.id}`,
              label: d.name,
            }))}
          />
          <QuickList
            title={t("nav.buckets")}
            href={`${base}/storage`}
            total={buckets.total}
            empty={t("overview.none")}
            icon={HardDriveIcon}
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

/** Top entries of one kind with their count (like the Cloudflare home's "Domains 19 ›"). */
function QuickList({
  title,
  href,
  total,
  empty,
  icon: Icon,
  items,
}: {
  title: string
  href: string
  total: number
  empty: string
  icon: LucideIcon
  items: { href: string; label: string; aside?: React.ReactNode }[]
}) {
  return (
    <section className="flex flex-col gap-1">
      <Link
        href={href}
        className="flex items-center gap-2 px-1 py-1 text-sm text-muted-foreground hover:text-foreground"
      >
        {title}
        <Badge variant="secondary">{total}</Badge>
        <ChevronRightIcon className="size-4" aria-hidden />
      </Link>
      {items.length === 0 ? (
        <p className="border-t px-1 py-3 text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="divide-y border-t">
          {items.map((item) => (
            <li key={item.href + item.label}>
              <Link
                href={item.href}
                className="flex items-center gap-3 px-1 py-3 text-sm hover:bg-muted/50"
              >
                <Icon
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.aside}
                <ChevronRightIcon
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
