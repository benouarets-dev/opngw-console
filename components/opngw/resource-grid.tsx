import type { LucideIcon } from "lucide-react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** A responsive grid of resource cards (applications, buckets). */
export function ResourceGrid({
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"ul">, "children"> & {
  /** The `ResourceCard`s. */
  children: React.ReactNode
  /** Classes of the list, e.g. other columns. */
  className?: string
}) {
  return (
    <ul
      data-slot="resource-grid"
      className={cn(
        "grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
        className
      )}
      {...props}
    >
      {children}
    </ul>
  )
}

/**
 * One resource of a ResourceGrid; with `href` the whole card is a link: icon tile, name and
 * status, a meta line, optional extras (badges) and a muted footer. `linkAs` takes a framework
 * link (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function ResourceCard({
  href,
  icon: Icon,
  title,
  status,
  meta,
  footer,
  linkAs: LinkAs = "a",
  children,
}: {
  /** The detail page; a resource without one is a plain card. */
  href?: string
  /** The icon in the tile. */
  icon: LucideIcon
  /** The resource's name; truncated. */
  title: string
  /** Next to the title, e.g. a StatusDot. */
  status?: React.ReactNode
  /** A muted line under the title (domain, size); truncated. */
  meta?: React.ReactNode
  /** A muted footer under a divider. */
  footer?: React.ReactNode
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Extras between the header and the footer, e.g. badges. */
  children?: React.ReactNode
}) {
  const card = (
    <Card className="h-full gap-3 px-4 transition-shadow group-hover/resource:shadow-sm group-hover/resource:ring-foreground/25">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/50">
          <Icon aria-hidden className="size-4 text-muted-foreground" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium" title={title}>
              {title}
            </span>
            {status}
          </div>
          {meta && (
            <span className="truncate text-muted-foreground">{meta}</span>
          )}
        </div>
      </div>
      {children}
      {footer && (
        <div className="mt-auto border-t pt-3 text-xs text-muted-foreground">
          {footer}
        </div>
      )}
    </Card>
  )
  return (
    <li className="min-w-0">
      {href ? (
        <LinkAs
          href={href}
          className="group/resource block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {card}
        </LinkAs>
      ) : (
        card
      )}
    </li>
  )
}
