import { ChartColumnIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { DataTable } from "@/components/app/data-table"
import { LinkTabs } from "@/components/app/link-tabs"
import { SectionCard } from "@/components/app/section-card"
import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { PageHeader } from "@/components/opngw/page-header"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { getTenant } from "@/lib/session"
import type { EmailMetrics, EmailMetricsDay } from "@/lib/types"

import { loadEmail, NotConfigured } from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.metricsTitle") }
}

type Count = "sent" | "delivered" | "bounced" | "complained"

const COUNTS: Count[] = ["sent", "delivered", "bounced", "complained"]

/** Bounced or complained per sent; 0 when nothing was sent. */
const rate = (part: number, sent: number) => (sent > 0 ? part / sent : 0)

/**
 * Delivery per sending domain over 7 or 30 days: sent, delivered, bounced, complained and the
 * bounce and complaint rates (bounced or complained per sent; ADR-0108 §12).
 */
export default async function EmailMetricsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ days?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const days = oneOf(["7", "30"] as const, query.days) ?? "7"
  const [, t, locale, metrics] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<EmailMetrics>(`/tenants/${tenant}/email/metrics?days=${days}`),
  ])
  const header = (
    <PageHeader
      title={t("email.metricsTitle")}
      description={t("email.metricsHint")}
    />
  )
  if (!metrics) {
    return (
      <>
        {header}
        <NotConfigured />
      </>
    )
  }
  const number = new Intl.NumberFormat(locale)
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
  })
  const label = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
  // Every day of the span (UTC), oldest first, with all domains added up.
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const series = Array.from({ length: Number(days) }, (_, i) => {
    const day = new Date(today.getTime() - (Number(days) - 1 - i) * 86_400_000)
    const key = day.toISOString().slice(0, 10)
    const rows = metrics.days.filter((d) => d.day === key)
    const sum = (count: Count) => rows.reduce((n, d) => n + d[count], 0)
    return {
      label: label.format(day),
      sent: sum("sent"),
      delivered: sum("delivered"),
      bounced: sum("bounced"),
      complained: sum("complained"),
    }
  })
  const total = (count: Count) =>
    metrics.totals.reduce((n, d) => n + d[count], 0)
  const sent = total("sent")
  const domains = [...metrics.totals].sort((a, b) => b.sent - a.sent)
  const tone = (value: number, warn: number, bad: number) =>
    value >= bad ? "danger" : value >= warn ? "warning" : "default"
  const cell = (d: EmailMetricsDay, count: Count) => number.format(d[count])
  return (
    <>
      {header}
      <LinkTabs
        value={days}
        label={t("email.period")}
        tabs={[
          { value: "7", label: t("email.days.7"), href: "?" },
          { value: "30", label: t("email.days.30"), href: "?days=30" },
        ]}
      />
      <MetricStrip title={t("email.metrics")} period={t(`email.days.${days}`)}>
        {COUNTS.map((count) => (
          <MetricCell
            key={count}
            label={t(`email.event.${count}`)}
            value={number.format(total(count))}
            points={series.map((d) => ({ label: d.label, value: d[count] }))}
            noDataLabel={t("email.noMail")}
          />
        ))}
        <MetricCell
          label={t("email.bounceRate")}
          value={percent.format(rate(total("bounced"), sent))}
          tone={tone(rate(total("bounced"), sent), 0.02, 0.05)}
          points={series.map((d) => ({
            label: d.label,
            value: rate(d.bounced, d.sent) * 100,
          }))}
          noDataLabel={t("email.noMail")}
        />
        <MetricCell
          label={t("email.complaintRate")}
          value={percent.format(rate(total("complained"), sent))}
          tone={tone(rate(total("complained"), sent), 0.001, 0.003)}
          points={series.map((d) => ({
            label: d.label,
            value: rate(d.complained, d.sent) * 100,
          }))}
          noDataLabel={t("email.noMail")}
        />
      </MetricStrip>
      <SectionCard
        title={t("email.perDomain")}
        description={t("email.perDomainHint")}
        flush
      >
        <DataTable
          id="email-metrics-domains"
          bare
          columns={[
            { id: "domain", header: t("email.domain") },
            ...COUNTS.map((count) => ({
              id: count,
              header: t(`email.event.${count}`),
              align: "right" as const,
            })),
            {
              id: "bounce",
              header: t("email.bounceRate"),
              align: "right" as const,
            },
            {
              id: "complaint",
              header: t("email.complaintRate"),
              align: "right" as const,
            },
          ]}
          empty={t("email.noMail")}
          emptyIcon={ChartColumnIcon}
          rows={domains.map((d) => ({
            id: d.domain,
            cells: {
              domain: (
                <Link
                  href={`/t/${tenant}/email/events?domain=${encodeURIComponent(d.domain)}`}
                  className="underline-offset-4 hover:underline"
                >
                  {d.domain}
                </Link>
              ),
              sent: cell(d, "sent"),
              delivered: cell(d, "delivered"),
              bounced: cell(d, "bounced"),
              complained: cell(d, "complained"),
              bounce: percent.format(d.bounce_rate),
              complaint: percent.format(d.complaint_rate),
            },
          }))}
        />
      </SectionCard>
    </>
  )
}
