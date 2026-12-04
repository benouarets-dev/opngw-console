"use client"

import * as React from "react"

import { DeploymentBadge } from "@/components/opngw/deployment-status"
import { eventStore } from "@/components/apps/event-store"
import { Code } from "@/components/app/code"
import { SectionCard } from "@/components/app/section-card"
import { StatusBadge } from "@/components/opngw/status-badge"
import { useI18n } from "@/lib/i18n/client"
import type { ApplicationDeployment, BuildOutputEvent } from "@/lib/types"

/** Most characters of live output kept per build in the browser (the end is shown). */
const OUTPUT_MAX = 128 * 1024

/** Live output of one build, by component. */
interface BuildOutput {
  build: string
  text: string
  truncated: boolean
  capped: boolean
}

interface Progress {
  deployment: ApplicationDeployment | null
  output: Record<string, BuildOutput>
}

function appendOutput(
  output: Record<string, BuildOutput>,
  event: BuildOutputEvent
): Record<string, BuildOutput> {
  const previous = output[event.component]
  const keep = !event.reset && previous?.build === event.build
  let text = (keep ? previous.text : "") + event.text
  let truncated = event.truncated
  if (text.length > OUTPUT_MAX) {
    const cut = text.indexOf("\n", text.length - OUTPUT_MAX)
    text = text.slice(cut === -1 ? text.length - OUTPUT_MAX : cut + 1)
    truncated = true
  }
  return {
    ...output,
    [event.component]: {
      build: event.build,
      text,
      truncated: truncated || (keep && previous.truncated),
      capped: event.capped,
    },
  }
}

const deployments = eventStore<Progress>(
  ["deployment", "build_output"],
  { deployment: null, output: {} },
  (value, data, event) => {
    try {
      if (event === "build_output") {
        return {
          ...value,
          output: appendOutput(value.output, JSON.parse(data)),
        }
      }
      return { ...value, deployment: JSON.parse(data) }
    } catch {
      return value
    }
  }
)

/** Keeps a log scrolled to its end while it grows (a ref callback per length, no effect). */
function useFollow(length: number) {
  return React.useCallback(
    (node: HTMLDivElement | null) => {
      const pre = node?.querySelector("pre")
      if (pre && length > 0) pre.scrollTop = pre.scrollHeight
    },
    [length]
  )
}

/** A build's log: live output while it runs (when the runner sends it), else the stored end. */
function BuildLog({
  log,
  live,
}: {
  log: string | null
  live: BuildOutput | undefined
}) {
  const { t } = useI18n()
  const value = live ? live.text : log
  const follow = useFollow(live ? live.text.length : 0)
  return (
    <div ref={follow} className="mx-4 mb-4 flex flex-col gap-1.5">
      {live?.truncated && (
        <p className="text-xs text-muted-foreground">
          {t("apps.buildOutputTruncated")}
        </p>
      )}
      <Code
        value={value || "–"}
        size="sm"
        wrap
        className="w-auto"
        contentClassName="max-h-96"
      />
      {live?.capped && (
        <p className="text-xs text-muted-foreground">
          {t("apps.buildOutputCapped")}
        </p>
      )}
    </div>
  )
}

/**
 * An unfinished deployment as it progresses (`url`, the console's relay of its events): status,
 * message, containers and the logs of its builds (live while they run, from runners that send
 * their output), until it has succeeded, failed or was replaced.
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
  const d = state.value.deployment ?? initial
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
                <BuildLog
                  log={b.log}
                  live={
                    b.status === "running" || b.status === "queued"
                      ? state.value.output[b.component]
                      : undefined
                  }
                />
              </details>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
