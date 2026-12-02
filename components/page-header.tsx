import type { LucideIcon } from "lucide-react"

/**
 * Header of a page in the style of Kumo's page header block: icon, title and description on the
 * left, actions on the right, a divider below.
 */
export function PageHeader({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string
  description?: string
  icon: LucideIcon
  /** Actions (buttons, dialogs) on the right. */
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Icon className="size-6 shrink-0 text-muted-foreground" aria-hidden />
          {title}
        </h1>
        {description && (
          <p className="text-sm text-pretty text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  )
}
