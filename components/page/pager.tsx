import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { getT } from "@/lib/i18n/server"
import { PAGE_SIZE } from "@/lib/paging"

/** "1–25 of 80" with previous/next links that keep the other query parameters. */
export async function Pager({
  page,
  total,
  params = {},
  name = "page",
  size = PAGE_SIZE,
}: {
  page: number
  total: number
  /** Query parameters to keep (search, tab, filters). */
  params?: Record<string, string | undefined>
  /** The page parameter (pages with two lists use different names). */
  name?: string
  size?: number
}) {
  if (total <= size) return null
  const t = await getT()
  const pages = Math.ceil(total / size)
  const href = (n: number) => {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) query.set(k, v)
    if (n > 1) query.set(name, String(n))
    const s = query.toString()
    return s ? `?${s}` : "?"
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span className="tabular-nums">
        {t("pager.range", {
          from: String((page - 1) * size + 1),
          to: String(Math.min(page * size, total)),
          total: String(total),
        })}
      </span>
      <Pagination className="mx-0 w-auto" aria-label={t("pager.label")}>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={href(page - 1)}
              aria-disabled={page <= 1}
              className={
                page <= 1 ? "pointer-events-none opacity-50" : undefined
              }
              text={t("pager.previous")}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href={href(page + 1)}
              aria-disabled={page >= pages}
              className={
                page >= pages ? "pointer-events-none opacity-50" : undefined
              }
              text={t("pager.next")}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
