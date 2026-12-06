import type { Metadata } from "next"

import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import type { RealtimeUsageDay, TurnKey } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("realtime.usageTitle") }
}

const RANGES = [7, 30, 90] as const

/**
 * Realtime usage per day (opngw ADR-0154): TURN allocations and relayed bytes per key, as the edges
 * report them. The range is a URL parameter.
 */
export default async function RealtimeUsagePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ days?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const days = RANGES.find((d) => String(d) === query.days) ?? 30
  const [t, locale, usage, keys] = await Promise.all([
    getT(),
    getLocale(),
    load<{ since: string; days: RealtimeUsageDay[] }>(
      `/tenants/${tenant}/realtime/usage?days=${days}`
    ),
    load<{ keys: TurnKey[] }>(
      `/tenants/${tenant}/realtime/turn/keys?limit=200`
    ),
  ])
  const number = new Intl.NumberFormat(locale)
  const bytes = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    maximumFractionDigits: 2,
  })
  const names = new Map(keys.keys.map((k) => [k.uid, k.name]))
  const rows = [...usage.days].reverse()
  const total = rows.reduce((sum, d) => sum + d.bytes_out, 0)
  return (
    <>
      <PageHeader
        title={t("realtime.usageTitle")}
        description={t("realtime.usageHint")}
      />
      <nav className="flex gap-2 text-sm">
        {RANGES.map((d) => (
          <a
            key={d}
            href={`/t/${tenant}/realtime/usage?days=${d}`}
            aria-current={d === days ? "page" : undefined}
            className="rounded-md border px-2 py-1 aria-[current=page]:bg-muted"
          >
            {t("realtime.lastDays", { days: d })}
          </a>
        ))}
      </nav>
      <SectionCard
        title={t("realtime.relayed")}
        description={t("realtime.relayedTotal", {
          total: bytes.format(total / 1_000_000),
        })}
        flush
      >
        <DataTable
          bare
          id="realtime-usage"
          columns={[
            { id: "day", header: t("realtime.day") },
            { id: "subject", header: t("realtime.subject") },
            { id: "count", header: t("realtime.allocations"), align: "right" },
            { id: "in", header: t("realtime.bytesIn"), align: "right" },
            { id: "out", header: t("realtime.bytesOut"), align: "right" },
          ]}
          empty={t("realtime.emptyUsage")}
          rows={rows.map((d) => ({
            id: `${d.day}-${d.kind}-${d.subject}`,
            cells: {
              day: <span className="tabular-nums">{d.day}</span>,
              subject: names.get(d.subject) ?? (
                <code className="font-mono text-xs">{d.subject}</code>
              ),
              count: (
                <span className="tabular-nums">{number.format(d.count)}</span>
              ),
              in: (
                <span className="tabular-nums">
                  {bytes.format(d.bytes_in / 1_000_000)}
                </span>
              ),
              out: (
                <span className="tabular-nums">
                  {bytes.format(d.bytes_out / 1_000_000)}
                </span>
              ),
            },
          }))}
        />
      </SectionCard>
    </>
  )
}
