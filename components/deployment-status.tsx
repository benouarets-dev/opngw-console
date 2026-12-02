import { cn } from "@/lib/utils"
import type { DeploymentStatus } from "@/lib/types"

/** Colour of a deployment status: live, failed, in progress or replaced. */
const TONE: Record<DeploymentStatus, string> = {
  building: "bg-kumo-warning",
  pending: "bg-kumo-warning",
  releasing: "bg-kumo-warning",
  rolling_out: "bg-kumo-warning",
  succeeded: "bg-kumo-success",
  failed: "bg-kumo-danger",
  superseded: "bg-kumo-fill",
}

/** A dot and the status label, like the status line of a hosting dashboard. */
export function DeploymentStatusDot({
  status,
  label,
  className,
}: {
  status: DeploymentStatus | null
  label: string
  className?: string
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm", className)}>
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          status ? TONE[status] : "bg-kumo-line",
          status && TONE[status] === "bg-kumo-warning" && "animate-pulse"
        )}
      />
      {label}
    </span>
  )
}
