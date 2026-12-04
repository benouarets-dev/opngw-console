import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import type { Translate } from "@/lib/i18n"
import type { WorkflowInstance } from "@/lib/types"

/**
 * An instance's status in Cloudflare Workflows' words (ADR-0091): `paused` and `waitingForPause`
 * (paused while a call holds it) next to the engine's own statuses.
 */
export type InstanceState =
  | "queued"
  | "running"
  | "waiting"
  | "paused"
  | "waitingForPause"
  | "complete"
  | "errored"
  | "terminated"

const STATE_TONE: Record<InstanceState, Tone> = {
  queued: "neutral",
  running: "info",
  waiting: "warning",
  paused: "neutral",
  waitingForPause: "warning",
  complete: "success",
  errored: "danger",
  terminated: "neutral",
}

/**
 * A workflow instance as control planes since ADR-0091 return it: the id code gave it, its state
 * and since when it is paused. The fields are missing on older control planes, which also have
 * no pause, resume or restart.
 */
export type SteerableInstance = WorkflowInstance & {
  /** The id code gave it; its UUID otherwise. */
  name?: string
  state?: string
  /** Since when it is paused. */
  paused_at?: string | null
}

const known = (state: string): state is InstanceState => state in STATE_TONE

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
export const customName = (instance: SteerableInstance) =>
  instance.name && instance.name !== instance.id ? instance.name : null
