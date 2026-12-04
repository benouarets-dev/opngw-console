import { ServerIcon } from "lucide-react"

import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { SectionCard } from "@/components/app/section-card"
import { EmptyState } from "@/components/opngw/empty-state"
import {
  StatusBadge,
  StatusDot,
  type Tone,
} from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ApiError, control, errorMessage } from "@/lib/control"
import type { MessageKey } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import type { ObjectHost, ObjectHostList, ObjectHostState } from "@/lib/types"

import { LanguageBadge, runtimeLabel } from "./labels"

const STATE: Record<ObjectHostState, MessageKey> = {
  starting: "appObjects.stateStarting",
  running: "appObjects.stateRunning",
  asleep: "appObjects.stateAsleep",
  stopped: "appObjects.stateStopped",
  failed: "appObjects.stateFailed",
}
const STATE_TONE: Record<ObjectHostState, Tone> = {
  starting: "warning",
  running: "success",
  asleep: "neutral",
  stopped: "neutral",
  failed: "danger",
}

/**
 * The object hosts of an environment as its runner last reported them (ADR-0121 §16): workerd's
 * object host (`component: null`) and one class host per container component with classes. A
 * control plane without the endpoint, or an environment without a report, answers 404: shown as
 * "not reported yet".
 */
export async function ObjectHosts({
  tenant,
  id,
  environment,
}: {
  tenant: string
  id: string
  environment: string
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let hosts: ObjectHost[] = []
  let problem: string | null = null
  try {
    hosts =
      (
        await control<ObjectHostList>(
          `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/objects/hosts`
        )
      ).hosts ?? []
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404))
      problem = t("appObjects.hostsUnavailable", {
        error: errorMessage(error),
      })
  }

  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })

  return (
    <SectionCard
      title={t("appObjects.hosts")}
      description={t("appObjects.hostsHint")}
      flush={!problem && hosts.length > 0}
    >
      {problem ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : hosts.length === 0 ? (
        <EmptyState
          title={t("appObjects.hostsNone")}
          description={t("appObjects.hostsNoneHint")}
          icon={ServerIcon}
        />
      ) : (
        <DataTable
          bare
          id="durable-object-hosts"
          columns={[
            { id: "host", header: t("appObjects.host"), sortable: true },
            { id: "state", header: t("appObjects.hostState") },
            { id: "language", header: t("appObjects.language") },
            { id: "classes", header: t("appObjects.hostClasses") },
            { id: "runner", header: t("appObjects.hostRunner") },
            { id: "updated", header: t("appObjects.hostUpdated") },
          ]}
          empty={t("appObjects.hostsNone")}
          emptyIcon={ServerIcon}
          rows={hosts.map((host) => {
            const name = host.component
              ? t("appObjects.hostClassHost", { component: host.component })
              : t("appObjects.hostWorkerd")
            return {
              id: `${host.runtime}:${host.component ?? ""}`,
              sortValues: { host: name },
              cells: {
                host: (
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <NameCell icon={ServerIcon}>{name}</NameCell>
                    <span className="text-xs text-muted-foreground">
                      {runtimeLabel(host.runtime, t)}
                    </span>
                  </div>
                ),
                state: (
                  <div className="flex max-w-xs flex-col items-start gap-1">
                    <StatusBadge
                      tone={STATE_TONE[host.state] ?? "neutral"}
                      pulse={host.state === "starting"}
                    >
                      {STATE[host.state] ? t(STATE[host.state]) : host.state}
                    </StatusBadge>
                    {host.state === "failed" && host.message && (
                      <span className="text-xs break-words text-muted-foreground">
                        {host.message}
                      </span>
                    )}
                  </div>
                ),
                language: (
                  <div className="flex flex-col items-start gap-1">
                    <LanguageBadge
                      language={
                        // Reports before ADR-0121 §17 left workerd's language empty.
                        host.language ??
                        (host.component === null ? "javascript" : null)
                      }
                      t={t}
                    />
                    {host.sdk_version && (
                      <span className="text-xs text-muted-foreground">
                        {t("appObjects.hostSdk")}{" "}
                        <code className="font-mono">{host.sdk_version}</code>
                      </span>
                    )}
                  </div>
                ),
                classes:
                  host.classes.length > 0 ? (
                    <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                      {host.classes.map((c) => (
                        <code key={c} className="font-mono text-xs">
                          {c}
                        </code>
                      ))}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {t("appObjects.hostNoClasses")}
                    </span>
                  ),
                runner: (
                  <span
                    className="inline-flex items-center gap-1.5 text-sm"
                    title={
                      host.runner.available
                        ? t("appObjects.available")
                        : t("appObjects.unavailableRunner")
                    }
                  >
                    <StatusDot
                      tone={host.runner.available ? "success" : "danger"}
                    />
                    {host.runner.name ?? (
                      <span
                        className="text-muted-foreground"
                        title={host.runner.id}
                      >
                        <span aria-hidden>— </span>
                        {t("appObjects.hostRunnerRemoved")}
                      </span>
                    )}
                    <span className="sr-only">
                      {host.runner.available
                        ? t("appObjects.available")
                        : t("appObjects.unavailableRunner")}
                    </span>
                  </span>
                ),
                updated: (
                  <time
                    dateTime={host.updated_at}
                    className="text-sm whitespace-nowrap text-muted-foreground"
                  >
                    {dateTime.format(new Date(host.updated_at))}
                  </time>
                ),
              },
            }
          })}
        />
      )}
    </SectionCard>
  )
}
