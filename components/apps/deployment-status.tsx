import {
  StatusBadge,
  StatusDot,
  type Tone,
} from "@/components/page/status-badge"
import type { DeploymentStatus } from "@/lib/types"

const TONE: Record<DeploymentStatus, Tone> = {
  building: "warning",
  pending: "warning",
  releasing: "warning",
  rolling_out: "warning",
  succeeded: "success",
  failed: "danger",
  superseded: "neutral",
}

/** In progress: the dot pulses. */
const busy = (status: DeploymentStatus | null) =>
  status !== null && TONE[status] === "warning"

/** The status of a deployment as a badge (null = not deployed). */
export function DeploymentBadge({
  status,
  label,
}: {
  status: DeploymentStatus | null
  label: string
}) {
  return (
    <StatusBadge tone={status ? TONE[status] : "neutral"} pulse={busy(status)}>
      {label}
    </StatusBadge>
  )
}

/** Only the dot, with the label for screen readers (dense lists). */
export function DeploymentDot({
  status,
  label,
}: {
  status: DeploymentStatus | null
  label: string
}) {
  return (
    <span title={label} className="inline-flex items-center">
      <StatusDot
        tone={status ? TONE[status] : "neutral"}
        pulse={busy(status)}
      />
      <span className="sr-only">{label}</span>
    </span>
  )
}
