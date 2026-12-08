import Link from "next/link"
import { CpuIcon, TriangleAlertIcon } from "lucide-react"

import { SectionCard } from "@/components/app/section-card"
import type { Translate } from "@/lib/i18n"
import {
  containerRestarts,
  exitCodeMeaning,
  formatBytes,
  headlineReason,
  heapPercent,
  heapUsage,
} from "@/lib/container-restart"
import type {
  ApplicationDeployment,
  ContainerHeap,
  ContainerRestart,
} from "@/lib/types"

/** What a restart means and what to do: the process limit, the exit code, the heap. */
function RestartDetail({
  t,
  restart,
  heap,
}: {
  t: Translate
  restart: ContainerRestart
  heap?: ContainerHeap
}) {
  switch (restart.reason) {
    case "pids_limit":
      return <>{t("apps.restart.detail.pids_limit")}</>
    case "memory":
      return <>{t("apps.restart.detail.memory")}</>
    case "heap":
      return (
        <>
          {heap
            ? t("apps.restart.heapUsage", {
                percent: heapPercent(heap),
                limit: formatBytes(heap.limit_bytes),
              })
            : t("apps.restart.heapUnknown")}
          {" · "}
          {t("apps.restart.detail.heap")}
        </>
      )
    case "crashed":
      return restart.exit_code === undefined ? (
        <>{t("apps.restart.detail.crashed")}</>
      ) : (
        <>
          {t(`apps.restart.exitCode.${exitCodeMeaning(restart.exit_code)}`, {
            code: restart.exit_code,
          })}
        </>
      )
    case "stalled":
      return <>{t("apps.restart.detail.stalled")}</>
  }
}

/**
 * Warns that the runner restarted containers of an environment (opngw ContainerView `restart`):
 * why (memory, process limit, heap, exit code, no answer), when, how often since the last
 * deployment, and a link to each affected component's logs. Nothing without restarts.
 */
export function ContainerRestarts({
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
  const restarts = containerRestarts(deployment)
  if (!deployment || restarts.length === 0) return null
  const reason = headlineReason(restarts)
  return (
    <SectionCard
      title={
        <span className="flex items-center gap-2">
          <TriangleAlertIcon className="size-4 shrink-0 text-warning" />
          {t(`apps.restart.title.${reason}`)}
        </span>
      }
      description={t("apps.restart.hint", {
        environment: deployment.environment,
      })}
      flush
    >
      <ul className="divide-y border-t text-sm">
        {restarts.map(({ component, restart, heap }) => (
          <li key={component} className="space-y-1 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <code className="font-mono text-xs">{component}</code>
              {restart.reason !== reason && (
                <span>{t(`apps.restart.title.${restart.reason}`)}</span>
              )}
              <time
                dateTime={restart.at}
                className="text-muted-foreground tabular-nums"
              >
                {t("apps.restart.at", {
                  time: dateTime.format(new Date(restart.at)),
                })}
              </time>
              {restart.count > 1 && (
                <span className="text-muted-foreground">
                  {t("apps.restart.count", { count: restart.count })}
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
                {t("apps.restart.logs")}
              </Link>
            </div>
            <p className="text-xs text-muted-foreground">
              <RestartDetail t={t} restart={restart} heap={heap} />
            </p>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}

/** The JavaScript heap of each isolate component: peak as a share of its limit. */
export function HeapUsage({
  t,
  deployment,
}: {
  t: Translate
  deployment: ApplicationDeployment | null
}) {
  const usage = heapUsage(deployment)
  if (usage.length === 0) return null
  return (
    <SectionCard
      title={
        <span className="flex items-center gap-2">
          <CpuIcon className="size-4 shrink-0 text-muted-foreground" />
          {t("apps.heap.title")}
        </span>
      }
      description={t("apps.heap.hint")}
      flush
    >
      <ul className="divide-y border-t text-sm">
        {usage.map(({ component, heap }) => {
          const percent = heapPercent(heap)
          const tone =
            percent >= 90
              ? "bg-destructive"
              : percent >= 75
                ? "bg-warning"
                : "bg-primary"
          return (
            <li key={component} className="space-y-1.5 px-4 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <code className="font-mono text-xs">{component}</code>
                <span className="tabular-nums">
                  {t("apps.restart.heapUsage", {
                    percent,
                    limit: formatBytes(heap.limit_bytes),
                  })}
                </span>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-label={component}
              >
                <div
                  className={`h-full rounded-full ${tone}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </SectionCard>
  )
}
