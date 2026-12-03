import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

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
 * an action or a "view all" link, then the content. `flush` drops the content padding for tables
 * and lists that run to the card's edges.
 */
export function SectionCard({
  id,
  title,
  description,
  action,
  href,
  hrefLabel,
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
  flush?: boolean
  className?: string
  children?: React.ReactNode
}) {
  return (
    <Card id={id} className={cn("scroll-mt-20", flush && "pb-0", className)}>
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
                render={<Link href={href} />}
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
