import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** One fact of a `DetailList`. */
export interface DetailListItem {
  label: React.ReactNode
  value: React.ReactNode
  /** Stable key; defaults to the index. */
  key?: string
}

export interface DetailListLabels {
  /** Shown when `items` is empty. */
  empty: string
  /** Announced while `loading`. */
  loading: string
}

export const DETAIL_LIST_LABELS: DetailListLabels = {
  empty: "No details yet.",
  loading: "Loading…",
}

const GRID = {
  1: "grid gap-4",
  2: "grid gap-4 @md/details:grid-cols-2",
  3: "grid gap-4 @md/details:grid-cols-2 @2xl/details:grid-cols-3",
} as const

/**
 * Facts of one resource as a card with a label/value list: a grid of 1–3 columns, or `rows`
 * (label left, value right, one fact per line) for narrow places such as a detail page's rail.
 * `loading` shows skeletons in place of the values; an empty list shows `labels.empty`.
 * `bare` drops the card for lists inside another card or a sheet.
 */
export function DetailList({
  id,
  title,
  description,
  action,
  actions,
  items,
  columns = 2,
  rows,
  loading = false,
  bare = false,
  labels: custom,
  className,
}: {
  /** Anchor for a table of contents. */
  id?: string
  title?: React.ReactNode
  description?: React.ReactNode
  /** @deprecated Use `actions`. */
  action?: React.ReactNode
  /** Buttons on the right of the header (needs `title`). */
  actions?: React.ReactNode
  /** The facts, in reading order. */
  items: DetailListItem[]
  /** Columns of the grid when the list is wide enough (its own width, not the screen's); ignored with `rows`. */
  columns?: 1 | 2 | 3
  /** Label left, value right, one fact per line. */
  rows?: boolean
  /** Skeletons instead of the values (keeps the labels if `items` has them). */
  loading?: boolean
  /** Without the card frame. */
  bare?: boolean
  /** Texts; see `DETAIL_LIST_LABELS`. */
  labels?: Partial<DetailListLabels>
  className?: string
}) {
  const labels = { ...DETAIL_LIST_LABELS, ...custom }
  const headerActions = actions ?? action
  const shown: DetailListItem[] =
    loading && items.length === 0
      ? Array.from({ length: columns * 2 }, () => ({ label: "", value: "" }))
      : items
  const label = (item: DetailListItem) =>
    loading && !item.label ? <Skeleton className="h-4 w-20" /> : item.label
  const value = (item: DetailListItem) =>
    loading ? <Skeleton className="h-4 w-32 max-w-full" /> : item.value

  const list =
    shown.length === 0 ? (
      <p className="text-sm text-muted-foreground">{labels.empty}</p>
    ) : rows ? (
      <dl className="flex flex-col divide-y">
        {shown.map((item, i) => (
          <div
            key={item.key ?? i}
            className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"
          >
            <dt className="shrink-0 text-sm text-muted-foreground">
              {label(item)}
            </dt>
            <dd className="flex min-w-0 justify-end truncate text-right text-sm font-medium">
              {value(item)}
            </dd>
          </div>
        ))}
      </dl>
    ) : (
      <dl className={GRID[columns]}>
        {shown.map((item, i) => (
          <div key={item.key ?? i} className="flex min-w-0 flex-col gap-1">
            <dt className="text-sm text-muted-foreground">{label(item)}</dt>
            <dd className="min-w-0 text-sm font-medium break-words">
              {value(item)}
            </dd>
          </div>
        ))}
      </dl>
    )

  const body = (
    <>
      {loading && <span className="sr-only">{labels.loading}</span>}
      {list}
    </>
  )

  if (bare) {
    return (
      <div
        id={id}
        data-slot="detail-list"
        aria-busy={loading || undefined}
        className={cn("@container/details scroll-mt-20", className)}
      >
        {body}
      </div>
    )
  }

  return (
    <Card
      id={id}
      data-slot="detail-list"
      aria-busy={loading || undefined}
      className={cn("@container/details scroll-mt-20", className)}
    >
      {title && (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
          {headerActions && <CardAction>{headerActions}</CardAction>}
        </CardHeader>
      )}
      <CardContent>{body}</CardContent>
    </Card>
  )
}
