import { Undo2Icon } from "lucide-react"

import { deploy, rollback } from "@/app/(console)/t/[tenant]/actions"
import { ActionForm } from "@/components/action-form"
import { PagedTable } from "@/components/paged-table"
import { SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canDeploy, getTenant } from "@/lib/session"
import type { Deployment, Rollout } from "@/lib/types"

/**
 * Revisions of the tenant's gateway configuration (firewall rules, lists, WAF; ADR-0082): the
 * rollout state on the gateway nodes, deploying the draft and rolling back to an earlier revision.
 * Applications route themselves and are not part of these revisions (ADR-0054).
 */
export async function GatewayHistory({
  tenant,
  page,
}: {
  tenant: string
  page?: string
}) {
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const [deployments, rollout] = await Promise.all([
    load<Deployment[]>(`/tenants/${tenant}/deployments`),
    load<Rollout>(`/tenants/${tenant}/rollout`),
  ])
  const deployable = canDeploy(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const required = rollout.required_version
  const rejected = rollout.nodes.some((node) => node.report_ok === false)
  const active =
    required !== null &&
    rollout.nodes.length > 0 &&
    rollout.nodes.every(
      (node) =>
        node.report_ok !== false && (node.reported_version ?? 0) >= required
    )
  const rolloutStatus =
    rollout.revision === null
      ? t("deployments.notDeployed")
      : rejected
        ? t("deployments.actionRequired")
        : active
          ? t("deployments.active")
          : t("deployments.applying")
  return (
    <>
      <SettingsSection
        title={t("deployments.rollout")}
        description={t("deployments.rolloutHint")}
      >
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3">
          <Badge
            variant={
              rejected ? "destructive" : active ? "default" : "secondary"
            }
          >
            {rolloutStatus}
          </Badge>
          <span className="flex-1 text-sm text-muted-foreground">
            {t("deployments.rolloutStateHint")}
          </span>
          {deployable && (
            <ActionForm
              action={deploy.bind(null, tenant)}
              submit={t("deployments.deploy")}
              pendingLabel={t("deployments.deploying")}
              variant="outline"
            />
          )}
        </div>
      </SettingsSection>
      <PagedTable
        paged={{ page, params: { tab: "history" } }}
        columns={[
          t("deployments.revision"),
          t("deployments.version"),
          t("deployments.at"),
          "",
        ]}
        empty={t("deployments.empty")}
        rows={deployments.map((d, i) => [
          <span key="r" className="font-medium tabular-nums">
            #{d.revision}
          </span>,
          d.config_version,
          date.format(new Date(d.created_at)),
          deployable && i > 0 ? (
            <ActionForm
              key="b"
              action={rollback.bind(null, tenant, d.revision)}
              submit={t("deployments.rollback")}
              variant="outline"
              icon={<Undo2Icon />}
            />
          ) : null,
        ])}
      />
    </>
  )
}
