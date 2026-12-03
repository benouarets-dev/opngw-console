import { ArrowRightIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * A bordered card of metric cells: header with title, a period badge and an arrow link to the
 * full view, then the cells side by side (stacked on small screens), and an optional footnote.
 * Prop-driven and free of app code; `link` lets a framework pass its own link element.
 */
export function MetricStrip({
  title = "Metrics",
  period,
  href,
  hrefLabel,
  link,
  footer,
  className,
  children,
}: {
  title?: React.ReactNode
  /** e.g. "Last 24 hours". */
  period?: React.ReactNode
  href?: string
  hrefLabel?: string
  /** Element the arrow button renders as (e.g. a router link); defaults to `<a href>`. */
  link?: React.ReactElement
  footer?: React.ReactNode
  className?: string
  /** `MetricCell`s. */
  children: React.ReactNode
}) {
  return (
    <section
      data-slot="metric-strip"
      className={cn(
        "overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs",
        className
      )}
    >
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <h2 className="font-medium">{title}</h2>
        {period && (
          <Badge variant="outline" className="font-normal">
            {period}
          </Badge>
        )}
        {(href || link) && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto"
            nativeButton={false}
            aria-label={hrefLabel}
            render={link ?? <a href={href} />}
          >
            <ArrowRightIcon />
          </Button>
        )}
      </header>
      <div className="grid divide-y sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0">
        {children}
      </div>
      {footer && (
        <footer className="border-t px-4 py-2.5 text-xs text-muted-foreground">
          {footer}
        </footer>
      )}
    </section>
  )
}
