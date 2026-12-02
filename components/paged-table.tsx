import { DataTable } from "@/components/data-table"
import { Pager } from "@/components/pager"
import { paginate } from "@/lib/paging"

/** A {@link DataTable} that shows a page at a time, chosen by a parameter of the address. */
export function PagedTable({
  columns,
  rows: all,
  empty,
  paged,
}: React.ComponentProps<typeof DataTable> & {
  paged: {
    /** Value of the parameter. */
    page: string | undefined
    /** Name of the parameter, `page` if not set (several tables on one page). */
    name?: string
    /** Other parameters of the address. */
    params?: Record<string, string | undefined>
  }
}) {
  const { rows, page, total } = paginate(all, paged.page)
  return (
    <div className="flex flex-col gap-3">
      <DataTable columns={columns} rows={rows} empty={empty} />
      <Pager
        page={page}
        total={total}
        name={paged.name}
        params={paged.params}
      />
    </div>
  )
}
