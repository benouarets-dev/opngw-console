import Link from "next/link"

import { Card, CardHeader, CardTitle } from "@/components/ui/card"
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
  tone?: "default" | "warning" | "danger"
}

const BAR = {
  default: "bg-primary/8",
  warning: "bg-warning/15",
  danger: "bg-destructive/15",
} as const

/**
 * The top entries of one dimension with an inline bar behind each row (Cloudflare Web Analytics'
 * "Paths" or "Countries"); rows link to the filtered view.
 */
export function TopListCard({
  title,
  rows,
  empty,
  footer,
}: {
  title: React.ReactNode
  rows: TopRow[]
  empty: React.ReactNode
  footer?: React.ReactNode
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-0.5 p-2">
          {rows.map((row) => {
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
                  <Link
                    href={row.href}
                    className={cn(className, "hover:bg-muted/60")}
                  >
                    {body}
                  </Link>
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
