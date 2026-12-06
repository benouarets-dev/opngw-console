import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  InfoIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/** The status tones shared by every opngw component. */
export type Tone = "success" | "warning" | "danger" | "neutral" | "info"

const DOT: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  neutral: "bg-muted-foreground/60",
  info: "bg-info",
}

/** The text colour of each tone, for icons and labels. */
export const TONE_TEXT: Record<Tone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  neutral: "text-muted-foreground",
  info: "text-info",
}

/** The default icon of each tone. */
export const TONE_ICONS: Record<Tone, LucideIcon> = {
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  danger: CircleAlertIcon,
  neutral: CircleDashedIcon,
  info: InfoIcon,
}

/**
 * A status as an outline badge: a coloured dot (or, with `icon`, the tone's icon) plus the label,
 * so the state never rests on colour alone. `pulse` marks states in progress (building, rolling
 * out) and stops under `prefers-reduced-motion`.
 */
export function StatusBadge({
  tone,
  pulse,
  icon,
  children,
  className,
}: {
  /** Green good, amber waiting, red failed, blue informational, grey off. */
  tone: Tone
  /** For states in progress (building, rolling out). */
  pulse?: boolean
  /** `true` for the tone's icon instead of the dot, or any Lucide icon. */
  icon?: boolean | LucideIcon
  /** The label, e.g. "Running". */
  children: React.ReactNode
  className?: string
}) {
  const Icon = icon === true ? TONE_ICONS[tone] : icon || undefined
  return (
    <Badge
      variant="outline"
      data-slot="status-badge"
      data-tone={tone}
      className={cn("gap-1.5 font-normal", className)}
    >
      {Icon ? (
        <Icon
          aria-hidden
          className={cn(
            TONE_TEXT[tone],
            pulse && "animate-pulse motion-reduce:animate-none"
          )}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            DOT[tone],
            pulse && "animate-pulse motion-reduce:animate-none"
          )}
        />
      )}
      {children}
    </Badge>
  )
}

/**
 * Only the dot, for dense lists and cards. Pass `label` whenever no visible text next to it
 * names the state: it becomes the dot's accessible name and tooltip.
 */
export function StatusDot({
  tone,
  pulse,
  label,
  className,
}: {
  tone: Tone
  /** For states in progress. */
  pulse?: boolean
  /** The state in words, for screen readers and as a tooltip. */
  label?: string
  className?: string
}) {
  return (
    <span
      data-slot="status-dot"
      data-tone={tone}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        DOT[tone],
        pulse && "animate-pulse motion-reduce:animate-none",
        className
      )}
    />
  )
}
