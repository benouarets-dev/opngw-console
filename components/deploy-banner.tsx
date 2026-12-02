import { CloudUploadIcon } from "lucide-react"

import { discardChanges, deploy } from "@/app/(console)/t/[tenant]/actions"
import { ActionForm } from "@/components/action-form"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canDeploy, canWrite, getTenant } from "@/lib/session"
import type { Changes, PendingChanges } from "@/lib/types"

/** Sticky bar at the bottom of every tenant page while the draft differs from the deployment. */
export async function DeployBanner({ tenant }: { tenant: string }) {
  const [{ entry }, t, changes] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<PendingChanges>(`/tenants/${tenant}/changes`),
  ])
  const kinds = [
    ["routes", changes.routes],
    ["pools", changes.pools],
    ["apis", changes.apis],
    ["rules", changes.rules],
    ["lists", changes.lists],
    ["waf", changes.waf],
  ] as const
  const total = kinds.reduce(
    (sum, [, c]) => sum + c.added + c.changed + c.removed,
    0
  )
  if (total === 0) return null
  const describe = (c: Changes) =>
    [
      c.added && `+${c.added}`,
      c.changed && `~${c.changed}`,
      c.removed && `−${c.removed}`,
    ]
      .filter(Boolean)
      .join(" ")
  return (
    <aside
      aria-label={t("banner.label")}
      className="sticky bottom-4 z-10 mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-background/95 p-4 shadow-lg backdrop-blur"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <CloudUploadIcon
          className="size-5 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">
            {t("banner.pending").replace("{count}", String(total))}
          </span>
          <span className="text-xs text-muted-foreground">
            {kinds
              .filter(([, c]) => c.added + c.changed + c.removed > 0)
              .map(([kind, c]) => `${t(`banner.${kind}`)} ${describe(c)}`)
              .join(" · ")}
            {changes.deployed_revision === null &&
              ` · ${t("banner.firstDeploy")}`}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {canWrite(entry) && changes.discardable && (
          <ActionForm
            action={discardChanges.bind(null, tenant)}
            submit={t("banner.discard")}
            pendingLabel={t("banner.discarding")}
            confirm={t("banner.discardConfirm").replace(
              "{revision}",
              String(changes.deployed_revision)
            )}
            variant="ghost"
            className="flex items-center"
          />
        )}
        {canDeploy(entry) && (
          <ActionForm
            action={deploy.bind(null, tenant)}
            submit={t("deployments.deploy")}
            pendingLabel={t("deployments.deploying")}
            className="flex items-center"
          />
        )}
      </div>
    </aside>
  )
}
