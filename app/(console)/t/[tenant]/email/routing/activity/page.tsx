import { ActivityIcon } from "lucide-react"
import type { Metadata } from "next"

import { ListToolbar } from "@/components/app/list-toolbar"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { formatBytes } from "@/lib/bytes"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getTenant } from "@/lib/session"
import type {
  RoutingEvent,
  RoutingMetrics,
  RoutingOutcome,
  RoutingTotals,
} from "@/lib/types"

import { loadEmail, NotConfigured } from "../../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.activityTitle") }
}

const OUTCOMES = [
  "forwarded",
  "dropped",
  "rejected",
  "handled",
  "failed",
  "bounced",
] as const

const TONE: Record<RoutingOutcome, Tone> = {
  forwarded: "success",
  handled: "success",
  dropped: "neutral",
  rejected: "danger",
  failed: "warning",
  bounced: "info",
}

/**
 * The activity log of routed mail (kept 30 days) and its metrics; never a subject, header or
 * body (ADR-0111).
 */
export default async function RoutingActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string; outcome?: string; days?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const outcome = oneOf(OUTCOMES, query.outcome)
  const days = oneOf(["1", "7", "30"] as const, query.days) ?? "7"
  const search = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  if (outcome) search.set("outcome", outcome)
  const [, t, locale, events, metrics] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ events: RoutingEvent[]; total: number }>(
      `/tenants/${tenant}/email/routing/activity?${search}`
    ),
    loadEmail<RoutingMetrics>(
      `/tenants/${tenant}/email/routing/metrics?days=${days}`
    ),
  ])
  if (!events || !metrics) {
    return (
      <>
        <PageHeader title={t("email.activityTitle")} />
        <NotConfigured routing />
      </>
    )
  }
  const number = new Intl.NumberFormat(locale)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const day = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
  const points = (key: keyof RoutingTotals) =>
    metrics.series.map((d) => ({
      label: day.format(new Date(d.day)),
      value: d[key],
    }))
  const state = { outcome, days: days === "7" ? undefined : days }
  const cells: (keyof RoutingTotals)[] = [
    "received",
    "forwarded",
    "handled",
    "dropped",
    "rejected",
    "failed",
  ]
  return (
    <>
      <PageHeader
        title={t("email.activityTitle")}
        description={t("email.activityHint")}
      />
      <MetricStrip title={t("email.metrics")} period={t(`email.days.${days}`)}>
        {cells.map((key) => (
          <MetricCell
            key={key}
            label={t(`email.outcome.${key}`)}
            value={number.format(metrics.totals[key])}
            points={points(key)}
            noDataLabel={t("email.noMail")}
          />
        ))}
      </MetricStrip>
      <ResourceList
        id="email-activity"
        toolbar={
          <ListToolbar
            state={state}
            sorts={[]}
            filters={[
              {
                param: "outcome",
                label: t("email.outcomeTitle"),
                options: OUTCOMES.map((o) => ({
                  value: o,
                  label: t(`email.outcome.${o}`),
                })),
              },
              {
                param: "days",
                label: t("email.period"),
                options: [
                  { value: "1", label: t("email.days.1") },
                  { value: "30", label: t("email.days.30") },
                ],
              },
            ]}
          />
        }
        filtered={!!outcome}
        columns={[
          { id: "time", header: t("email.time") },
          { id: "from", header: t("email.from") },
          { id: "to", header: t("email.to") },
          { id: "outcome", header: t("email.outcomeTitle") },
          { id: "auth", header: t("email.auth") },
          { id: "size", header: t("email.size"), align: "right" },
        ]}
        empty={t("email.emptyActivity")}
        emptyIcon={ActivityIcon}
        rows={events.events.map((e) => ({
          id: e.id,
          cells: {
            time: (
              <span className="whitespace-nowrap">
                {time.format(new Date(e.created_at))}
              </span>
            ),
            from: (
              <code className="font-mono text-xs">{e.mail_from || "<>"}</code>
            ),
            to: <code className="font-mono text-xs">{e.recipient}</code>,
            outcome: (
              <div className="flex flex-col gap-1">
                <StatusBadge tone={TONE[e.outcome]}>
                  {t(`email.outcome.${e.outcome}`)}
                </StatusBadge>
                {e.detail && (
                  <span className="max-w-sm text-xs text-muted-foreground">
                    {e.detail}
                  </span>
                )}
              </div>
            ),
            auth: (
              <span className="font-mono text-xs text-muted-foreground">
                {[
                  e.spf && `spf=${e.spf}`,
                  e.dkim && `dkim=${e.dkim}`,
                  e.dmarc && `dmarc=${e.dmarc}`,
                  e.tls ? "tls" : null,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </span>
            ),
            size: e.size ? formatBytes(locale, e.size) : "–",
          },
        }))}
        footer={<Pager page={page} total={events.total} params={state} />}
      />
    </>
  )
}
