import {
  FileBadgeIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  PlusIcon,
  RocketIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SirenIcon,
} from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { ProgressMeter } from "@/components/form-controls"
import {
  DashboardSection,
  MetricCard,
  QuickAction,
  ResourceLink,
} from "@/components/overview"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import { SETUP_STEPS, setupState } from "@/lib/setup"
import type { CertificateInfo, Deployment } from "@/lib/types"

import { hideGuide } from "./actions"

/** Dashboard of a tenant: quick actions, where to go next, recent deployments, key figures. */
export default async function Overview({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ entry }, t, locale, certificates, deployments, setup] =
    await Promise.all([
      getTenant(tenant),
      getT(),
      getLocale(),
      load<CertificateInfo[]>(`/tenants/${tenant}/certificates`),
      load<Deployment[]>(`/tenants/${tenant}/deployments`),
      setupState(tenant),
    ])
  const base = `/t/${tenant}`
  // Rendered per request on the server, so the current time is the request time.
  // eslint-disable-next-line react-hooks/purity
  const soon = Date.now() + 30 * 24 * 3600 * 1000
  const expiring = certificates.filter(
    (c) => !c.revoked_at && new Date(c.not_after).getTime() < soon
  ).length
  const { rollout } = setup
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })

  return (
    <>
      <PageHeader
        icon={LayoutDashboardIcon}
        title={entry.tenant.name}
        description={t("overview.hint")}
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={`${base}/setup`} />}
        >
          {t("setup.title")}
        </Button>
      </PageHeader>
      {setup.next && !setup.dismissed && (
        <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">{t("setup.cardTitle")}</span>
              <span className="text-sm text-muted-foreground">
                {t("setup.continue").replace(
                  "{step}",
                  t(`setup.step.${setup.next}`)
                )}
              </span>
            </div>
            <div className="max-w-md">
              <ProgressMeter
                label={t("setup.progress")}
                value={setup.completed}
                max={SETUP_STEPS.length}
                valueLabel={`${setup.completed} / ${SETUP_STEPS.length}`}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ActionForm
              action={hideGuide.bind(null, tenant)}
              submit={t("setup.hide")}
              success={false}
              variant="ghost"
            />
            <Button
              nativeButton={false}
              render={<Link href={`${base}/setup`} />}
            >
              {t("setup.open")}
            </Button>
          </div>
        </div>
      )}
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-8">
          <DashboardSection title={t("overview.quickActions")}>
            <div className="grid gap-3 md:grid-cols-3">
              <QuickAction
                href={`${base}/routes`}
                icon={PlusIcon}
                label={t("overview.addRoute")}
              />
              <QuickAction
                href={`${base}/deployments`}
                icon={RocketIcon}
                label={t("overview.reviewDeployments")}
              />
              <QuickAction
                href={`${base}/api-keys`}
                icon={KeyRoundIcon}
                label={t("overview.createApiKey")}
              />
            </div>
          </DashboardSection>
          <DashboardSection title={t("overview.explore")}>
            <div className="flex flex-col gap-3">
              <ResourceLink
                href={`${base}/firewall?tab=managed`}
                icon={ShieldAlertIcon}
                title={t("overview.exploreWaf")}
                description={t("overview.exploreWafHint")}
              />
              <ResourceLink
                href={`${base}/directories`}
                icon={ShieldCheckIcon}
                title={t("overview.exploreIdentity")}
                description={t("overview.exploreIdentityHint")}
              />
              <ResourceLink
                href={`${base}/certificates`}
                icon={FileBadgeIcon}
                title={t("overview.exploreCerts")}
                description={t("overview.exploreCertsHint")}
              />
            </div>
          </DashboardSection>
          <DashboardSection
            title={t("overview.recentDeployments")}
            more={{ href: `${base}/deployments`, label: t("overview.viewAll") }}
          >
            <DataTable
              columns={[
                t("overview.revision"),
                t("overview.routes"),
                t("overview.deployedAt"),
              ]}
              empty={t("overview.noDeployments")}
              rows={deployments
                .slice(0, 5)
                .map((d) => [
                  `#${d.revision}`,
                  d.routes,
                  date.format(new Date(d.created_at)),
                ])}
            />
          </DashboardSection>
        </div>
        <aside className="flex flex-col gap-8">
          <DashboardSection title={t("overview.metrics")}>
            <div className="grid grid-cols-2 gap-3">
              <MetricCard
                label={t("overview.routes")}
                value={setup.routes.length}
                href={`${base}/routes`}
              />
              <MetricCard
                label={t("overview.pools")}
                value={setup.pools.length}
                href={`${base}/target-pools`}
              />
              <MetricCard
                label={t("overview.revision")}
                value={rollout.revision === null ? "–" : `#${rollout.revision}`}
                href={`${base}/deployments`}
              />
              <MetricCard
                label={t("overview.expiring")}
                value={expiring}
                href={`${base}/certificates`}
              />
            </div>
          </DashboardSection>
          <DashboardSection title={t("overview.resources")}>
            <div className="flex flex-col gap-3">
              <ResourceLink
                href={`${base}/security-events`}
                icon={SirenIcon}
                title={t("nav.securityEvents")}
                description={t("overview.eventsHint")}
              />
              <ResourceLink
                href={`${base}/audit`}
                title={t("nav.audit")}
                description={t("overview.auditHint")}
              />
            </div>
          </DashboardSection>
        </aside>
      </div>
    </>
  )
}
