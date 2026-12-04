import type * as React from "react"

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"

/**
 * "1–25 of 80" with previous/next links that keep the other query parameters, so paging lives in
 * the URL (`?page=`). Renders nothing when everything fits on one page.
 */
export function Pager({
  page,
  total,
  params = {},
  name = "page",
  size = 25,
  range = (from, to, total) => `${from}–${to} of ${total}`,
  label = "Pages",
  previousLabel = "Previous page",
  nextLabel = "Next page",
}: {
  /** The current page, starting at 1. */
  page: number
  total: number
  /** Query parameters to keep (search, tab, filters). */
  params?: Record<string, string | undefined>
  /** The page parameter (pages with two lists use different names). */
  name?: string
  size?: number
  /** The range text, e.g. "1–25 of 80". */
  range?: (from: number, to: number, total: number) => string
  label?: string
  previousLabel?: string
  nextLabel?: string
}) {
  if (total <= size) return null
  const pages = Math.ceil(total / size)
  const href = (n: number) => {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) query.set(k, v)
    if (n > 1) query.set(name, String(n))
    const s = query.toString()
    return s ? `?${s}` : "?"
  }
  return (
    <div
      data-slot="pager"
      className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      <span className="tabular-nums">
        {range((page - 1) * size + 1, Math.min(page * size, total), total)}
      </span>
      <Pagination className="mx-0 w-auto" aria-label={label}>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={href(page - 1)}
              aria-disabled={page <= 1}
              className={
                page <= 1 ? "pointer-events-none opacity-50" : undefined
              }
              text={previousLabel}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href={href(page + 1)}
              aria-disabled={page >= pages}
              className={
                page >= pages ? "pointer-events-none opacity-50" : undefined
              }
              text={nextLabel}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}

/**
 * Previous/next links of a list paged by an opaque cursor, where the API only returns the next
 * cursor and no total: the cursors of earlier pages travel in the URL as a trail, so "Previous"
 * pops the last one. Renders nothing on a single page.
 */
export function CursorPager({
  href,
  cursor,
  trail = [],
  next,
  range,
  label = "Pages",
  previousLabel = "Previous page",
  nextLabel = "Next page",
}: {
  /** The list's URL for a cursor (undefined = first page) and the trail that leads to it. */
  href: (cursor: string | undefined, trail: string[]) => string
  /** The current page's cursor; undefined on the first page. */
  cursor?: string
  /** The cursors of the pages before the current one, oldest first. */
  trail?: string[]
  /** The next page's cursor; null on the last page. */
  next: string | null
  /** Text on the left, e.g. "Page 2 · 26–50". */
  range?: React.ReactNode
  label?: string
  previousLabel?: string
  nextLabel?: string
}) {
  if (!cursor && !next) return null
  const previous = cursor
    ? href(trail.at(-1) || undefined, trail.slice(0, -1))
    : "?"
  const following = next ? href(next, cursor ? [...trail, cursor] : trail) : "?"
  return (
    <div
      data-slot="pager"
      className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      <span className="tabular-nums">{range}</span>
      <Pagination className="mx-0 w-auto" aria-label={label}>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={previous}
              aria-disabled={!cursor}
              className={!cursor ? "pointer-events-none opacity-50" : undefined}
              text={previousLabel}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href={following}
              aria-disabled={!next}
              className={!next ? "pointer-events-none opacity-50" : undefined}
              text={nextLabel}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
