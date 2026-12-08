import Link from "next/link"
import { TriangleAlertIcon } from "lucide-react"

import { SectionCard } from "@/components/app/section-card"
import type { Translate } from "@/lib/i18n"
import { headlineReason, isolateRestarts } from "@/lib/isolate-restart"
import type { ApplicationDeployment } from "@/lib/types"

/**
 * Warns that the runner restarted the isolate host of an environment (opngw ContainerView
 * `restart`): when, why, how often since the last deployment, and a link to each affected
 * component's logs. Nothing when no running container reports a restart.
 */
export function IsolateRestarts({
  t,
  tenant,
  application,
  deployment,
  dateTime,
}: {
  t: Translate
  tenant: string
  application: string
  deployment: ApplicationDeployment | null
  dateTime: Intl.DateTimeFormat
}) {
  const restarts = isolateRestarts(deployment)
  if (!deployment || restarts.length === 0) return null
  const reason = headlineReason(restarts)
  return (
    <SectionCard
      title={
        <span className="flex items-center gap-2">
          <TriangleAlertIcon className="size-4 shrink-0 text-warning" />
          {t(`apps.isolateRestart.${reason}`)}
        </span>
      }
      description={t("apps.isolateRestartHint", {
        environment: deployment.environment,
      })}
      flush
    >
      <ul className="divide-y border-t text-sm">
        {restarts.map(({ component, restart }) => (
          <li
            key={component}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
          >
            <code className="font-mono text-xs">{component}</code>
            {restart.reason !== reason && (
              <span className="text-muted-foreground">
                {t(`apps.isolateRestart.${restart.reason}`)}
              </span>
            )}
            <time
              dateTime={restart.at}
              className="text-muted-foreground tabular-nums"
            >
              {t("apps.isolateRestartAt", {
                time: dateTime.format(new Date(restart.at)),
              })}
            </time>
            {restart.count > 1 && (
              <span className="text-muted-foreground">
                {t("apps.isolateRestartCount", { count: restart.count })}
              </span>
            )}
            <Link
              href={`/t/${tenant}/applications/${application}?${new URLSearchParams(
                {
                  tab: "logs",
                  logs: component,
                  environment: deployment.environment,
                }
              )}`}
              className="ml-auto text-primary underline-offset-4 hover:underline"
            >
              {t("apps.isolateRestartLogs")}
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}
