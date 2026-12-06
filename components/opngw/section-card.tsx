import { ArrowRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export interface SectionCardLabels {
  /** Accessible name of the arrow link to the full view. */
  viewAll: string
  /** Announced while `loading`. */
  loading: string
}

export const SECTION_CARD_LABELS: SectionCardLabels = {
  viewAll: "View all",
  loading: "Loading…",
}

/**
 * A titled card for one part of a page (components, domains, logs): header with description and
 * actions or a "view all" arrow link, then the content. `flush` drops the content padding for
 * tables and lists that run to the card's edges; `loading` shows skeleton lines instead of the
 * content. `linkAs` lets a framework pass its link component (e.g. Next.js `Link`).
 */
export function SectionCard({
  id,
  title,
  description,
  icon,
  action,
  actions,
  href,
  hrefLabel,
  linkAs: LinkAs = "a",
  flush,
  loading = false,
  footer,
  labels: custom,
  className,
  children,
}: {
  /** Anchor for a table of contents. */
  id?: string
  title: React.ReactNode
  description?: React.ReactNode
  /** A small icon left of the title. */
  icon?: React.ReactNode
  /** @deprecated Use `actions`. */
  action?: React.ReactNode
  /** Buttons or menus on the right of the header. */
  actions?: React.ReactNode
  /** Link to the full view, shown as an arrow button in the header. */
  href?: string
  /** @deprecated Use `labels.viewAll`. */
  hrefLabel?: string
  /** The link component for `href`, e.g. Next.js `Link`. */
  linkAs?: React.ElementType
  /** Content runs to the card's edges (tables, lists). */
  flush?: boolean
  /** Skeleton lines instead of the content while data loads. */
  loading?: boolean
  /** Under the content, e.g. a pagination or a hint. */
  footer?: React.ReactNode
  /** Texts; see `SECTION_CARD_LABELS`. */
  labels?: Partial<SectionCardLabels>
  className?: string
  children?: React.ReactNode
}) {
  const labels = {
    ...SECTION_CARD_LABELS,
    ...(hrefLabel ? { viewAll: hrefLabel } : null),
    ...custom,
  }
  const headerActions = actions ?? action
  return (
    <Card
      id={id}
      data-slot="section-card"
      aria-busy={loading || undefined}
      className={cn("scroll-mt-20", flush && !footer && "pb-0", className)}
    >
      <CardHeader className={cn(flush && (children || loading) && "border-b")}>
        <CardTitle className={cn(icon && "flex items-center gap-2")}>
          {icon && (
            <span
              aria-hidden
              className="text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0"
            >
              {icon}
            </span>
          )}
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {(headerActions || href) && (
          <CardAction className="flex items-center gap-2">
            {headerActions}
            {href && (
              <Button
                variant="ghost"
                size="icon-sm"
                nativeButton={false}
                aria-label={labels.viewAll}
                title={labels.viewAll}
                render={<LinkAs href={href} />}
              >
                <ArrowRightIcon />
              </Button>
            )}
          </CardAction>
        )}
      </CardHeader>
      {loading ? (
        <CardContent className={cn("flex flex-col gap-3", flush && "pb-6")}>
          <span className="sr-only">{labels.loading}</span>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </CardContent>
      ) : (
        children && (
          <CardContent className={cn(flush && "px-0")}>{children}</CardContent>
        )
      )}
      {footer && <CardFooter>{footer}</CardFooter>}
    </Card>
  )
}
