"use client"

import {
  type Action,
  ActionForm,
  type ActionFormLabels,
} from "@/components/opngw/action-form"
import { DetailList } from "@/components/opngw/detail-list"

/** The default texts of the device approval. */
export const DEVICE_APPROVAL_LABELS = {
  code: "Code",
  client: "Client",
  access: "Will be able to",
  requested: "Requested",
  expires: "Expires",
  approve: "Approve",
  deny: "Deny",
}

/**
 * The approval of a device sign-in (OAuth device flow): the code the terminal shows, large and
 * monospaced, which client asks, what it will be able to do and when the request expires, then
 * Approve and Deny. Each button runs its own action (e.g. a bound Server Action); everything is
 * formatted by the caller.
 */
export function DeviceApproval({
  code,
  client,
  access,
  requested,
  expires,
  approve,
  deny,
  labels: custom,
  formLabels,
}: {
  /** The user code, e.g. "WDJB-MJHT". */
  code: string
  /** The client in words, e.g. "opngw command line tool". */
  client: React.ReactNode
  /** What the client may do once approved. */
  access: React.ReactNode
  /** When the device asked, formatted by the caller. */
  requested?: React.ReactNode
  /** When the request expires, formatted by the caller. */
  expires?: React.ReactNode
  /** The action that approves the device. */
  approve: Action
  /** The action that denies the device. */
  deny: Action
  /** Texts; see `DEVICE_APPROVAL_LABELS`. */
  labels?: Partial<typeof DEVICE_APPROVAL_LABELS>
  /** Texts of the action forms (confirmation, errors). */
  formLabels?: Partial<ActionFormLabels>
}) {
  const labels = { ...DEVICE_APPROVAL_LABELS, ...custom }
  return (
    <div data-slot="device-approval" className="flex max-w-lg flex-col gap-4">
      <p className="rounded-xl border bg-card py-6 text-center font-mono text-3xl font-semibold tracking-widest">
        <span className="sr-only">{labels.code}: </span>
        {code}
      </p>
      <DetailList
        title={labels.code}
        rows
        items={[
          { label: labels.client, value: client },
          {
            label: labels.access,
            value: <span className="whitespace-normal">{access}</span>,
          },
          ...(requested ? [{ label: labels.requested, value: requested }] : []),
          ...(expires ? [{ label: labels.expires, value: expires }] : []),
        ]}
      />
      <div className="flex gap-2">
        <ActionForm
          action={approve}
          submit={labels.approve}
          success={false}
          labels={formLabels}
        />
        <ActionForm
          action={deny}
          submit={labels.deny}
          success={false}
          variant="outline"
          labels={formLabels}
        />
      </div>
    </div>
  )
}
