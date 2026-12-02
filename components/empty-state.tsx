import { InboxIcon, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The one empty state of the console (like the Cloudflare dashboard's "No data available"): a
 * card with an icon, a title, an optional hint and an optional action below.
 */
export function EmptyState({
  title,
  description,
  icon: Icon = InboxIcon,
  className,
  children,
}: {
  title: string
  description?: React.ReactNode
  icon?: LucideIcon
  className?: string
  /** Action, e.g. a link or a create button. */
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1 rounded-lg border bg-card px-6 py-12 text-center",
        className
      )}
    >
      <Icon className="mb-2 size-7 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-balance">{title}</p>
      {description && (
        <p className="max-w-md text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      )}
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}
