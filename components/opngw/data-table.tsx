import {
  type DataTableColumn,
  type DataTableRow,
  DataTableView,
} from "@/components/opngw/data-table-view"
import { EmptyState } from "@/components/opngw/empty-state"

export type { DataTableColumn, DataTableRow }
export type { SortValue } from "@/components/opngw/data-table-view"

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
  ...view
}: Pick<
  React.ComponentProps<typeof DataTableView>,
  | "columnsLabel"
  | "showColumnsLabel"
  | "storageKey"
  | "linkAs"
  | "stickyFirstColumn"
> & {
  /** Names the table for its stored column visibility (defaults to the column ids). */
  id?: string
  /** The columns in order: id, header, sorting and alignment. */
  columns: DataTableColumn[]
  /** The rows: an id and pre-rendered cells by column id. */
  rows: DataTableRow[]
  /** The empty state's title when there are no rows. */
  empty: React.ReactNode
  /** The empty state's icon. */
  emptyIcon?: React.ComponentProps<typeof EmptyState>["icon"]
  /** A hint under the empty state's title. */
  emptyDescription?: React.ReactNode
  /** A button under the empty state, e.g. the create action. */
  emptyAction?: React.ReactNode
  /** Above the table, e.g. the `ListToolbar`; the Columns menu follows it. */
  toolbar?: React.ReactNode
  /** The Columns menu; by default shown with a toolbar or with more than three columns. */
  columnsMenu?: boolean
  /** Under the card, e.g. the pager. */
  footer?: React.ReactNode
  /** Only the table, for a card around it (a plain empty line instead of the empty state). */
  bare?: boolean
  /** Classes of the outer element. */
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
      {...view}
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
