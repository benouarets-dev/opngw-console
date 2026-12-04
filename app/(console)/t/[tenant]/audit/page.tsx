import { DownloadIcon } from "lucide-react"

import { FacetSection } from "@/components/logs/facet-section"
import {
  LogExplorer,
  LogSearch,
  RefreshLink,
} from "@/components/logs/log-explorer"
import { PanelFooter, TimeRangeSection } from "@/components/logs/log-panel"
import { LogFooter, LogTable } from "@/components/logs/log-table"
import { ToolbarAction } from "@/components/logs/toolbar-action"
import { LogHistogram } from "@/components/opngw/log-histogram"
import type { Tone } from "@/components/opngw/status-badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import {
  bucketize,
  countBy,
  facetOptions,
  inRange,
  linker,
  now,
  parseRange,
  query,
  withQuery,
} from "@/lib/logs"
import { getTenant } from "@/lib/session"
import type { AuditRecord } from "@/lib/types"

import { exportAudit } from "../actions"

const PAGE = 50

/** The kind of object a record is about: `tenant` of `tenant:<id>`. */
const objectType = (subject: string) => subject.split(":")[0] ?? subject

/** A hint of what an action did, for the dot of its row. */
function actionTone(action: string): Tone {
  if (/(delete|remove|revoke|erase|disable)$/.test(action)) return "danger"
  if (/(create|add|invite|enable)$/.test(action)) return "success"
  return "neutral"
}

/**
 * Who changed what, newest first, as a log explorer with the hash chain export (ADR-0037). The
 * action filters on the control plane; time range, object type and search narrow the loaded
 * records.
 */
export default async function AuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    before?: string
    action?: string
    range?: string
    object?: string
    q?: string
  }>
}) {
  const [{ tenant }, filter] = await Promise.all([params, searchParams])
  // Sequence numbers are the cursor: new records do not shift the pages.
  const before = /^\d+$/.test(filter.before ?? "") ? filter.before : undefined
  const action = filter.action?.trim() || undefined
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const api = query({ limit: String(PAGE), newest: "true", before, action })
  const records = await load<AuditRecord[]>(
    `/tenants/${tenant}/audit?${api}`
  ).catch(() => [])

  const range = parseRange(filter.range)
  const object = filter.object?.trim() || undefined
  const q = filter.q?.trim() || undefined
  const needle = q?.toLowerCase()
  const at = now()
  const { rows: windowed, exhausted } = inRange(records, range, at)
  const searched = needle
    ? windowed.filter((r) =>
        [r.action, r.subject, r.actor_user_id ?? ""].some((v) =>
          v.toLowerCase().includes(needle)
        )
      )
    : windowed
  const rows = object
    ? searched.filter((r) => objectType(r.subject) === object)
    : searched

  const base = `/t/${tenant}/audit`
  const state = query({ action, range, object, q })
  const link = linker(base, state)
  const current = withQuery(
    base,
    query({ ...Object.fromEntries(state), before })
  )
  const filtered = state.size > 0
  const last = records.at(-1)
  const olderHref =
    records.length === PAGE && !exhausted && last
      ? withQuery(
          base,
          query({ ...Object.fromEntries(state), before: String(last.seq) })
        )
      : undefined

  const count = new Intl.NumberFormat(locale)
  const format = (n: number) => count.format(n)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })

  const panel = (
    <>
      <TimeRangeSection range={range} href={(r) => link({ range: r })} />
      <FacetSection
        title={t("audit.action")}
        options={facetOptions(
          countBy(rows, (r) => r.action),
          { selected: action, href: (a) => link({ action: a }), format }
        )}
      />
      <FacetSection
        title={t("logs.objectType")}
        options={facetOptions(
          countBy(searched, (r) => objectType(r.subject)),
          { selected: object, href: (o) => link({ object: o }), format }
        )}
      />
      <PanelFooter
        rows={count.format(records.length)}
        clearHref={filtered ? base : undefined}
      />
    </>
  )

  const toolbar = (
    <>
      <LogSearch
        name="q"
        value={q}
        placeholder={t("logs.auditSearch")}
        keep={state}
      />
      <RefreshLink href={current} />
      <ToolbarAction
        action={exportAudit.bind(null, tenant, entry.tenant.slug)}
        label={t("audit.export")}
        icon={<DownloadIcon />}
        success={false}
      />
    </>
  )

  return (
    <LogExplorer
      panel={panel}
      toolbar={toolbar}
      histogram={
        <LogHistogram
          buckets={bucketize(rows, () => false, { range, at })}
          okLabel={t("logs.records")}
          locale={locale}
          label={t("logs.histogram")}
        />
      }
      footer={
        <LogFooter
          shown={count.format(rows.length)}
          loaded={
            rows.length !== records.length
              ? count.format(records.length)
              : undefined
          }
          olderHref={olderHref}
          newestHref={before ? link() : undefined}
          rangeEnd={!!range && exhausted}
        />
      }
    >
      <LogTable
        empty={t("audit.empty")}
        clearHref={filtered ? base : undefined}
        columns={[
          { label: t("audit.at") },
          { label: t("audit.action"), className: "max-w-64" },
          { label: t("audit.subject"), className: "max-w-96" },
          { label: t("logs.actor"), className: "max-w-48" },
          { label: "#", align: "right" },
        ]}
        rows={rows.map((r) => ({
          key: String(r.seq),
          tone: actionTone(r.action),
          toneLabel: r.action,
          cells: [
            <span key="t" className="text-muted-foreground tabular-nums">
              {date.format(new Date(r.at))}
            </span>,
            <span key="a" className="font-medium" title={r.action}>
              {r.action}
            </span>,
            <span key="s" title={r.subject}>
              {r.subject}
            </span>,
            r.actor_user_id ? (
              <span key="u" title={r.actor_user_id}>
                {r.actor_user_id}
              </span>
            ) : (
              <span key="u" className="text-muted-foreground">
                {t("logs.system")}
              </span>
            ),
            // The hash chain: the sequence number, its hash on hover.
            <span key="h" className="text-muted-foreground" title={r.hash}>
              {r.seq}
            </span>,
          ],
        }))}
      />
    </LogExplorer>
  )
}
