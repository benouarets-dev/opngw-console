import type * as React from "react"

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"

export interface PagerLabels {
  /** The accessible name of the navigation. */
  pages: string
  previous: string
  next: string
}

export const PAGER_LABELS: PagerLabels = {
  pages: "Pages",
  previous: "Previous page",
  next: "Next page",
}

/** Merges `labels` with the older single-text props (which win where both are given). */
function pagerLabels(
  custom: Partial<PagerLabels> | undefined,
  label?: string,
  previousLabel?: string,
  nextLabel?: string
): PagerLabels {
  return {
    ...PAGER_LABELS,
    ...custom,
    ...(label !== undefined && { pages: label }),
    ...(previousLabel !== undefined && { previous: previousLabel }),
    ...(nextLabel !== undefined && { next: nextLabel }),
  }
}

/**
 * "1–25 of 80" with previous/next links that keep the other query parameters, so paging lives in
 * the URL (`?page=`). Renders nothing when everything fits on one page.
 */
export function Pager({
  page: requested,
  total,
  params = {},
  name = "page",
  size = 25,
  range = (from, to, total) => `${from}–${to} of ${total}`,
  label,
  previousLabel,
  nextLabel,
  labels: custom,
  href: hrefProp,
}: {
  /** The current page, starting at 1; clamped to the existing pages. */
  page: number
  /** The number of items over all pages. */
  total: number
  /** Query parameters to keep (search, tab, filters). */
  params?: Record<string, string | undefined>
  /** The page parameter (pages with two lists use different names). */
  name?: string
  /** Items per page. */
  size?: number
  /** The range text, e.g. "1–25 of 80". */
  range?: (from: number, to: number, total: number) => string
  /** @deprecated Use `labels.pages`. */
  label?: string
  /** @deprecated Use `labels.previous`. */
  previousLabel?: string
  /** @deprecated Use `labels.next`. */
  nextLabel?: string
  /** Texts; see `PAGER_LABELS`. */
  labels?: Partial<PagerLabels>
  /** Builds a page's URL yourself (instead of `params` and `name`), e.g. a typed route. */
  href?: (page: number) => string
}) {
  const labels = pagerLabels(custom, label, previousLabel, nextLabel)
  if (total <= size) return null
  const pages = Math.ceil(total / size)
  const page = Math.min(Math.max(1, Math.floor(requested) || 1), pages)
  const href = (n: number) => {
    if (hrefProp) return hrefProp(n)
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
      <Pagination className="mx-0 w-auto" aria-label={labels.pages}>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={page > 1 ? href(page - 1) : undefined}
              aria-disabled={page <= 1}
              className={
                page <= 1 ? "pointer-events-none opacity-50" : undefined
              }
              text={labels.previous}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href={page < pages ? href(page + 1) : undefined}
              aria-disabled={page >= pages}
              className={
                page >= pages ? "pointer-events-none opacity-50" : undefined
              }
              text={labels.next}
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
  label,
  previousLabel,
  nextLabel,
  labels: custom,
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
  /** @deprecated Use `labels.pages`. */
  label?: string
  /** @deprecated Use `labels.previous`. */
  previousLabel?: string
  /** @deprecated Use `labels.next`. */
  nextLabel?: string
  /** Texts; see `PAGER_LABELS`. */
  labels?: Partial<PagerLabels>
}) {
  const labels = pagerLabels(custom, label, previousLabel, nextLabel)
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
      <Pagination className="mx-0 w-auto" aria-label={labels.pages}>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={cursor ? previous : undefined}
              aria-disabled={!cursor}
              className={!cursor ? "pointer-events-none opacity-50" : undefined}
              text={labels.previous}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href={next ? following : undefined}
              aria-disabled={!next}
              className={!next ? "pointer-events-none opacity-50" : undefined}
              text={labels.next}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
