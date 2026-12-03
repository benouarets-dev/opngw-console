import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type Tone = "success" | "warning" | "danger" | "neutral" | "info"

const DOT: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  neutral: "bg-muted-foreground/60",
  info: "bg-info",
}

/** A status with a coloured dot: green good, amber waiting, red failed, grey off. */
export function StatusBadge({
  tone,
  pulse,
  children,
  className,
}: {
  tone: Tone
  /** For states in progress (building, rolling out). */
  pulse?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", className)}>
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          DOT[tone],
          pulse && "animate-pulse"
        )}
      />
      {children}
    </Badge>
  )
}

/** Only the dot (in dense lists and cards). */
export function StatusDot({ tone, pulse }: { tone: Tone; pulse?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        DOT[tone],
        pulse && "animate-pulse"
      )}
    />
  )
}
