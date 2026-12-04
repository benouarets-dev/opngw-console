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
