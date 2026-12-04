import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"

/**
 * Previous/next links of a list paged by cursor (the KV keys): the API only returns the next
 * cursor, so the earlier ones travel in the URL (`trail`, comma separated; cursors are base64url).
 * Renders nothing on a single page.
 */
export function CursorPager({
  href,
  cursor,
  trail,
  next,
  range,
  label,
  previousLabel,
  nextLabel,
}: {
  /** The list's URL with `cursor` and `trail` changed. */
  href: (cursor: string | undefined, trail: string[]) => string
  cursor: string | undefined
  trail: string[]
  /** The next page's cursor; null on the last page. */
  next: string | null
  range: string
  label: string
  previousLabel: string
  nextLabel: string
}) {
  if (!cursor && !next) return null
  const previous = cursor
    ? href(trail.at(-1) || undefined, trail.slice(0, -1))
    : "?"
  const following = next ? href(next, cursor ? [...trail, cursor] : trail) : "?"
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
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
