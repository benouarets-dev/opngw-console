import { InboxIcon } from "lucide-react"

import {
  KumoEmpty,
  KumoTable,
  KumoTableBody,
  KumoTableCell,
  KumoTableHead,
  KumoTableHeader,
  KumoTableRow,
} from "@/components/kumo"

/** Server-rendered table with an empty state (Kumo Table and Empty). */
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
    return (
      <KumoEmpty
        size="sm"
        icon={<InboxIcon className="size-8 text-muted-foreground" />}
        title={empty}
        className="rounded-lg border border-dashed"
      />
    )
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
