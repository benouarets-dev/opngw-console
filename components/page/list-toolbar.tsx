import { SearchField } from "@/components/page/search-field"
import { FilterMenu } from "@/components/page/filter-menu"
import { type View, ViewToggle } from "@/components/page/view-toggle"
import { getT } from "@/lib/i18n/server"
import { listUrl, type ListState } from "@/lib/list"

/** One "Filter by" group of a list: a URL parameter and its options ("All" comes first). */
export interface ListFilter {
  param: string
  /** The group's title; "Filter by" by default. */
  label?: string
  options: { value: string; label: string }[]
}

/**
 * The toolbar of every list page, in this order: search (`?q=`), the filter and sort menu
 * (`?sort=` and the filters) and, for resource collections, grid or list (`?view=`). DataTable
 * adds its Columns menu after it. All state lives in the URL; the other parameters are kept.
 */
export async function ListToolbar({
  state,
  sorts,
  filters = [],
  view,
  defaultView = "list",
  placeholder,
}: {
  /** The list's current URL state (without the page). */
  state: ListState
  /** Sort options; the first is the default and has no value. */
  sorts: { value?: string; label: string }[]
  filters?: ListFilter[]
  /** The current view; without it there is no view toggle. */
  view?: View
  defaultView?: View
  placeholder?: string
}) {
  const t = await getT()
  const url = listUrl(state)
  const { q, ...keep } = state
  return (
    <>
      <SearchField
        placeholder={placeholder ?? t("search.table")}
        value={q}
        keep={keep}
      />
      <FilterMenu
        label={t("filter.title")}
        active={!!state.sort || filters.some((f) => !!state[f.param])}
        groups={[
          ...filters.map((f) => ({
            label: f.label ?? t("filter.by"),
            items: [
              {
                label: t("filter.all"),
                href: url({ [f.param]: undefined }),
                checked: !state[f.param],
              },
              ...f.options.map((o) => ({
                label: o.label,
                href: url({ [f.param]: o.value }),
                checked: state[f.param] === o.value,
              })),
            ],
          })),
          {
            label: t("filter.sortBy"),
            items: sorts.map((s) => ({
              label: s.label,
              href: url({ sort: s.value }),
              checked: state.sort === s.value,
            })),
          },
        ]}
      />
      {view && (
        <ViewToggle
          view={view}
          href={(v) => url({ view: v === defaultView ? undefined : v })}
          labels={{ grid: t("view.grid"), list: t("view.list") }}
        />
      )}
    </>
  )
}
