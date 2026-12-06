import { FilterMenu } from "@/components/opngw/filter-menu"
import { SearchField } from "@/components/opngw/search-field"
import { type View, ViewToggle } from "@/components/opngw/view-toggle"

/** The state of a list in the URL: `q`, `sort`, `view` and filters; defaults are `undefined`. */
export type ListState = Record<string, string | undefined>

/** One "Filter by" group of a list: a URL parameter and its options ("All" comes first). */
export interface ListFilter {
  param: string
  /** The group's title; `labels.filterBy` by default. */
  label?: string
  options: { value: string; label: string }[]
}

/** A query string of the list with some parameters changed (`undefined` removes one). */
export function listUrl(state: ListState) {
  return (change: ListState = {}) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...state, ...change }))
      if (v) next.set(k, v)
    const s = next.toString()
    return s ? `?${s}` : "?"
  }
}

/** The default texts of a ListToolbar. */
export const LIST_TOOLBAR_LABELS = {
  search: "Search…",
  filter: "Filter and sort",
  filterBy: "Filter by",
  all: "All",
  sortBy: "Sort by",
  grid: "Grid",
  list: "List",
}

/**
 * The toolbar of a list page, in this order: search (`?q=`), the filter and sort menu (`?sort=`
 * and the filters) and, for resource collections, grid or list (`?view=`). All state lives in the
 * URL and the other parameters are kept, so it works in Server Components without client state.
 * Put it in a DataTable's `toolbar`, which adds the Columns menu after it.
 */
export function ListToolbar({
  state,
  sorts,
  filters = [],
  view,
  defaultView = "list",
  placeholder,
  labels: custom,
  linkAs,
}: {
  /** The list's current URL state (without the page). */
  state: ListState
  /** Sort options; the first is the default and has no value. */
  sorts: { value?: string; label: string }[]
  /** "Filter by" groups, each a URL parameter. */
  filters?: ListFilter[]
  /** The current view; without it there is no view toggle. */
  view?: View
  /** The view without a `?view=` parameter. */
  defaultView?: View
  /** The search placeholder; `labels.search` by default. */
  placeholder?: string
  /** Overrides of the texts; see `LIST_TOOLBAR_LABELS`. */
  labels?: Partial<typeof LIST_TOOLBAR_LABELS>
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
}) {
  const labels = { ...LIST_TOOLBAR_LABELS, ...custom }
  const url = listUrl(state)
  const { q, ...keep } = state
  return (
    <>
      <SearchField
        placeholder={placeholder ?? labels.search}
        value={q}
        keep={keep}
      />
      <FilterMenu
        label={labels.filter}
        linkAs={linkAs}
        active={!!state.sort || filters.some((f) => !!state[f.param])}
        groups={[
          ...filters.map((f) => ({
            label: f.label ?? labels.filterBy,
            items: [
              {
                label: labels.all,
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
            label: labels.sortBy,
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
          linkAs={linkAs}
          href={(v) => url({ view: v === defaultView ? undefined : v })}
          labels={{ grid: labels.grid, list: labels.list }}
        />
      )}
    </>
  )
}
