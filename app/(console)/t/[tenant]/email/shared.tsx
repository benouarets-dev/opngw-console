import { MailWarningIcon } from "lucide-react"

import { CopyButton } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { ScrollLink } from "@/components/app/link"
import { FilterMenu } from "@/components/opngw/filter-menu"
import { SearchField } from "@/components/opngw/search-field"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { type ListState, listUrl } from "@/lib/list"
import type {
  EmailDmarc,
  EmailEventType,
  EmailExistingRecord,
  EmailMessageStatus,
  EmailRecord,
  EmailRecordStatus,
  SuppressionReason,
} from "@/lib/types"

import { notEntitled } from "./errors"

// Pieces shared by the pages of the Email area (opngw ADR-0108 sending, ADR-0111 routing).

/** A page's data, or `null` when the installation has no `[email]` (or `[email.routing]`). */
export async function loadEmail<T>(path: string): Promise<T | null> {
  try {
    return await load<T>(path)
  } catch (error) {
    if (notEntitled(error)) return null
    throw error
  }
}

/** Shown instead of a page when the installation does not offer the service. */
export async function NotConfigured({ routing }: { routing?: boolean }) {
  const t = await getT()
  return (
    <Alert>
      <MailWarningIcon />
      <AlertTitle>
        {routing ? t("email.routingUnavailable") : t("email.unavailable")}
      </AlertTitle>
      <AlertDescription>
        {routing
          ? t("email.routingUnavailableHint")
          : t("email.unavailableHint")}
      </AlertDescription>
    </Alert>
  )
}

const RECORD_TONE: Record<EmailRecordStatus, Tone> = {
  unchecked: "neutral",
  ok: "success",
  missing: "warning",
  mismatch: "danger",
  conflict: "danger",
  exists: "info",
  error: "danger",
  skipped: "neutral",
}

/** The status of one DNS record. */
export async function RecordStatus({ status }: { status: EmailRecordStatus }) {
  const t = await getT()
  return (
    <StatusBadge tone={RECORD_TONE[status]}>
      {t(`email.record.${status}`)}
    </StatusBadge>
  )
}

/** Records of a DNS plan, ready to copy into a DNS provider. */
export async function RecordsTable({
  id,
  records,
}: {
  id: string
  records: EmailRecord[]
}) {
  const t = await getT()
  return (
    <DataTable
      id={id}
      bare
      columns={[
        { id: "purpose", header: t("email.purpose") },
        { id: "type", header: t("email.type") },
        { id: "name", header: t("common.name") },
        { id: "value", header: t("email.value") },
        { id: "status", header: t("common.status") },
      ]}
      empty={t("common.empty")}
      rows={records.map((r, i) => ({
        id: `${r.purpose}-${i}`,
        cells: {
          purpose: (
            <div className="flex flex-col">
              <span>{t(`email.purpose.${r.purpose}`)}</span>
              <span className="text-xs text-muted-foreground">
                {r.required ? t("email.required") : t("email.optional")}
              </span>
            </div>
          ),
          type: <code className="font-mono text-xs">{r.type}</code>,
          name: (
            <span className="flex items-center gap-1">
              <code className="font-mono text-xs break-all">{r.name}</code>
              <CopyButton value={r.name} />
            </span>
          ),
          value: (
            <span className="flex items-center gap-1">
              <code className="max-w-md font-mono text-xs break-all">
                {r.priority !== undefined ? `${r.priority} ` : ""}
                {r.value}
              </code>
              <CopyButton value={r.value} />
            </span>
          ),
          status: (
            <div className="flex flex-col gap-1">
              <RecordStatus status={r.status} />
              {r.detail && (
                <span className="text-xs text-muted-foreground">
                  {r.detail}
                </span>
              )}
            </div>
          ),
        },
      }))}
    />
  )
}

/**
 * Mail records the zone already has (another provider's MX, SPF, DKIM, DMARC, Autodiscover,
 * verification, sending subdomains): kept as they are, never changed by opngw.
 */
export async function ExistingRecordsTable({
  id,
  records,
}: {
  id: string
  records: EmailExistingRecord[]
}) {
  const t = await getT()
  return (
    <DataTable
      id={id}
      bare
      columns={[
        { id: "role", header: t("email.role") },
        { id: "type", header: t("email.type") },
        { id: "name", header: t("common.name") },
        { id: "value", header: t("email.value") },
        { id: "status", header: t("common.status") },
      ]}
      empty={t("email.noExistingRecords")}
      rows={records.map((r, i) => ({
        id: `${r.type}-${r.name}-${i}`,
        cells: {
          role: (
            <div className="flex flex-col">
              <span>{t(`email.role.${r.role}`)}</span>
              <span className="text-xs text-muted-foreground">
                {r.provider
                  ? t(`email.provider.${r.provider}`)
                  : t("email.provider.unknown")}
              </span>
            </div>
          ),
          type: <code className="font-mono text-xs">{r.type}</code>,
          name: <code className="font-mono text-xs break-all">{r.name}</code>,
          value: (
            <code className="max-w-md font-mono text-xs break-all">
              {r.priority !== undefined ? `${r.priority} ` : ""}
              {r.value}
            </code>
          ),
          status: <StatusBadge tone="neutral">{t("email.kept")}</StatusBadge>,
        },
      }))}
    />
  )
}

/** How mail from opngw meets the domain's DMARC policy (or that none exists). */
export async function DmarcNote({ dmarc }: { dmarc: EmailDmarc | null }) {
  const t = await getT()
  if (!dmarc) {
    return <p className="text-sm text-muted-foreground">{t("email.noDmarc")}</p>
  }
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={dmarc.passes ? "success" : "danger"}>
          {dmarc.passes ? t("email.dmarcPasses") : t("email.dmarcFails")}
        </StatusBadge>
        <code className="font-mono text-xs">{dmarc.record}</code>
      </span>
      <span className="text-muted-foreground">
        {t("email.dmarcDetail", {
          name: dmarc.name,
          policy: dmarc.policy,
          dkim: dmarc.adkim === "s" ? t("email.strict") : t("email.relaxed"),
        })}
        {dmarc.spf_aligned ? "" : ` ${t("email.dmarcSpfStrict")}`}
      </span>
    </div>
  )
}

export const MESSAGE_STATUSES = [
  "queued",
  "deferred",
  "sent",
  "failed",
] as const

export const MESSAGE_TONE: Record<EmailMessageStatus, Tone> = {
  queued: "neutral",
  deferred: "warning",
  sent: "success",
  failed: "danger",
}

export const EVENT_TYPES = [
  "queued",
  "sent",
  "deferred",
  "failed",
  "delivered",
  "bounced",
  "complained",
  "suppressed",
  "unsubscribed",
] as const

export const EVENT_TONE: Record<EmailEventType, Tone> = {
  queued: "neutral",
  sent: "info",
  deferred: "warning",
  failed: "danger",
  delivered: "success",
  bounced: "danger",
  complained: "danger",
  suppressed: "neutral",
  unsubscribed: "neutral",
}

export const SUPPRESSION_REASONS = [
  "manual",
  "complaint",
  "hard_bounce",
  "soft_bounce",
  "policy",
] as const satisfies readonly SuppressionReason[]

/** A delivery event's type. */
export async function EventBadge({ type }: { type: EmailEventType }) {
  const t = await getT()
  return (
    <StatusBadge tone={EVENT_TONE[type]}>
      {t(`email.event.${type}`)}
    </StatusBadge>
  )
}

/**
 * The toolbar of the delivery lists: a search for one parameter (`recipient`, `q`) and a filter
 * menu without sorting (the API lists newest first). The state lives in the URL.
 */
export async function FilterToolbar({
  state,
  search,
  placeholder,
  filters,
}: {
  state: ListState
  /** The URL parameter the search field sets. */
  search: string
  placeholder: string
  filters: {
    param: string
    label: string
    options: { value: string; label: string }[]
  }[]
}) {
  const t = await getT()
  const url = listUrl(state)
  const keep = Object.fromEntries(
    Object.entries(state).filter(([k]) => k !== search)
  )
  return (
    <>
      <SearchField
        name={search}
        value={state[search]}
        keep={keep}
        placeholder={placeholder}
      />
      <FilterMenu
        label={t("filter.title")}
        linkAs={ScrollLink}
        active={filters.some((f) => !!state[f.param])}
        groups={filters.map((f) => ({
          label: f.label,
          items: [
            {
              label: t("filter.all"),
              href: url({ [f.param]: undefined }),
              checked: !state[f.param],
            },
            ...f.options.map((o) => ({
              label: o.label,
              href: url({ [f.param]: o.value }),
              checked: state[f.param] === o.value,
            })),
          ],
        }))}
      />
    </>
  )
}

/** `offset`/`limit` of a page plus the set filters, as the API's query string. */
export function pageQuery(page: number, size: number, filters: ListState) {
  const search = new URLSearchParams({
    offset: String((page - 1) * size),
    limit: String(size),
  })
  for (const [k, v] of Object.entries(filters)) if (v) search.set(k, v)
  return search.toString()
}
