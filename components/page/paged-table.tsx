import { DataTable } from "@/components/page/data-table"
import { Pager } from "@/components/page/pager"
import { paginate } from "@/lib/paging"
import { formatSort, nextSort, parseSort, sortRows } from "@/lib/sorting"

/**
 * A DataTable of a list that is loaded completely, paged on the server by `?page=` (or another
 * parameter name when a page has two lists). With `sort`, sortable columns sort the whole list on
 * the server by `?sort=` (`name`, `-name`) and the rows' `sortValues`; without it they sort only
 * the rows of the current page in the browser.
 */
export function PagedTable({
  page,
  name = "page",
  params = {},
  sort,
  rows,
  columns,
  ...table
}: Omit<React.ComponentProps<typeof DataTable>, "footer"> & {
  page: string | string[] | undefined
  name?: string
  /** Query parameters to keep (search, tab). */
  params?: Record<string, string | undefined>
  /** Server sorting: the current `?sort=` value (and its parameter name, default `sort`). */
  sort?: { value: string | string[] | undefined; name?: string }
}) {
  const sortName = sort?.name ?? "sort"
  const current = sort ? parseSort(sort.value) : null
  const active =
    current && columns.some((c) => c.id === current.id && c.sortable)
      ? current
      : null
  const keep = sort ? { ...params, [sortName]: formatSort(active) } : params
  const href = (value: string | undefined) => {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, [sortName]: value }))
      if (v) query.set(k, v)
    const s = query.toString()
    return s ? `?${s}` : "?"
  }
  const paged = paginate(sortRows(rows, active), page)
  return (
    <DataTable
      {...table}
      columns={
        sort
          ? columns.map((c) =>
              c.sortable
                ? {
                    ...c,
                    sortHref: href(formatSort(nextSort(active, c.id))),
                    sorted:
                      active?.id === c.id
                        ? active.desc
                          ? "desc"
                          : "asc"
                        : undefined,
                  }
                : c
            )
          : columns
      }
      rows={paged.rows}
      footer={
        <Pager
          page={paged.page}
          total={paged.total}
          params={keep}
          name={name}
        />
      }
    />
  )
}
