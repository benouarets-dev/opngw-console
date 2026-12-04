import { BookOpenIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * The head of every page: title with an optional status badge and docs link, the description
 * below, a line of facts, and actions on the right (one primary button at most, the others outline).
 */
export function PageHeader({
  title,
  description,
  badge,
  docs,
  docsLabel = "Docs",
  meta,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** E.g. a StatusBadge next to the title. */
  badge?: React.ReactNode
  /** URL of the guide for this page; opens in a new tab. */
  docs?: string
  docsLabel?: string
  /** A line of facts under the description (environment, created, id). */
  meta?: React.ReactNode
  /** Actions on the right. */
  children?: React.ReactNode
}) {
  return (
    <div
      data-slot="page-header"
      className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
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
              {docsLabel}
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
      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  )
}
