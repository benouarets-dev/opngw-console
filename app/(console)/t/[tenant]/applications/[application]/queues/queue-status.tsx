import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import type { Translate } from "@/lib/i18n"
import type { QueueDelivery, QueueView } from "@/lib/types"

type QueueState =
  | "failing"
  | "deadLetters"
  | "delivering"
  | "backlog"
  | "waiting"
  | "delayed"
  | "idle"

const TONE: Record<QueueState, Tone> = {
  failing: "danger",
  deadLetters: "warning",
  delivering: "info",
  backlog: "warning",
  waiting: "neutral",
  delayed: "neutral",
  idle: "success",
}

/** The names of the queues whose dead-letter queue `name` is. */
export function deadLetterOf(queues: QueueView[], name: string): string[] {
  return queues
    .filter((q) => q.consumer?.dead_letter === name)
    .map((q) => q.name)
}

/** What a queue is doing, from its counts and its recorded deliveries. */
function stateOf(queue: QueueView, deadLetter: boolean): QueueState {
  if (queue.failed_deliveries > 0) return "failing"
  if (deadLetter && queue.total > 0) return "deadLetters"
  if (queue.in_flight > 0) return "delivering"
  if (queue.ready > 0) return queue.consumer ? "backlog" : "waiting"
  if (queue.delayed > 0) return "delayed"
  return "idle"
}

/** The state of a queue (ADR-0090). */
export function QueueBadge({
  t,
  queue,
  deadLetter,
}: {
  t: Translate
  queue: QueueView
  /** Whether it is another queue's dead-letter queue. */
  deadLetter: boolean
}) {
  const state = stateOf(queue, deadLetter)
  return (
    <StatusBadge tone={TONE[state]} pulse={state === "delivering"}>
      {t(`appQueues.state.${state}`)}
    </StatusBadge>
  )
}

/** The outcome of a delivered batch: the consumer's status or the error. */
export function DeliveryBadge({
  t,
  delivery,
}: {
  t: Translate
  delivery: QueueDelivery
}) {
  const failed = delivery.error !== null
  return (
    <StatusBadge tone={failed ? "danger" : "success"}>
      {delivery.http_status ??
        (failed ? t("appQueues.failed") : t("appQueues.delivered"))}
    </StatusBadge>
  )
}
