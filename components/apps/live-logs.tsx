"use client"

import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react"
import * as React from "react"

import { eventStore } from "@/components/apps/event-store"
import { StatusBadge } from "@/components/opngw/status-badge"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"
import type { LogLine } from "@/lib/types"

/** Lines kept in the browser; older ones drop out. */
const LIMIT = 1000

const logs = eventStore<{ lines: LogLine[]; count: number }>(
  "line",
  { lines: [], count: 0 },
  (value, data) => {
    let line: LogLine
    try {
      line = JSON.parse(data) as LogLine
    } catch {
      return value
    }
    const lines =
      value.lines.length >= LIMIT
        ? [...value.lines.slice(value.lines.length - LIMIT + 1), line]
        : [...value.lines, line]
    return { lines, count: value.count + 1 }
  }
)

/**
 * Live tail of an application's logs over Server-Sent Events (`url`, the console's relay): the
 * newest lines follow at the bottom; Pause holds the view while lines keep arriving.
 */
export function LiveLogs({ url }: { url: string }) {
  const { t } = useI18n()
  const state = React.useSyncExternalStore(
    React.useCallback((listener) => logs.subscribe(url, listener), [url]),
    () => logs.snapshot(url),
    () => logs.empty
  )
  const [held, setHeld] = React.useState<LogLine[] | null>(null)
  const lines = held ?? state.value.lines
  // Scrolls the box to the end whenever this sentinel mounts again (a new line while following).
  const follow = (node: HTMLDivElement | null) => {
    const box = node?.parentElement
    if (box) box.scrollTop = box.scrollHeight
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {state.ended ? (
          <StatusBadge tone={state.error ? "danger" : "neutral"}>
            {t("apps.liveEnded")}
          </StatusBadge>
        ) : held ? (
          <StatusBadge tone="neutral">{t("apps.livePaused")}</StatusBadge>
        ) : (
          <StatusBadge tone="success" pulse>
            {t("apps.liveOn")}
          </StatusBadge>
        )}
        <span className="text-xs text-muted-foreground">
          {t("apps.liveLines", { count: String(lines.length) })}
        </span>
        <span className="flex-1" />
        {state.ended ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setHeld(null)
              logs.restart(url)
            }}
          >
            <RotateCcwIcon data-icon="inline-start" />
            {t("apps.liveReconnect")}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHeld(held ? null : state.value.lines)}
          >
            {held ? (
              <PlayIcon data-icon="inline-start" />
            ) : (
              <PauseIcon data-icon="inline-start" />
            )}
            {held ? t("apps.liveResume") : t("apps.livePause")}
          </Button>
        )}
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <div className="max-h-[32rem] min-h-40 overflow-auto rounded-lg border bg-muted/30 p-3 font-mono text-xs leading-5">
        {lines.length === 0 ? (
          <p className="text-muted-foreground">
            {state.ended ? t("apps.noLogs") : t("apps.liveWaiting")}
          </p>
        ) : (
          lines.map((l, index) => (
            <div
              key={`${state.value.count - lines.length + index}`}
              className="flex gap-3 whitespace-pre-wrap"
            >
              <span className="shrink-0 text-muted-foreground">
                {l.time.slice(11, 19)}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {l.component}#{l.replica}
              </span>
              <span
                className={
                  l.stream === "stderr" ? "min-w-0 text-destructive" : "min-w-0"
                }
              >
                {l.text}
              </span>
            </div>
          ))
        )}
        {!held && <div key={state.value.count} ref={follow} />}
      </div>
    </div>
  )
}
