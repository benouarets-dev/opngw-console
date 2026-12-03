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

/** Nothing here yet or no results: icon, title, hint and the action that changes it. */
export function EmptyState({
  title,
  description,
  icon: Icon = InboxIcon,
  className,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: LucideIcon
  className?: string
  children?: React.ReactNode
}) {
  return (
    <Empty className={cn("border border-dashed", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  )
}
