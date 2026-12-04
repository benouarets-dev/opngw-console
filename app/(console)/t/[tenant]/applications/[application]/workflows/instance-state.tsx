import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import type { Translate } from "@/lib/i18n"
import type { WorkflowInstance, WorkflowInstanceState } from "@/lib/types"

const STATE_TONE: Record<WorkflowInstanceState, Tone> = {
  queued: "neutral",
  running: "info",
  waiting: "warning",
  paused: "neutral",
  waitingForPause: "warning",
  complete: "success",
  errored: "danger",
  terminated: "neutral",
}

const known = (state: string): state is WorkflowInstanceState =>
  state in STATE_TONE

/** The instance's state in Cloudflare's words (ADR-0091). */
export function StateBadge({ t, state }: { t: Translate; state: string }) {
  if (!known(state)) return <StatusBadge tone="neutral">{state}</StatusBadge>
  return (
    <StatusBadge
      tone={STATE_TONE[state]}
      pulse={state === "running" || state === "waitingForPause"}
    >
      {t(`appWorkflows.state.${state}`)}
    </StatusBadge>
  )
}

/** The id code gave the instance, when it is not its UUID. */
export const customName = (instance: WorkflowInstance) =>
  instance.name && instance.name !== instance.id ? instance.name : null
