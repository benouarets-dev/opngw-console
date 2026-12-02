import { BookOpenIcon } from "lucide-react"

/**
 * Header of a page like the Cloudflare dashboard's: title (with an optional docs pill) and
 * description on the left, actions on the right. One primary action at most; the others are
 * outline buttons.
 */
export function PageHeader({
  title,
  description,
  docs,
  badge,
  children,
}: {
  title: string
  description?: React.ReactNode
  /** Guide for this page, shown as a small pill next to the title. */
  docs?: string
  /** Status or kind next to the title. */
  badge?: React.ReactNode
  /** Actions (buttons, dialogs) on the right. */
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
          {badge}
          {docs && (
            <a
              href={docs}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <BookOpenIcon className="size-3" aria-hidden />
              Docs
            </a>
          )}
        </div>
        {description && (
          <p className="max-w-3xl text-sm text-pretty text-muted-foreground">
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
