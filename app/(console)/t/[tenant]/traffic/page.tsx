import { EraserIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { FacetSection } from "@/components/logs/facet-section"
import {
  LogExplorer,
  LogSearch,
  RefreshLink,
} from "@/components/logs/log-explorer"
import {
  PanelFooter,
  TextFilter,
  TimeRangeSection,
} from "@/components/logs/log-panel"
import { LogFooter, LogTable } from "@/components/logs/log-table"
import { ToolbarAction } from "@/components/logs/toolbar-action"
import { LogHistogram } from "@/components/opngw/log-histogram"
import type { Tone } from "@/components/opngw/status-badge"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { STATUS_COLORS } from "@/lib/analytics"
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
import type { ApiKey, TrafficEntry } from "@/lib/types"

import { eraseCredentialData } from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("traffic.title") }
}

const PAGE = 100
/** Filters of the control API (ADR-0036); `before_at` is the page cursor. */
const API_FILTERS = ["status", "route", "request_id", "credential"] as const

const STATUS_TONE: Record<string, Tone> = {
  "2xx": "success",
  "3xx": "info",
  "4xx": "warning",
  "5xx": "danger",
}

const LEVEL = {
  "2xx": "logs.level.success",
  "3xx": "logs.level.redirect",
  "4xx": "logs.level.warning",
  "5xx": "logs.level.error",
} as const

const statusClass = (status: number) => `${Math.floor(status / 100)}xx`

/**
 * Traffic log of the tenant (ADR-0036) as a log explorer: newest requests first, filtered through
 * the URL, so a filtered view can be shared. Facet counts and the histogram come from the loaded
 * rows.
 */
export default async function TrafficPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<
    Partial<
      Record<
        | (typeof API_FILTERS)[number]
        // Filters of the loaded rows: the API has no lower time bound and no method filter.
        | "range"
        | "method"
        | "before_at",
        string
      >
    >
  >
}) {
  const [{ tenant }, filter] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const api = query({
    ...Object.fromEntries(API_FILTERS.map((k) => [k, filter[k]])),
    before_at: filter.before_at,
  })
  api.set("limit", String(PAGE))
  // Auditors read logs but not the configuration: they see key ids instead of names.
  const [entries, keys] = await Promise.all([
    load<TrafficEntry[]>(`/tenants/${tenant}/traffic?${api}`),
    entry.role === "auditor"
      ? Promise.resolve([] as ApiKey[])
      : load<ApiKey[]>(`/tenants/${tenant}/api-keys`),
  ])
  const keyName = new Map(keys.map((k) => [k.id, k.name]))

  const range = parseRange(filter.range)
  const method = filter.method?.trim().toUpperCase() || undefined
  const at = now()
  const { rows: windowed, exhausted } = inRange(entries, range, at)
  const rows = method ? windowed.filter((e) => e.method === method) : windowed

  const base = `/t/${tenant}/traffic`
  const state = query({
    ...Object.fromEntries(API_FILTERS.map((k) => [k, filter[k]])),
    range,
    method,
  })
  const link = linker(base, state)
  const current = withQuery(
    base,
    query({ ...Object.fromEntries(state), before_at: filter.before_at })
  )
  const filtered = state.size > 0
  const last = entries.at(-1)
  // A time cursor: ids of different gateways (data regions, ADR-0042) are not comparable.
  const olderHref =
    entries.length === PAGE && !exhausted && last
      ? withQuery(
          base,
          query({
            ...Object.fromEntries(state),
            before_at: String(Date.parse(last.at)),
          })
        )
      : undefined

  const count = new Intl.NumberFormat(locale)
  const format = (n: number) => count.format(n)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const ms = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const credential = filter.credential?.trim() || undefined
  const status = filter.status?.trim().toLowerCase() || undefined
  const levels = countBy(rows, (e) => statusClass(e.status))
  // A single status code (`404`) is a filter of its own: all rows have it.
  if (status && !levels.has(status)) levels.set(status, rows.length)

  const panel = (
    <>
      <TimeRangeSection range={range} href={(r) => link({ range: r })} />
      <FacetSection
        title={t("logs.level")}
        options={facetOptions(levels, {
          values: ["2xx", "3xx", "4xx", "5xx"],
          selected: status,
          href: (s) => link({ status: s }),
          format,
          label: (s) => (s in LEVEL ? t(LEVEL[s as keyof typeof LEVEL]) : s),
          swatch: (s) => STATUS_COLORS[s],
        })}
      />
      <FacetSection
        title={t("logs.method")}
        options={facetOptions(
          countBy(windowed, (e) => e.method),
          { selected: method, href: (m) => link({ method: m }), format }
        )}
      />
      <FacetSection
        title={t("logs.route")}
        options={facetOptions(
          countBy(rows, (e) => e.route),
          {
            selected: filter.route?.trim() || undefined,
            href: (route) => link({ route }),
            format,
          }
        )}
      />
      <FacetSection
        title={t("traffic.credential")}
        defaultOpen={false}
        options={facetOptions(
          countBy(rows, (e) => e.credential),
          {
            selected: credential,
            href: (c) => link({ credential: c }),
            format,
            label: (id) => keyName.get(id) ?? id,
          }
        )}
      />
      <TextFilter
        title={t("traffic.requestId")}
        name="request_id"
        value={filter.request_id?.trim()}
        placeholder="01J…"
        keep={state}
        clearHref={link({ request_id: undefined })}
      />
      <TextFilter
        title={`${t("traffic.credential")} (ID)`}
        name="credential"
        value={credential}
        placeholder="key_…"
        keep={state}
        clearHref={link({ credential: undefined })}
      />
      <PanelFooter
        rows={count.format(entries.length)}
        clearHref={filtered ? base : undefined}
      />
    </>
  )

  const toolbar = (
    <>
      <LogSearch
        name="route"
        value={filter.route?.trim()}
        placeholder={t("logs.trafficSearch")}
        keep={state}
      />
      {/* Erasure on request of the person a key belongs to; the filtered log is the export. */}
      {entry.role === "admin" && credential && (
        <ToolbarAction
          action={eraseCredentialData.bind(null, tenant, credential)}
          label={t("apiKeys.eraseData")}
          confirm={t("apiKeys.eraseConfirm")}
          icon={<EraserIcon />}
        />
      )}
      <RefreshLink href={current} />
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`/t/${tenant}/live`} />}
            />
          }
        >
          <span aria-hidden className="size-1.5 rounded-full bg-success" />
          {t("logs.live")}
        </TooltipTrigger>
        <TooltipContent>{t("logs.liveHint")}</TooltipContent>
      </Tooltip>
    </>
  )

  return (
    <LogExplorer
      panel={panel}
      toolbar={toolbar}
      histogram={
        <LogHistogram
          buckets={bucketize(rows, (e) => e.status >= 500, { range, at })}
          okLabel={t("logs.requests")}
          errorLabel={t("logs.errors")}
          locale={locale}
          label={t("logs.histogram")}
        />
      }
      footer={
        <LogFooter
          shown={count.format(rows.length)}
          loaded={
            rows.length !== entries.length
              ? count.format(entries.length)
              : undefined
          }
          olderHref={olderHref}
          newestHref={filter.before_at ? link() : undefined}
          rangeEnd={!!range && exhausted}
        />
      }
    >
      <LogTable
        empty={t("traffic.empty")}
        clearHref={filtered ? base : undefined}
        columns={[
          { label: t("traffic.at") },
          { label: t("traffic.status") },
          { label: t("logs.method") },
          { label: t("logs.route"), className: "max-w-80" },
          { label: t("traffic.duration"), align: "right" },
          { label: t("traffic.caller"), className: "max-w-48" },
          { label: t("traffic.client") },
          { label: t("traffic.upstream"), className: "max-w-60" },
          { label: t("traffic.requestId") },
        ]}
        rows={rows.map((e) => {
          const level = statusClass(e.status)
          return {
            key: e.request_id,
            tone: STATUS_TONE[level] ?? "neutral",
            toneLabel:
              level in LEVEL ? t(LEVEL[level as keyof typeof LEVEL]) : level,
            cells: [
              <span key="t" className="text-muted-foreground tabular-nums">
                {date.format(new Date(e.at))}
              </span>,
              <span key="s" className="tabular-nums">
                {e.status}
              </span>,
              e.method,
              <span key="r" title={e.route}>
                {e.route}
              </span>,
              `${ms.format(e.duration_us / 1000)} ms`,
              e.credential ? (
                <span key="c" title={e.credential}>
                  {(e.auth === "api_key" && keyName.get(e.credential)) ||
                    e.credential}
                </span>
              ) : (
                <span key="c" className="text-muted-foreground">
                  {t("traffic.none")}
                </span>
              ),
              e.client,
              e.upstream ? (
                <span key="u" title={e.upstream}>
                  {e.upstream}
                </span>
              ) : (
                "–"
              ),
              <Link
                key="i"
                href={link({ request_id: e.request_id })}
                className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                title={e.request_id}
              >
                {e.request_id.slice(-12)}
              </Link>,
            ],
          }
        })}
      />
    </LogExplorer>
  )
}
