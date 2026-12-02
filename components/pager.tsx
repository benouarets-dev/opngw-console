import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { getT } from "@/lib/i18n/server"
import { PAGE_SIZE } from "@/lib/paging"

/** Numbers to show: first, last and the neighbors of the current page; `null` is a gap. */
function numbers(page: number, pages: number): (number | null)[] {
  const shown = new Set([1, pages, page - 1, page, page + 1])
  const list = [...shown]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b)
  return list.flatMap((n, i) =>
    i > 0 && n - list[i - 1] > 1 ? [null, n] : [n]
  )
}

/** Pages of a table (`?page=`, other parameters stay); nothing if everything fits on one page. */
export async function Pager({
  page,
  total,
  size = PAGE_SIZE,
  params = {},
  name = "page",
}: {
  page: number
  total: number
  size?: number
  /** Other parameters of the address. */
  params?: Record<string, string | undefined>
  /** Name of the parameter (several tables on one page). */
  name?: string
}) {
  const pages = Math.ceil(total / size)
  if (pages <= 1) return null
  const t = await getT()
  const href = (n: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params))
      if (value) query.set(key, value)
    if (n > 1) query.set(name, String(n))
    const text = query.toString()
    return text ? `?${text}` : "?"
  }
  const step = (n: number, label: string, icon: React.ReactNode) =>
    n < 1 || n > pages ? (
      <Button variant="ghost" size="icon-sm" disabled aria-label={label}>
        {icon}
      </Button>
    ) : (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        nativeButton={false}
        render={<Link href={href(n)} scroll={false} />}
      >
        {icon}
      </Button>
    )
  return (
    <nav
      aria-label={t("pager.label")}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <p className="text-sm text-muted-foreground">
        {t("pager.range", {
          from: (page - 1) * size + 1,
          to: Math.min(page * size, total),
          total,
        })}
      </p>
      <div className="flex items-center gap-0.5">
        {step(page - 1, t("pager.previous"), <ChevronLeftIcon />)}
        {numbers(page, pages).map((n, i) =>
          n === null ? (
            <span key={`gap-${i}`} className="px-1 text-muted-foreground">
              …
            </span>
          ) : (
            <Button
              key={n}
              variant={n === page ? "outline" : "ghost"}
              size="sm"
              nativeButton={false}
              aria-current={n === page ? "page" : undefined}
              render={<Link href={href(n)} scroll={false} />}
            >
              {n}
            </Button>
          )
        )}
        {step(page + 1, t("pager.next"), <ChevronRightIcon />)}
      </div>
    </nav>
  )
}
