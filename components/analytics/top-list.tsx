import Link from "next/link"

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
  href?: string
  tone?: "default" | "warning" | "danger"
}

const BAR = {
  default: "bg-[color:var(--chart-1)]/15",
  warning: "bg-[color:var(--chart-3)]/20",
  danger: "bg-[color:var(--chart-5)]/20",
} as const

/**
 * The top entries of one dimension with an inline bar behind each row (like Cloudflare Web
 * Analytics' "Paths", "Hosts" or "Countries").
 */
export function TopList({
  title,
  rows,
  empty,
  footer,
}: {
  title: string
  rows: TopRow[]
  empty: string
  footer?: React.ReactNode
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border bg-card">
      <h3 className="border-b px-4 py-2.5 text-sm font-medium text-muted-foreground">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>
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
                <span className="relative w-16 text-right text-sm tabular-nums">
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
    </section>
  )
}
