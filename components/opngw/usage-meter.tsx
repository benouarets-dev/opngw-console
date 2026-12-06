import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** One metered resource; values come formatted next to the raw numbers. */
export interface UsageItem {
  id: string
  /** "Requests", "Storage". */
  label: string
  /** The raw amount used, in the unit of `limit`. */
  used: number
  /** The quota; without it the row shows usage only. */
  limit?: number
  /** "12.4 GB of 50 GB". */
  display: string
  /** "Resets Jan 1", "€0.02 per GB above". */
  note?: string
}

function tone(share: number, warn: number) {
  if (share >= 1) return "bg-destructive"
  if (share >= warn) return "bg-warning"
  return "bg-primary"
}

/**
 * Usage against plan quotas: one bar per resource (requests, storage, build minutes), amber
 * from `warnAt` (default 80 %) and red at or above the limit, with the formatted amount and a
 * note. `action` takes an "Upgrade" button; `period` names the billing period.
 */
export function UsageMeter({
  items,
  title = "Usage",
  period,
  action,
  warnAt = 0.8,
  loading = false,
  empty = "No metered resources.",
  className,
}: {
  /** The metered resources, in order. */
  items: UsageItem[]
  /** The heading. */
  title?: React.ReactNode
  /** The billing period under the heading, e.g. "Dec 1 – Dec 31". */
  period?: React.ReactNode
  /** On the right of the heading, e.g. an "Upgrade" button. */
  action?: React.ReactNode
  /** The share of the limit from which a bar turns amber (0–1). */
  warnAt?: number
  /** Skeleton rows while the usage loads. */
  loading?: boolean
  /** Shown when there are no items. */
  empty?: React.ReactNode
  className?: string
}) {
  return (
    <section
      data-slot="usage-meter"
      className={cn(
        "flex flex-col gap-4 rounded-xl border bg-card p-4",
        className
      )}
    >
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {period && <p className="text-xs text-muted-foreground">{period}</p>}
        </div>
        {action}
      </header>
      {loading ? (
        <ul aria-busy className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex flex-col gap-2">
              <div className="flex justify-between gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((item) => {
            const share = item.limit ? item.used / item.limit : 0
            return (
              <li key={item.id} className="flex flex-col gap-1.5">
                <div className="flex items-baseline gap-2 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {item.label}
                  </span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                    {item.display}
                  </span>
                </div>
                {item.limit !== undefined && (
                  <div
                    role="meter"
                    aria-label={item.label}
                    aria-valuemin={0}
                    aria-valuemax={item.limit}
                    aria-valuenow={Math.min(item.used, item.limit)}
                    aria-valuetext={item.display}
                    className="h-2 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={cn("h-full rounded-full", tone(share, warnAt))}
                      style={{ width: `${Math.min(share, 1) * 100}%` }}
                    />
                  </div>
                )}
                {item.note && (
                  <p
                    className={cn(
                      "text-xs text-muted-foreground",
                      share >= 1 && "text-destructive"
                    )}
                  >
                    {item.note}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
