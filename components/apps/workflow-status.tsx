import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import type { Translate } from "@/lib/i18n"
import type { CronRun, WorkflowInstanceStatus, WorkflowStep } from "@/lib/types"

const INSTANCE_TONE: Record<WorkflowInstanceStatus, Tone> = {
  queued: "neutral",
  running: "info",
  sleeping: "neutral",
  waiting: "warning",
  retrying: "warning",
  complete: "success",
  errored: "danger",
  terminated: "neutral",
}

export const INSTANCE_STATUSES = Object.keys(
  INSTANCE_TONE
) as WorkflowInstanceStatus[]

/** Instances that do not change any more. */
export const finished = (status: WorkflowInstanceStatus) =>
  status === "complete" || status === "errored" || status === "terminated"

/** The status of a workflow instance (ADR-0087). */
export function InstanceBadge({
  t,
  status,
}: {
  t: Translate
  status: WorkflowInstanceStatus
}) {
  return (
    <StatusBadge
      tone={INSTANCE_TONE[status]}
      pulse={status === "running" || status === "retrying"}
    >
      {t(`appWorkflows.status.${status}`)}
    </StatusBadge>
  )
}

const STEP_TONE: Record<WorkflowStep["status"], Tone> = {
  complete: "success",
  failed: "danger",
  sleeping: "neutral",
  waiting: "warning",
}

/** The status of a step of a workflow instance. */
export function StepBadge({
  t,
  status,
}: {
  t: Translate
  status: WorkflowStep["status"]
}) {
  return (
    <StatusBadge tone={STEP_TONE[status]}>
      {t(`appWorkflows.step.${status}`)}
    </StatusBadge>
  )
}

const RUN_TONE: Record<CronRun["status"], Tone> = {
  running: "info",
  succeeded: "success",
  failed: "danger",
}

/** The status of a fire of a cron trigger. */
export function CronRunBadge({
  t,
  status,
}: {
  t: Translate
  status: CronRun["status"]
}) {
  return (
    <StatusBadge tone={RUN_TONE[status]} pulse={status === "running"}>
      {t(`appCron.status.${status}`)}
    </StatusBadge>
  )
}
