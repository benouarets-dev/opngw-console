"use client"

import * as React from "react"

import { DeploymentBadge } from "@/components/apps/deployment-status"
import { eventStore } from "@/components/apps/event-store"
import { Code } from "@/components/page/code"
import { SectionCard } from "@/components/page/section-card"
import { StatusBadge } from "@/components/page/status-badge"
import { useI18n } from "@/lib/i18n/client"
import type { ApplicationDeployment } from "@/lib/types"

const deployments = eventStore<ApplicationDeployment | null>(
  "deployment",
  null,
  (value, data) => {
    try {
      return JSON.parse(data) as ApplicationDeployment
    } catch {
      return value
    }
  }
)

/**
 * An unfinished deployment as it progresses (`url`, the console's relay of its events): status,
 * message, containers and the logs of its builds, until it has succeeded, failed or was replaced.
 */
export function LiveDeployment({
  url,
  initial,
}: {
  url: string
  initial: ApplicationDeployment
}) {
  const { t } = useI18n()
  const state = React.useSyncExternalStore(
    React.useCallback(
      (listener) => deployments.subscribe(url, listener),
      [url]
    ),
    () => deployments.snapshot(url),
    () => deployments.empty
  )
  const d = state.value ?? initial
  const done =
    d.status === "succeeded" ||
    d.status === "failed" ||
    d.status === "superseded"
  return (
    <SectionCard
      title={
        <span className="flex flex-wrap items-center gap-2">
          {t("apps.liveDeployment", { environment: d.environment })}
          <DeploymentBadge
            status={d.status}
            label={t(`apps.status.${d.status}`)}
          />
          {!done && !state.ended && (
            <StatusBadge tone="success" pulse>
              {t("apps.liveOn")}
            </StatusBadge>
          )}
        </span>
      }
      description={
        state.error ??
        d.message ??
        (done ? t("apps.liveDeploymentDone") : t("apps.liveDeploymentHint"))
      }
      flush
    >
      {(d.containers?.length ?? 0) > 0 && (
        <ul className="flex flex-wrap gap-2 px-4 pb-3">
          {d.containers?.map((c) => (
            <li key={`${c.component}#${c.replica}`}>
              <StatusBadge
                tone={
                  c.state === "running" && c.current
                    ? "success"
                    : c.exit_code !== null && c.exit_code !== 0
                      ? "danger"
                      : "neutral"
                }
              >
                {c.component}#{c.replica} · {c.state}
              </StatusBadge>
            </li>
          ))}
        </ul>
      )}
      {(d.builds?.length ?? 0) > 0 && (
        <ul className="divide-y border-t">
          {d.builds?.map((b) => (
            <li key={b.component}>
              <details
                open={b.status === "running" || b.status === "failed"}
                className="[&_summary::-webkit-details-marker]:hidden"
              >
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
                    <span className="text-xs text-destructive">{b.error}</span>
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
      )}
    </SectionCard>
  )
}
