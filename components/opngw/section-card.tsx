import { ArrowRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

/**
 * A titled card for one part of a page (components, domains, logs): header with description and
 * an action or a "view all" arrow link, then the content. `flush` drops the content padding for
 * tables and lists that run to the card's edges. `linkAs` lets a framework pass its link
 * component (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function SectionCard({
  id,
  title,
  description,
  action,
  href,
  hrefLabel,
  linkAs: LinkAs = "a",
  flush,
  className,
  children,
}: {
  /** Anchor for a table of contents. */
  id?: string
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  /** Link to the full view, shown as an arrow button in the header. */
  href?: string
  /** Accessible name of the `href` link. */
  hrefLabel?: string
  linkAs?: React.ElementType
  flush?: boolean
  className?: string
  children?: React.ReactNode
}) {
  return (
    <Card
      id={id}
      data-slot="section-card"
      className={cn("scroll-mt-20", flush && "pb-0", className)}
    >
      <CardHeader className={cn(flush && children && "border-b")}>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {(action || href) && (
          <CardAction className="flex items-center gap-2">
            {action}
            {href && (
              <Button
                variant="ghost"
                size="icon-sm"
                nativeButton={false}
                aria-label={hrefLabel}
                render={<LinkAs href={href} />}
              >
                <ArrowRightIcon />
              </Button>
            )}
          </CardAction>
        )}
      </CardHeader>
      {children && (
        <CardContent className={cn(flush && "px-0")}>{children}</CardContent>
      )}
    </Card>
  )
}
