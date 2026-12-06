import {
  CircleAlertIcon,
  InboxIcon,
  LockIcon,
  type LucideIcon,
  SearchXIcon,
  SparklesIcon,
  WifiOffIcon,
} from "lucide-react"

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { cn } from "@/lib/utils"

/** The kind of empty state; picks the default icon and accent. */
export type EmptyStateVariant =
  "default" | "first-use" | "no-results" | "error" | "permission" | "offline"

const ICONS: Record<EmptyStateVariant, LucideIcon> = {
  default: InboxIcon,
  "first-use": SparklesIcon,
  "no-results": SearchXIcon,
  error: CircleAlertIcon,
  permission: LockIcon,
  offline: WifiOffIcon,
}

const ACCENT: Partial<Record<EmptyStateVariant, string>> = {
  "first-use": "bg-primary/10 text-primary",
  error: "bg-destructive/10 text-destructive",
  permission: "bg-warning/15 text-warning",
}

/**
 * Nothing here yet or no results: icon, title, hint and the action that changes it, in a dashed
 * frame. `variant` picks a fitting icon and accent (first use, no results, error, permission
 * denied, offline); `illustration` replaces the icon with any picture (an SVG, an image);
 * `size="sm"` is a dense version for panels and table bodies; `bordered={false}` drops the frame.
 */
export function EmptyState({
  title,
  description,
  icon,
  variant = "default",
  illustration,
  size = "default",
  bordered = true,
  actions,
  className,
  children,
}: {
  /** What is missing, e.g. "No domains yet". */
  title: React.ReactNode
  /** What to do about it, one or two sentences. */
  description?: React.ReactNode
  /** Replaces the variant's icon. */
  icon?: LucideIcon
  /** Picks the default icon and accent; `error` is announced as an alert. */
  variant?: EmptyStateVariant
  /** Shown instead of the icon (an SVG, an image); hidden from screen readers. */
  illustration?: React.ReactNode
  /** `sm` for panels and table bodies, `lg` for whole pages. */
  size?: "sm" | "default" | "lg"
  /** Dashed frame around the state. */
  bordered?: boolean
  /** The buttons that change the state; same as `children`. */
  actions?: React.ReactNode
  className?: string
  /** The buttons that change the state. */
  children?: React.ReactNode
}) {
  const Icon = icon ?? ICONS[variant]
  const content = actions ?? children
  return (
    <Empty
      data-slot="empty-state"
      data-variant={variant}
      role={variant === "error" ? "alert" : undefined}
      className={cn(
        bordered && "border border-dashed",
        size === "sm" && "gap-3 p-4 md:p-6",
        size === "lg" && "min-h-96",
        className
      )}
    >
      <EmptyHeader>
        {illustration ? (
          <div aria-hidden className="mb-2 flex justify-center">
            {illustration}
          </div>
        ) : (
          <EmptyMedia variant="icon" className={ACCENT[variant]}>
            <Icon />
          </EmptyMedia>
        )}
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {content && <EmptyContent>{content}</EmptyContent>}
    </Empty>
  )
}
