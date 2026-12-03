import { EmptyState } from "@/components/page/empty-state"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

export interface Column {
  label: React.ReactNode
  /** Right-aligned numbers, or a narrow column for row actions. */
  align?: "right"
  className?: string
}

/**
 * A list in a card: optional toolbar (search, filters, primary action) above a table with a muted
 * header; the empty state replaces the table. Rows are server-rendered cells. `bare` renders only
 * the table (inside another card, e.g. a flush SectionCard) with a plain empty line.
 */
export function DataTable({
  columns,
  rows: input,
  empty,
  emptyIcon,
  emptyAction,
  toolbar,
  footer,
  bare,
  className,
}: {
  columns: (Column | string)[]
  /** Rows with a stable key, or plain cell arrays (keyed by position). */
  rows: ({ key: string; cells: React.ReactNode[] } | React.ReactNode[])[]
  empty: React.ReactNode
  emptyIcon?: React.ComponentProps<typeof EmptyState>["icon"]
  emptyAction?: React.ReactNode
  toolbar?: React.ReactNode
  /** Under the card, e.g. the pager. */
  footer?: React.ReactNode
  bare?: boolean
  className?: string
}) {
  const cols = columns.map((c) => (typeof c === "string" ? { label: c } : c))
  const rows = input.map((row, i) =>
    Array.isArray(row) ? { key: String(i), cells: row } : row
  )
  const table = (
    <Table>
      <TableHeader className="bg-muted/50">
        <TableRow className="hover:bg-transparent">
          {cols.map((c, i) => (
            <TableHead
              key={i}
              className={cn(
                "h-10 px-4 text-muted-foreground",
                c.align === "right" && "text-right",
                c.className
              )}
            >
              {c.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            {row.cells.map((cell, i) => (
              <TableCell
                key={i}
                className={cn(
                  "h-12 px-4",
                  cols[i]?.align === "right" && "text-right tabular-nums"
                )}
              >
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
  if (bare) {
    return (
      <div className={className}>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-muted-foreground">{empty}</p>
        ) : (
          table
        )}
        {footer && <div className="border-t px-4 py-3">{footer}</div>}
      </div>
    )
  }
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
      {rows.length === 0 ? (
        <EmptyState title={empty} icon={emptyIcon}>
          {emptyAction}
        </EmptyState>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">{table}</Card>
      )}
      {footer}
    </div>
  )
}

export { SearchField } from "@/components/page/search-field"
