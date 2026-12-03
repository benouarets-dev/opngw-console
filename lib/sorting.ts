/** Sorting of tables: the `?sort=` value (`name`, `-name` descending) and the comparison. */

export interface Sort {
  /** The column id. */
  id: string
  desc: boolean
}

export type SortValue = string | number | null | undefined

/** The sort of a `?sort=` value, or null. */
export function parseSort(value: string | string[] | undefined): Sort | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) return null
  return raw.startsWith("-")
    ? { id: raw.slice(1), desc: true }
    : { id: raw, desc: false }
}

/** The `?sort=` value of a sort. */
export function formatSort(sort: Sort | null): string | undefined {
  return sort ? `${sort.desc ? "-" : ""}${sort.id}` : undefined
}

/** A click on a column header: ascending, then descending, then the default order again. */
export function nextSort(current: Sort | null, id: string): Sort | null {
  if (current?.id !== id) return { id, desc: false }
  return current.desc ? null : { id, desc: true }
}

/** Ascending order of two sort values: numbers by value, text naturally; empty values last. */
export function compareSortValues(a: SortValue, b: SortValue): number {
  const emptyA = a === null || a === undefined || a === ""
  const emptyB = b === null || b === undefined || b === ""
  if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  })
}

/** Rows sorted by their `sortValues` of a column (stable; empty values stay last). */
export function sortRows<T extends { sortValues?: Record<string, SortValue> }>(
  rows: T[],
  sort: Sort | null
): T[] {
  if (!sort) return rows
  const value = (row: T) => row.sortValues?.[sort.id]
  return [...rows].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    const empty = (v: SortValue) => v === null || v === undefined || v === ""
    // Empty values stay last in both directions.
    if (empty(va) || empty(vb)) return compareSortValues(va, vb)
    const order = compareSortValues(va, vb)
    return sort.desc ? -order : order
  })
}
