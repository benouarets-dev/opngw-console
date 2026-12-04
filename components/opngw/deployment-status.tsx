import {
  StatusBadge,
  StatusDot,
  type Tone,
} from "@/components/opngw/status-badge"

/** The states of a deployment. */
export type DeploymentStatus =
  | "building"
  | "pending"
  | "releasing"
  | "rolling_out"
  | "succeeded"
  | "failed"
  | "superseded"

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

/** The status of a deployment as a badge (`null` = not deployed); in progress it pulses. */
export function DeploymentBadge({
  status,
  label,
}: {
  status: DeploymentStatus | null
  /** The status in words, e.g. "Rolling out". */
  label: string
}) {
  return (
    <StatusBadge tone={status ? TONE[status] : "neutral"} pulse={busy(status)}>
      {label}
    </StatusBadge>
  )
}

/** Only the dot, with the label for screen readers and as a tooltip (dense lists). */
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
