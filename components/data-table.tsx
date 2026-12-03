import { EmptyState } from "@/components/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** Server-rendered table (shadcn/ui Table) in a card, with the console's empty state. */
export function DataTable({
  columns,
  rows,
  empty,
  bare,
}: {
  columns: string[]
  rows: React.ReactNode[][]
  empty: string
  /** Inside a card (Panel): no border of its own. */
  bare?: boolean
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title={empty}
        className={bare ? "rounded-none border-0 py-8 shadow-none" : undefined}
      />
    )
  }
  return (
    <div
      className={cn(
        "overflow-x-auto",
        !bare && "rounded-xl border bg-card shadow-xs"
      )}
    >
      <Table>
        <TableHeader className="bg-muted/50 [&_tr]:hover:bg-transparent">
          <TableRow>
            {columns.map((c, i) => (
              <TableHead
                key={i}
                className="h-10 px-4 text-xs font-medium tracking-wide text-muted-foreground uppercase"
              >
                {c}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((cells, r) => (
            <TableRow key={r}>
              {cells.map((cell, c) => (
                <TableCell key={c} className="h-12 px-4">
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
