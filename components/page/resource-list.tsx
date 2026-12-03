import { SearchXIcon } from "lucide-react"

import { DataTable } from "@/components/page/data-table"
import { EmptyState } from "@/components/page/empty-state"
import { ResourceGrid } from "@/components/page/resource-grid"
import type { View } from "@/components/page/view-toggle"
import { getT } from "@/lib/i18n/server"

/**
 * A list page's content: the DataTable (toolbar with the Columns menu) or, in the grid view, the
 * toolbar above ResourceCards. With nothing to show it is the empty state with the create action,
 * or "Nothing found" when a search or filter is set.
 */
export async function ResourceList({
  view = "list",
  cards,
  filtered,
  toolbar,
  footer,
  empty,
  emptyIcon,
  emptyDescription,
  emptyAction,
  ...table
}: React.ComponentProps<typeof DataTable> & {
  view?: View
  /** The ResourceCards of the grid view. */
  cards?: React.ReactNode
  /** A search or filter is set: an empty list means no match. */
  filtered?: boolean
}) {
  const t = await getT()
  const emptyProps = filtered
    ? { empty: t("search.empty"), emptyIcon: SearchXIcon }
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
