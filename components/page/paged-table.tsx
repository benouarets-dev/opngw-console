import { DataTable } from "@/components/page/data-table"
import { Pager } from "@/components/page/pager"
import { paginate } from "@/lib/paging"

/**
 * A DataTable of a list that is loaded completely, paged on the server by `?page=` (or another
 * parameter name when a page has two lists).
 */
export function PagedTable({
  page,
  name = "page",
  params,
  rows,
  ...table
}: Omit<React.ComponentProps<typeof DataTable>, "footer"> & {
  page: string | string[] | undefined
  name?: string
  /** Query parameters to keep (search, tab). */
  params?: Record<string, string | undefined>
}) {
  const paged = paginate(rows, page)
  return (
    <DataTable
      {...table}
      rows={paged.rows}
      footer={
        <Pager
          page={paged.page}
          total={paged.total}
          params={params}
          name={name}
        />
      }
    />
  )
}
