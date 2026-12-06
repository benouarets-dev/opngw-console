import { BookOpenIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** A figure in the stats row of a page header. */
export interface PageHeaderStat {
  label: React.ReactNode
  value: React.ReactNode
  /** A line under the value, e.g. a trend or "of 50". */
  hint?: React.ReactNode
}

export interface PageHeaderLabels {
  /** The docs link next to the title. */
  docs: string
  /** Read after the docs link (it opens a new tab). */
  newTab: string
}

export const PAGE_HEADER_LABELS: PageHeaderLabels = {
  docs: "Docs",
  newTab: "(opens in a new tab)",
}

/**
 * The head of every page: title with an optional status badge and docs link, the description
 * below, a line of facts, and actions on the right (one primary button at most, the others outline).
 * Optional slots: `breadcrumbs` above the title (e.g. `Breadcrumbs`), `stats` (a row of figures
 * under the description), `tabs` at the bottom (e.g. `LinkTabs`). `variant="compact"` is a single
 * dense row for sub-pages and panels; `sticky` pins the header to the top of the scroll area with a
 * blurred background and a hairline.
 */
export function PageHeader({
  title,
  description,
  badge,
  docs,
  docsLabel,
  meta,
  breadcrumbs,
  stats,
  tabs,
  icon,
  variant = "default",
  sticky = false,
  titleAs: Title = "h1",
  actions,
  labels: custom,
  className,
  children,
}: {
  /** The page title. */
  title: React.ReactNode
  /** One or two sentences under the title. */
  description?: React.ReactNode
  /** E.g. a StatusBadge next to the title. */
  badge?: React.ReactNode
  /** URL of the guide for this page; opens in a new tab. */
  docs?: string
  /** @deprecated Use `labels.docs`. */
  docsLabel?: string
  /** A line of facts under the description (environment, created, id). */
  meta?: React.ReactNode
  /** Above the title, e.g. a `Breadcrumbs`. */
  breadcrumbs?: React.ReactNode
  /** A row of figures under the description. */
  stats?: PageHeaderStat[]
  /** At the bottom, e.g. `LinkTabs`; spans the full width. */
  tabs?: React.ReactNode
  /** A logo or icon tile left of the title. */
  icon?: React.ReactNode
  /** `compact` is a single dense row for sub-pages and panels. */
  variant?: "default" | "compact"
  /** Stick to the top of the scroll container. */
  sticky?: boolean
  /** The heading element; `h2` when the header sits inside a page that has its own `h1`. */
  titleAs?: "h1" | "h2"
  /** Actions on the right; same as `children`. */
  actions?: React.ReactNode
  /** Texts; see `PAGE_HEADER_LABELS`. */
  labels?: Partial<PageHeaderLabels>
  className?: string
  /** Actions on the right. */
  children?: React.ReactNode
}) {
  const labels = {
    ...PAGE_HEADER_LABELS,
    ...(docsLabel ? { docs: docsLabel } : null),
    ...custom,
  }
  const compact = variant === "compact"
  const right = actions ?? children
  return (
    <div
      data-slot="page-header"
      data-variant={variant}
      className={cn(
        "flex flex-col",
        compact ? "gap-2" : "gap-4",
        sticky &&
          "sticky top-0 z-20 -mx-4 border-b bg-background/85 px-4 pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/70",
        sticky && !tabs && "pb-3",
        className
      )}
    >
      {breadcrumbs}
      <div
        className={cn(
          "flex flex-col gap-4 md:flex-row md:justify-between",
          compact ? "md:items-center" : "md:items-start"
        )}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {icon && <div className="shrink-0">{icon}</div>}
          <div
            className={cn(
              "flex min-w-0 flex-1 flex-col",
              compact ? "gap-0.5" : "gap-1.5"
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Title
                className={cn(
                  "min-w-0 font-semibold tracking-tight text-balance break-words",
                  compact ? "text-xl" : "text-2xl sm:text-3xl"
                )}
              >
                {title}
              </Title>
              {badge}
              {docs && (
                <Button
                  variant="ghost"
                  size="xs"
                  nativeButton={false}
                  render={<a href={docs} target="_blank" rel="noreferrer" />}
                  className="text-muted-foreground"
                >
                  <BookOpenIcon />
                  {labels.docs}
                  <span className="sr-only"> {labels.newTab}</span>
                </Button>
              )}
            </div>
            {description && (
              <p className="max-w-3xl text-sm text-pretty text-muted-foreground">
                {description}
              </p>
            )}
            {meta && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {meta}
              </div>
            )}
          </div>
        </div>
        {right && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 md:max-w-[60%] md:justify-end">
            {right}
          </div>
        )}
      </div>
      {stats && stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
          {stats.map((s, i) => (
            <div key={i} className="flex flex-col gap-0.5 bg-card px-4 py-3">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="text-xl font-semibold tracking-tight tabular-nums">
                {s.value}
              </dd>
              {s.hint && (
                <dd className="text-xs text-muted-foreground">{s.hint}</dd>
              )}
            </div>
          ))}
        </dl>
      )}
      {tabs}
    </div>
  )
}
