import { InboxIcon, type LucideIcon } from "lucide-react"

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { cn } from "@/lib/utils"

/**
 * The one empty state of the console (shadcn/ui Empty): an icon tile, a title, an optional hint
 * and an optional action below, on a dashed card.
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
    <Empty
      className={cn("rounded-xl border border-dashed bg-card/50", className)}
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  )
}
