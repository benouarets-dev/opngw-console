import { SearchXIcon } from "lucide-react"

import { DataTable } from "@/components/opngw/data-table"
import { EmptyState } from "@/components/opngw/empty-state"
import { ResourceGrid } from "@/components/opngw/resource-grid"
import type { View } from "@/components/opngw/view-toggle"

/**
 * A list page's content: the DataTable (toolbar with the Columns menu) or, in the grid view, the
 * toolbar above ResourceCards. With nothing to show it is the empty state with the create action,
 * or "Nothing found" when a search or filter is set.
 */
export function ResourceList({
  view = "list",
  cards,
  filtered,
  toolbar,
  footer,
  empty,
  emptyIcon,
  emptyDescription,
  emptyAction,
  noMatch = "Nothing found.",
  ...table
}: React.ComponentProps<typeof DataTable> & {
  /** `list` shows the DataTable, `grid` the cards. */
  view?: View
  /** The ResourceCards of the grid view. */
  cards?: React.ReactNode
  /** A search or filter is set: an empty list means no match. */
  filtered?: boolean
  /** The empty state's title when `filtered`. */
  noMatch?: React.ReactNode
}) {
  const emptyProps = filtered
    ? { empty: noMatch, emptyIcon: SearchXIcon }
    : { empty, emptyIcon, emptyDescription, emptyAction }
  if (view === "list" || !cards) {
    return (
      <DataTable toolbar={toolbar} footer={footer} {...emptyProps} {...table} />
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
      {table.rows.length === 0 ? (
        <EmptyState
          title={emptyProps.empty}
          description={
            "emptyDescription" in emptyProps
              ? emptyProps.emptyDescription
              : undefined
          }
          icon={emptyProps.emptyIcon}
        >
          {"emptyAction" in emptyProps ? emptyProps.emptyAction : undefined}
        </EmptyState>
      ) : (
        <ResourceGrid>{cards}</ResourceGrid>
      )}
      {footer}
    </div>
  )
}
