import { SearchXIcon } from "lucide-react"
import Link from "next/link"

import type { Tone } from "@/components/opngw/status-badge"
import { getT } from "@/lib/i18n/server"
import { cn } from "@/lib/utils"

const DOT: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  neutral: "bg-muted-foreground/50",
  info: "bg-info",
}

export interface LogColumn {
  label: string
  align?: "right"
  /** Width of the cells' content, beyond which it truncates (`max-w-80`). */
  className?: string
}

export interface LogRow {
  key: string
  /** The status dot of the first column. */
  tone: Tone
  /** Accessible name of the dot (the level or action). */
  toneLabel?: string
  cells: React.ReactNode[]
}

/**
 * The rows of a log: dense, monospace, a status dot first; long values truncate and the table
 * scrolls sideways inside its area. Without rows, a hint and (when filtered) a link that clears
 * the filters.
 */
export async function LogTable({
  columns,
  rows,
  empty,
  clearHref,
}: {
  columns: LogColumn[]
  rows: LogRow[]
  /** Shown when nothing was recorded at all. */
  empty: string
  /** Set when filters are active: "no records match" with a link to clear them. */
  clearHref?: string
}) {
  const t = await getT()
  if (rows.length === 0) {
    return (
      <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 p-6 text-center">
        <SearchXIcon aria-hidden className="size-5 text-muted-foreground" />
        <p className="text-sm font-medium">
          {clearHref ? t("logs.noMatch") : empty}
        </p>
        {clearHref && (
          <Link
            href={clearHref}
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {t("logs.clearAll")}
          </Link>
        )}
      </div>
    )
  }
  return (
    <table className="w-full caption-bottom font-mono text-xs">
      <thead className="sticky top-0 z-10 bg-background">
        <tr className="h-8 border-b text-[0.68rem] tracking-wide text-muted-foreground uppercase">
          <th className="w-6 pl-3">
            <span className="sr-only">{t("logs.level")}</span>
          </th>
          {columns.map((c) => (
            <th
              key={c.label}
              scope="col"
              className={cn(
                "px-3 text-left font-medium whitespace-nowrap",
                c.align === "right" && "text-right"
              )}
            >
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="h-8 border-b hover:bg-muted/50">
            <td className="w-6 pl-3">
              <span
                role="img"
                aria-label={row.toneLabel ?? row.tone}
                className={cn("block size-2 rounded-full", DOT[row.tone])}
              />
            </td>
            {row.cells.map((cell, i) => (
              <td
                key={columns[i]?.label ?? i}
                className={cn(
                  "px-3 whitespace-nowrap",
                  columns[i]?.align === "right" && "text-right tabular-nums"
                )}
              >
                <div className={cn("truncate", columns[i]?.className)}>
                  {cell}
                </div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * The line under the table: how many rows are shown, and links to older and back to the newest
 * rows (time or sequence cursors of the control API), or that there is nothing more to load.
 */
export async function LogFooter({
  shown,
  loaded,
  olderHref,
  newestHref,
  rangeEnd,
}: {
  /** Formatted number of rows in the table. */
  shown: string
  /** Formatted number of loaded rows, when filters of the loaded rows hid some. */
  loaded?: string
  /** The next page, when the page was full. */
  olderHref?: string
  /** Back to the newest rows, when paged. */
  newestHref?: string
  /** The time range ends within the loaded rows. */
  rangeEnd?: boolean
}) {
  const t = await getT()
  const count = loaded
    ? t("logs.rowsOf", { count: shown, loaded })
    : t("logs.rows", { count: shown })
  return (
    <>
      <span>
        {olderHref
          ? count
          : rangeEnd
            ? t("logs.noMoreRange", { count })
            : t("logs.noMore", { count })}
      </span>
      <span className="flex items-center gap-3">
        {newestHref && (
          <Link
            href={newestHref}
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("logs.newest")}
          </Link>
        )}
        {olderHref && (
          <Link
            href={olderHref}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t("logs.older")}
          </Link>
        )}
      </span>
    </>
  )
}
