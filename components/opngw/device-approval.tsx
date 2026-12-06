"use client"

import {
  type Action,
  ActionForm,
  type ActionFormLabels,
} from "@/components/opngw/action-form"
import { DetailList } from "@/components/opngw/detail-list"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/** A scope of a device grant: its name, or the name with what it allows. */
export type DeviceGrantScope = string | { name: string; description?: string }

/** The default texts of the device approval. */
export const DEVICE_APPROVAL_LABELS = {
  code: "Code",
  client: "Client",
  access: "Will be able to",
  requested: "Requested",
  expires: "Expires",
  device: "Device",
  application: "Application",
  environment: "Environment",
  resources: "Resources",
  scopes: "Scopes",
  approve: "Approve",
  deny: "Deny",
}

/** The texts of the device approval. */
export type DeviceApprovalLabels = typeof DEVICE_APPROVAL_LABELS

const list = (values: string[], mono = false) => (
  <span className="flex flex-wrap justify-end gap-1 whitespace-normal">
    {values.map((v) => (
      <Badge
        key={v}
        variant="outline"
        className={mono ? "font-mono font-normal" : "font-normal"}
      >
        {v}
      </Badge>
    ))}
  </span>
)

const wrap = (value: React.ReactNode) => (
  <span className="whitespace-normal">{value}</span>
)

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string")

function scopeValue(scopes: DeviceGrantScope[] | React.ReactNode) {
  if (!Array.isArray(scopes)) return scopes
  if (isStrings(scopes)) return list(scopes, true)
  return (
    <ul className="flex flex-col items-end gap-1 whitespace-normal">
      {(scopes as DeviceGrantScope[]).map((scope) => {
        const { name, description } =
          typeof scope === "string" ? { name: scope, description: "" } : scope
        return (
          <li key={name} className="flex flex-col items-end gap-0.5">
            <Badge variant="outline" className="font-mono font-normal">
              {name}
            </Badge>
            {description && (
              <span className="text-xs font-normal text-muted-foreground">
                {description}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The approval of a device sign-in (OAuth device flow): the code the terminal shows, large and
 * monospaced, which client asks, what it will be able to do and when the request expires, then
 * Approve and Deny. Each button runs its own action (e.g. a bound Server Action); everything is
 * formatted by the caller.
 *
 * Grant details are optional: `device` (the requesting machine), `application`, `environment`,
 * `resources` and `scopes` join the detail list above Approve and Deny, so the user sees exactly
 * what access is granted. Everything is serializable, so a Server Component page can render it
 * with bound Server Actions as `approve` and `deny`.
 */
export function DeviceApproval({
  code,
  client,
  access,
  requested,
  expires,
  device,
  application,
  environment,
  resources,
  scopes,
  approve,
  deny,
  labels: custom,
  formLabels,
  className,
}: {
  /** The user code, e.g. "WDJB-MJHT". */
  code: string
  /** The client in words, e.g. "opngw command line tool". */
  client: React.ReactNode
  /** What the client may do once approved (optional when `scopes` say it). */
  access?: React.ReactNode
  /** When the device asked, formatted by the caller. */
  requested?: React.ReactNode
  /** When the request expires, formatted by the caller. */
  expires?: React.ReactNode
  /** The requesting device in words, e.g. "MacBook Pro · macOS 15 · 203.0.113.24". */
  device?: React.ReactNode
  /** The application the grant is for, e.g. "shop". */
  application?: React.ReactNode
  /** The environment the grant is for, e.g. "production". */
  environment?: React.ReactNode
  /** The resources being granted: names (shown as badges) or your own node. */
  resources?: string[] | React.ReactNode
  /** The scopes being granted: names (monospaced badges), names with descriptions, or a node. */
  scopes?: DeviceGrantScope[] | React.ReactNode
  /** The action that approves the device. */
  approve: Action
  /** The action that denies the device. */
  deny: Action
  /** Texts; see `DEVICE_APPROVAL_LABELS`. */
  labels?: Partial<typeof DEVICE_APPROVAL_LABELS>
  /** Texts of the action forms (confirmation, errors). */
  formLabels?: Partial<ActionFormLabels>
  /** Classes of the outer element, e.g. `w-full` to fill the page column. */
  className?: string
}) {
  const labels = { ...DEVICE_APPROVAL_LABELS, ...custom }
  return (
    <div
      data-slot="device-approval"
      className={cn("flex max-w-lg flex-col gap-4", className)}
    >
      <p className="rounded-xl border bg-card py-6 text-center font-mono text-3xl font-semibold tracking-widest">
        <span className="sr-only">{labels.code}: </span>
        {code}
      </p>
      <DetailList
        title={labels.code}
        rows
        items={[
          { label: labels.client, value: client },
          ...(device ? [{ label: labels.device, value: wrap(device) }] : []),
          ...(application
            ? [{ label: labels.application, value: application }]
            : []),
          ...(environment
            ? [{ label: labels.environment, value: environment }]
            : []),
          ...(resources
            ? [
                {
                  label: labels.resources,
                  value: isStrings(resources) ? list(resources) : resources,
                },
              ]
            : []),
          ...(scopes
            ? [{ label: labels.scopes, value: scopeValue(scopes) }]
            : []),
          ...(access
            ? [
                {
                  label: labels.access,
                  value: <span className="whitespace-normal">{access}</span>,
                },
              ]
            : []),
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
