import {
  type DataTableColumn,
  type DataTableRow,
  DataTableView,
} from "@/components/page/data-table-view"
import { EmptyState } from "@/components/page/empty-state"

export type { DataTableColumn, DataTableRow }

/**
 * A list in a card (shadcn/ui Data Table on TanStack Table): optional toolbar (search, filters,
 * view) with a Columns menu, sortable headers, and the empty state instead of the table. Server
 * pages pass serializable columns and rows of pre-rendered cells; the server and the URL stay the
 * source of truth for search, filters, paging (`footer`, e.g. the Pager) and server sorting
 * (`sortHref`). `bare` renders only the table (inside another card, e.g. a flush SectionCard) with
 * a plain empty line.
 */
export function DataTable({
  id,
  columns,
  rows,
  empty,
  emptyIcon,
  emptyDescription,
  emptyAction,
  toolbar,
  columnsMenu,
  footer,
  bare,
  className,
}: {
  /** Names the table for its stored column visibility (defaults to the column ids). */
  id?: string
  columns: DataTableColumn[]
  rows: DataTableRow[]
  empty: React.ReactNode
  emptyIcon?: React.ComponentProps<typeof EmptyState>["icon"]
  /** A hint under the empty state's title. */
  emptyDescription?: React.ReactNode
  emptyAction?: React.ReactNode
  toolbar?: React.ReactNode
  /** The Columns menu; by default shown with a toolbar or with more than three columns. */
  columnsMenu?: boolean
  /** Under the card, e.g. the pager. */
  footer?: React.ReactNode
  bare?: boolean
  className?: string
}) {
  return (
    <DataTableView
      id={id}
      columns={columns}
      rows={rows}
      toolbar={toolbar}
      columnsMenu={columnsMenu}
      footer={footer}
      bare={bare}
      className={className}
      emptyState={
        bare ? (
          <p className="px-4 py-6 text-center text-muted-foreground">{empty}</p>
        ) : (
          <EmptyState
            title={empty}
            description={emptyDescription}
            icon={emptyIcon}
          >
            {emptyAction}
          </EmptyState>
        )
      }
    />
  )
}

export { SearchField } from "@/components/page/search-field"
