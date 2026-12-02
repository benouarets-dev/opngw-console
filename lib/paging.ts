/** Rows per page of console tables. */
export const PAGE_SIZE = 25

/** The page of `?page=` (1-based). */
export function pageOf(value: string | string[] | undefined): number {
  const page = Number(Array.isArray(value) ? value[0] : value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

/** One page of a list that is loaded completely; a page beyond the end is the last one. */
export function paginate<T>(
  rows: T[],
  value: string | string[] | undefined,
  size = PAGE_SIZE
) {
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const page = Math.min(pageOf(value), pages)
  return {
    rows: rows.slice((page - 1) * size, page * size),
    page,
    total: rows.length,
  }
}
