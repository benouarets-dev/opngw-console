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
}: {
  columns: string[]
  rows: React.ReactNode[][]
  empty: string
}) {
  if (rows.length === 0) {
    return <EmptyState title={empty} />
  }
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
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
