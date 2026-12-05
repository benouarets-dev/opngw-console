"use client"

import { PauseIcon, PlayIcon, RotateCcwIcon, Trash2Icon } from "lucide-react"
import * as React from "react"

import { eventStore } from "@/components/apps/event-store"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { useI18n } from "@/lib/i18n/client"
import type { ChangeEvent } from "@/lib/types"

/** Events kept in the browser; older ones drop out. */
const LIMIT = 500

const OPERATIONS = ["INSERT", "UPDATE", "DELETE", "TRUNCATE"] as const

const TONE: Record<ChangeEvent["type"], Tone> = {
  INSERT: "success",
  UPDATE: "info",
  DELETE: "danger",
  TRUNCATE: "warning",
}

/** Newest first, with a count of every event seen (for keys and the "dropped out" hint). */
const changes = eventStore<{ events: ChangeEvent[]; count: number }>(
  "change",
  { events: [], count: 0 },
  (value, data) => {
    let event: ChangeEvent
    try {
      event = JSON.parse(data) as ChangeEvent
    } catch {
      return value
    }
    return {
      events: [event, ...value.events.slice(0, LIMIT - 1)],
      count: value.count + 1,
    }
  }
)

const json = (value: unknown) => JSON.stringify(value, null, 2)

/**
 * Live tail of a database change stream (opngw ADR-0128) over Server-Sent Events from the
 * console's relay (`url`): newest events on top, filtered by table and operation in the browser;
 * Pause holds the view while events keep arriving, Clear empties it.
 */
export function LiveChanges({
  url,
  tables,
}: {
  url: string
  /** The captured tables, offered as filters next to the ones seen so far. */
  tables: string[]
}) {
  const { t, locale } = useI18n()
  const state = React.useSyncExternalStore(
    React.useCallback((listener) => changes.subscribe(url, listener), [url]),
    () => changes.snapshot(url),
    () => changes.empty
  )
  const [held, setHeld] = React.useState<{
    events: ChangeEvent[]
    count: number
  } | null>(null)
  // Events up to this count are cleared from the view.
  const [clearedAt, setClearedAt] = React.useState(0)
  const [table, setTable] = React.useState("")
  const [operation, setOperation] = React.useState("")
  const view = held ?? state.value
  const all = view.events.slice(0, Math.max(0, view.count - clearedAt))
  const shown = all.filter(
    (e) =>
      (!table || `${e.schema ? `${e.schema}.` : ""}${e.table}` === table) &&
      (!operation || e.type === operation)
  )
  const known = Array.from(
    new Set([
      ...tables,
      ...state.value.events.map(
        (e) => `${e.schema ? `${e.schema}.` : ""}${e.table}`
      ),
    ])
  ).sort()
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "medium" })
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {state.ended ? (
          <StatusBadge tone={state.error ? "danger" : "neutral"}>
            {t("appChanges.ended")}
          </StatusBadge>
        ) : held ? (
          <StatusBadge tone="neutral">{t("appChanges.paused")}</StatusBadge>
        ) : (
          <StatusBadge tone="success" pulse>
            {t("appChanges.live")}
          </StatusBadge>
        )}
        <span className="text-xs text-muted-foreground">
          {t("appChanges.count", {
            shown: String(shown.length),
            total: String(all.length),
          })}
        </span>
        <span className="flex-1" />
        <NativeSelect
          size="sm"
          className="w-auto"
          value={table}
          onChange={(event) => setTable(event.target.value)}
          aria-label={t("appChanges.table")}
        >
          <NativeSelectOption value="">
            {t("appChanges.allTables")}
          </NativeSelectOption>
          {known.map((name) => (
            <NativeSelectOption key={name} value={name}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          size="sm"
          className="w-auto"
          value={operation}
          onChange={(event) => setOperation(event.target.value)}
          aria-label={t("appChanges.operation")}
        >
          <NativeSelectOption value="">
            {t("appChanges.allOperations")}
          </NativeSelectOption>
          {OPERATIONS.map((op) => (
            <NativeSelectOption key={op} value={op}>
              {op}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setHeld(null)
            setClearedAt(state.value.count)
          }}
        >
          <Trash2Icon data-icon="inline-start" />
          {t("appChanges.clear")}
        </Button>
        {state.ended ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setHeld(null)
              setClearedAt(0)
              changes.restart(url)
            }}
          >
            <RotateCcwIcon data-icon="inline-start" />
            {t("appChanges.reconnect")}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHeld(held ? null : state.value)}
          >
            {held ? (
              <PlayIcon data-icon="inline-start" />
            ) : (
              <PauseIcon data-icon="inline-start" />
            )}
            {held ? t("appChanges.resume") : t("appChanges.pause")}
          </Button>
        )}
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <div className="max-h-[36rem] min-h-40 overflow-auto rounded-lg border">
        {shown.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {state.ended
              ? t("appChanges.none")
              : all.length > 0
                ? t("appChanges.noMatch")
                : t("appChanges.waiting")}
          </p>
        ) : (
          <ul className="divide-y">
            {shown.map((e) => (
              <li key={e.id}>
                <details className="group">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-3 py-2 text-sm hover:bg-muted/40">
                    <span className="w-20 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                      {e.commit_timestamp
                        ? time.format(new Date(e.commit_timestamp))
                        : "–"}
                    </span>
                    <StatusBadge tone={TONE[e.type]}>{e.type}</StatusBadge>
                    <span className="font-mono text-xs">
                      {e.schema ? `${e.schema}.` : ""}
                      {e.table}
                    </span>
                    {e.primary_key !== undefined && e.primary_key !== null && (
                      <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                        {JSON.stringify(e.primary_key)}
                      </span>
                    )}
                    <span className="flex-1" />
                    {e.too_large && (
                      <StatusBadge tone="warning">
                        {t("appChanges.tooLarge")}
                      </StatusBadge>
                    )}
                    <span className="font-mono text-xs text-muted-foreground">
                      {e.cursor}
                    </span>
                  </summary>
                  <div className="grid gap-3 bg-muted/30 px-3 py-3 md:grid-cols-2">
                    {(["record", "old_record"] as const).map((key) => (
                      <div key={key} className="flex min-w-0 flex-col gap-1">
                        <span className="text-xs font-medium text-muted-foreground">
                          {key === "record"
                            ? t("appChanges.record")
                            : t("appChanges.oldRecord")}
                        </span>
                        <pre className="overflow-auto rounded-md border bg-background p-2 font-mono text-xs leading-5">
                          {e[key] === null || e[key] === undefined
                            ? "null"
                            : json(e[key])}
                        </pre>
                      </div>
                    ))}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
