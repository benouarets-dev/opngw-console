import {
  KumoTable,
  KumoTableBody,
  KumoTableCell,
  KumoTableHead,
  KumoTableHeader,
  KumoTableRow,
} from "@/components/kumo"
import { EmptyState } from "@/components/empty-state"

/** Server-rendered table (Kumo Table) with the console's empty state. */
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
        className={bare ? "rounded-none border-0 py-8" : undefined}
      />
    )
  }
  return (
    <div
      className={
        bare ? "overflow-x-auto" : "overflow-x-auto rounded-lg border bg-card"
      }
    >
      <KumoTable>
        <KumoTableHeader>
          <KumoTableRow>
            {columns.map((c, i) => (
              <KumoTableHead key={i}>{c}</KumoTableHead>
            ))}
          </KumoTableRow>
        </KumoTableHeader>
        <KumoTableBody>
          {rows.map((cells, r) => (
            <KumoTableRow key={r}>
              {cells.map((cell, c) => (
                <KumoTableCell key={c}>{cell}</KumoTableCell>
              ))}
            </KumoTableRow>
          ))}
        </KumoTableBody>
      </KumoTable>
    </div>
  )
}
