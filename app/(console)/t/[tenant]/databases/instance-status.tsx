import { StatusPill } from "@/components/panel"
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
    return <StatusPill tone="neutral">{labels.notDeployed}</StatusPill>
  }
  if (instance.state === "running") {
    return <StatusPill tone="success">{labels.running}</StatusPill>
  }
  return (
    <StatusPill tone="warning">{instance.state ?? labels.unknown}</StatusPill>
  )
}
