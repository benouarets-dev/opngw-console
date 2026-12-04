import { DatabaseIcon } from "lucide-react"

import { DataTable } from "@/components/opngw/data-table"
import type { SortValue } from "@/lib/sorting"
import type { EditorResult, EditorValue } from "@/lib/types"

function isBlob(value: EditorValue): value is { blob: string } {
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

/** The text of a value as it is copied and sorted. */
function textOf(value: EditorValue): string {
  if (value === null) return "NULL"
  if (typeof value === "string") return value
  if (typeof value === "number" || typeof value === "boolean")
    return String(value)
  if (isBlob(value)) return `BLOB (${blobSize(value.blob)} B)`
  return JSON.stringify(value)
}

/** One value of a result: NULL and blobs muted, numbers tabular, long text cut with a tooltip. */
export function SqlValue({ value }: { value: EditorValue }) {
  if (value === null || isBlob(value)) {
    return (
      <span className="font-mono text-xs text-muted-foreground italic">
        {textOf(value)}
      </span>
    )
  }
  const text = textOf(value)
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

function sortValue(value: EditorValue): SortValue {
  if (value === null) return null
  if (typeof value === "number") return value
  return textOf(value)
}

/**
 * The rows of an editor result as a table. Columns are addressed by position (a result may
 * repeat a name) and cannot be hidden: every result has columns of its own.
 */
export function SqlResultTable({
  result,
  empty,
}: {
  result: EditorResult
  empty: React.ReactNode
}) {
  return (
    <DataTable
      bare
      columnsMenu={false}
      empty={empty}
      emptyIcon={DatabaseIcon}
      columns={result.columns.map((column, i) => ({
        id: `c${i}`,
        header: column.name,
        sortable: true,
        hideable: false,
      }))}
      rows={result.rows.map((row, r) => ({
        id: String(r),
        sortValues: Object.fromEntries(
          row.map((value, i) => [`c${i}`, sortValue(value)])
        ),
        cells: Object.fromEntries(
          row.map((value, i) => [`c${i}`, <SqlValue key={i} value={value} />])
        ),
      }))}
    />
  )
}
