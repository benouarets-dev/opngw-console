import type { LucideIcon } from "lucide-react"

import { Card } from "@/components/ui/card"

/** A responsive grid of resource cards (applications, buckets). */
export function ResourceGrid({ children }: { children: React.ReactNode }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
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
  icon: LucideIcon
  title: string
  status?: React.ReactNode
  meta?: React.ReactNode
  footer?: React.ReactNode
  linkAs?: React.ElementType
  children?: React.ReactNode
}) {
  const card = (
    <Card className="h-full gap-3 px-4 transition-shadow group-hover/resource:shadow-sm group-hover/resource:ring-foreground/25">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/50">
          <Icon className="size-4 text-muted-foreground" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium">{title}</span>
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
