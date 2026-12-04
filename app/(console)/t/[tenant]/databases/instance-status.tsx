import { StatusBadge } from "@/components/opngw/status-badge"
import type { PostgresInstance } from "@/lib/types"

/** Running, something else or not deployed, from the deployment and the container's state. */
export function InstanceStatus({
  instance,
  labels,
}: {
  instance: Pick<PostgresInstance, "deployed" | "state">
  labels: { notDeployed: string; running: string; unknown: string }
}) {
  if (!instance.deployed) {
    return <StatusBadge tone="neutral">{labels.notDeployed}</StatusBadge>
  }
  if (instance.state === "running") {
    return <StatusBadge tone="success">{labels.running}</StatusBadge>
  }
  return (
    <StatusBadge tone="warning" pulse>
      {instance.state ?? labels.unknown}
    </StatusBadge>
  )
}
