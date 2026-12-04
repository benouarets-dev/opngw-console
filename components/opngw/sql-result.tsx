"use client"

import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  DatabaseIcon,
} from "lucide-react"
import * as React from "react"

import { EmptyState } from "@/components/opngw/empty-state"
import { buttonVariants } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

/**
 * A value of a result: `null`, booleans, numbers, larger integers and decimals as strings, JSON
 * as JSON, blobs as `{"blob": "<base64>"}`, everything else as text.
 */
export type SqlValue =
  | null
  | boolean
  | number
  | string
  | { blob: string }
  | Record<string, unknown>
  | unknown[]

/** The result of one statement, or a page of a table's rows. */
export interface SqlResult {
  /** The columns in order; a result may repeat a name. `type` is the engine's type name. */
  columns: { name: string; type?: string | null }[]
  rows: SqlValue[][]
  row_count: number
  /** More rows than one result holds: the rest was left out. */
  truncated: boolean
  /** The statement's first keyword, e.g. `SELECT`. */
  command: string
  /** Rows inserted, updated or deleted. */
  changes: number
  duration_ms: number
}

function isBlob(value: SqlValue): value is { blob: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1 &&
    typeof (value as { blob?: unknown }).blob === "string"
  )
}

/** Bytes of a base64 string. */
function blobSize(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0
  return Math.floor((base64.length * 3) / 4) - padding
}

/** The text of a value as it is shown, copied and sorted. */
export function sqlText(value: SqlValue): string {
  if (value === null) return "NULL"
  if (typeof value === "string") return value
  if (typeof value === "number" || typeof value === "boolean")
    return String(value)
  if (isBlob(value)) return `BLOB (${blobSize(value.blob)} B)`
  return JSON.stringify(value)
}

/** One value of a result: NULL and blobs muted, numbers tabular, long text cut with a tooltip. */
export function SqlCell({ value }: { value: SqlValue }) {
  if (value === null || isBlob(value)) {
    return (
      <span className="font-mono text-xs text-muted-foreground italic">
        {sqlText(value)}
      </span>
    )
  }
  const text = sqlText(value)
  return (
    <span
      className={
        typeof value === "number"
          ? "font-mono text-xs tabular-nums"
          : "block max-w-[28rem] truncate font-mono text-xs"
      }
      title={text.length > 40 ? text : undefined}
    >
      {text}
    </span>
  )
}

type Sort = { column: number; direction: "asc" | "desc" } | null

function compare(a: SqlValue, b: SqlValue): number {
  if (a === null) return b === null ? 0 : 1
  if (b === null) return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return sqlText(a).localeCompare(sqlText(b), undefined, { numeric: true })
}

/**
 * The rows of a result as a dense table: each header shows the column's name and, with
 * `types`, its type below. A click on a header sorts the loaded rows (NULL last). Columns are
 * addressed by position, since a result may repeat a name.
 */
export function SqlResultTable({
  result,
  empty,
  types = false,
  sortLabel = "Sort by {column}",
}: {
  result: SqlResult
  /** Shown instead of the table when there are no rows. */
  empty: React.ReactNode
  /** Show each column's type under its name. */
  types?: boolean
  /** Accessible name of a header's sort button; `{column}` is the column's name. */
  sortLabel?: string
}) {
  const [sort, setSort] = React.useState<Sort>(null)
  if (result.rows.length === 0) {
    return <EmptyState className="m-3" icon={DatabaseIcon} title={empty} />
  }
  const rows = result.rows.map((row, index) => ({ row, index }))
  if (sort) {
    const factor = sort.direction === "asc" ? 1 : -1
    rows.sort(
      (a, b) =>
        factor *
          compare(a.row[sort.column] ?? null, b.row[sort.column] ?? null) ||
        a.index - b.index
    )
  }
  const toggle = (column: number) =>
    setSort((current) =>
      current?.column !== column
        ? { column, direction: "asc" }
        : current.direction === "asc"
          ? { column, direction: "desc" }
          : null
    )
  return (
    <Table data-slot="sql-result">
      <TableHeader className="sticky top-0 z-10 bg-muted">
        <TableRow className="hover:bg-transparent">
          {result.columns.map((column, i) => {
            const sorted = sort?.column === i ? sort.direction : undefined
            const Icon =
              sorted === "asc"
                ? ArrowUpIcon
                : sorted === "desc"
                  ? ArrowDownIcon
                  : ArrowUpDownIcon
            return (
              <TableHead
                key={i}
                aria-sort={
                  sorted === "asc"
                    ? "ascending"
                    : sorted === "desc"
                      ? "descending"
                      : undefined
                }
                className="h-auto px-3 py-1.5 align-top"
              >
                <button
                  type="button"
                  aria-label={sortLabel.replaceAll("{column}", column.name)}
                  onClick={() => toggle(i)}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "-ml-2 h-auto flex-col items-start gap-0 px-2 py-1 font-mono text-xs font-medium text-muted-foreground hover:text-foreground",
                    sorted && "text-foreground"
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    {column.name}
                    <Icon className={cn("size-3", !sorted && "opacity-50")} />
                  </span>
                  {types && column.type && (
                    <span className="text-[0.7rem] font-normal text-muted-foreground/80">
                      {column.type}
                    </span>
                  )}
                </button>
              </TableHead>
            )
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ row, index }) => (
          <TableRow key={index}>
            {row.map((value, i) => (
              <TableCell key={i} className="h-9 px-3">
                <SqlCell value={value} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
