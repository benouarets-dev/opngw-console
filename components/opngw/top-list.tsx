import { CircleAlertIcon, TriangleAlertIcon } from "lucide-react"

import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export interface TopRow {
  key: string
  label: React.ReactNode
  /** Size of the bar, relative to the largest row. */
  value: number
  /** Shown on the right, e.g. "1.2k" or "12 %". */
  display: React.ReactNode
  /** Second figure on the right, e.g. an error rate. */
  aside?: React.ReactNode
  /** Link to the filtered view. */
  href?: string
  /** A state of the row: tints its bar and adds a state icon (named by `toneLabel`). */
  tone?: "default" | "warning" | "danger"
  /** Spoken name of the row's `tone`, e.g. "High error rate". */
  toneLabel?: string
}

const BAR = {
  default: "bg-primary/8",
  warning: "bg-warning/15",
  danger: "bg-destructive/15",
} as const

const TONE_ICON = {
  warning: { icon: TriangleAlertIcon, className: "text-warning" },
  danger: { icon: CircleAlertIcon, className: "text-destructive" },
} as const

/**
 * The top entries of one dimension with an inline bar behind each row (paths, countries, routes);
 * rows with an `href` link to the filtered view. `linkAs` lets a framework pass its own link
 * component (e.g. Next.js `Link`); it defaults to `<a>`. `loading` shows skeleton rows.
 */
export function TopListCard({
  title,
  rows,
  empty = "No data",
  footer,
  loading = false,
  loadingRows = 5,
  linkAs: LinkAs = "a",
  className,
}: {
  title: React.ReactNode
  rows: TopRow[]
  empty?: React.ReactNode
  footer?: React.ReactNode
  /** Show skeleton rows while the entries load. */
  loading?: boolean
  /** How many skeleton rows `loading` shows. */
  loadingRows?: number
  linkAs?: React.ElementType<{
    href: string
    className?: string
    children?: React.ReactNode
  }>
  className?: string
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <Card data-slot="top-list" className={cn("gap-0 py-0", className)}>
      <CardHeader className="border-b py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      {loading ? (
        <div aria-busy className="flex flex-col gap-2 p-3">
          {Array.from({ length: loadingRows }, (_, i) => (
            <Skeleton
              key={i}
              className="h-6"
              style={{ width: `${100 - i * (60 / loadingRows)}%` }}
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-0.5 p-2">
          {rows.map((row) => {
            const state =
              row.tone && row.tone !== "default" ? TONE_ICON[row.tone] : null
            const body = (
              <>
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-md",
                    BAR[row.tone ?? "default"]
                  )}
                  style={{ width: `${(row.value / max) * 100}%` }}
                />
                {state && (
                  <state.icon
                    role={row.toneLabel ? "img" : undefined}
                    aria-label={row.toneLabel}
                    aria-hidden={row.toneLabel ? undefined : true}
                    className={cn(
                      "relative size-3.5 shrink-0",
                      state.className
                    )}
                  />
                )}
                <span className="relative min-w-0 flex-1 truncate font-mono text-xs">
                  {row.label}
                </span>
                {row.aside && (
                  <span className="relative text-xs text-muted-foreground tabular-nums">
                    {row.aside}
                  </span>
                )}
                <span className="relative w-16 text-right tabular-nums">
                  {row.display}
                </span>
              </>
            )
            const className =
              "relative flex items-center gap-3 rounded-md px-2 py-1.5"
            return (
              <li key={row.key}>
                {row.href ? (
                  <LinkAs
                    href={row.href}
                    className={cn(
                      className,
                      "outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    )}
                  >
                    {body}
                  </LinkAs>
                ) : (
                  <div className={className}>{body}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {footer && (
        <p className="mt-auto border-t px-4 py-2 text-xs text-muted-foreground">
          {footer}
        </p>
      )}
    </Card>
  )
}
