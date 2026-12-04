import Link from "next/link"

import { FacetSection } from "@/components/logs/facet-section"
import {
  LogExplorer,
  LogSearch,
  RefreshLink,
} from "@/components/logs/log-explorer"
import { PanelFooter, TimeRangeSection } from "@/components/logs/log-panel"
import { LogFooter, LogTable } from "@/components/logs/log-table"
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
import type { FirewallRule, SecurityEvent } from "@/lib/types"

const PAGE = 100

const ACTIONS = ["block", "log", "skip", "set_header"]

const ACTION_COLORS: Record<string, string> = {
  block: "var(--destructive)",
  log: "var(--warning)",
  skip: "var(--chart-2)",
  set_header: "var(--chart-1)",
}

const ACTION_TONE: Record<string, Tone> = {
  block: "danger",
  log: "warning",
  skip: "neutral",
  set_header: "info",
}

/**
 * What the firewall blocked or logged, as a log explorer. Action and rule filter on the control
 * plane; time range and method narrow the loaded events.
 */
export default async function SecurityEventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    action?: string
    rule?: string
    before_at?: string
    range?: string
    method?: string
  }>
}) {
  const [{ tenant }, filter] = await Promise.all([params, searchParams])
  await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const action = filter.action?.trim() || undefined
  const rule = filter.rule?.trim() || undefined
  const api = query({ action, rule, before_at: filter.before_at })
  api.set("limit", String(PAGE))
  const [events, rules] = await Promise.all([
    load<SecurityEvent[]>(`/tenants/${tenant}/security-events?${api}`),
    load<FirewallRule[]>(`/tenants/${tenant}/firewall/rules`),
  ])
  // Custom rules are reported by id; show their description.
  const ruleName = new Map(rules.map((r) => [r.id, r.description || r.id]))

  const range = parseRange(filter.range)
  const method = filter.method?.trim().toUpperCase() || undefined
  const at = now()
  const { rows: windowed, exhausted } = inRange(events, range, at)
  const rows = method ? windowed.filter((e) => e.method === method) : windowed

  const base = `/t/${tenant}/security-events`
  const state = query({ action, rule, range, method })
  const link = linker(base, state)
  const current = withQuery(
    base,
    query({ ...Object.fromEntries(state), before_at: filter.before_at })
  )
  const filtered = state.size > 0
  const last = events.at(-1)
  // A time cursor: ids of different gateways (data regions, ADR-0042) are not comparable.
  const olderHref =
    events.length === PAGE && !exhausted && last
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

  const panel = (
    <>
      <TimeRangeSection range={range} href={(r) => link({ range: r })} />
      <FacetSection
        title={t("events.action")}
        options={facetOptions(
          countBy(rows, (e) => e.action),
          {
            values: ACTIONS,
            selected: action,
            href: (a) => link({ action: a }),
            format,
            swatch: (a) => ACTION_COLORS[a],
          }
        )}
      />
      <FacetSection
        title={t("events.rule")}
        options={facetOptions(
          countBy(rows, (e) => e.rule),
          {
            selected: rule,
            href: (r) => link({ rule: r }),
            format,
            label: (id) => ruleName.get(id) ?? id,
          }
        )}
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
        defaultOpen={false}
        options={facetOptions(
          countBy(rows, (e) => e.route),
          // No route filter on the control plane: the routes link into the traffic log.
          {
            href: (route) =>
              withQuery(`/t/${tenant}/traffic`, query({ route })),
            format,
          }
        )}
      />
      <PanelFooter
        rows={count.format(events.length)}
        clearHref={filtered ? base : undefined}
      />
    </>
  )

  const toolbar = (
    <>
      <LogSearch
        name="rule"
        value={rule}
        placeholder={t("logs.eventsSearch")}
        keep={state}
      />
      <RefreshLink href={current} />
    </>
  )

  return (
    <LogExplorer
      panel={panel}
      toolbar={toolbar}
      histogram={
        <LogHistogram
          buckets={bucketize(rows, (e) => e.action === "block", {
            range,
            at,
          })}
          okLabel={t("logs.events")}
          errorLabel={t("logs.blocked")}
          locale={locale}
          label={t("logs.histogram")}
        />
      }
      footer={
        <LogFooter
          shown={count.format(rows.length)}
          loaded={
            rows.length !== events.length
              ? count.format(events.length)
              : undefined
          }
          olderHref={olderHref}
          newestHref={filter.before_at ? link() : undefined}
          rangeEnd={!!range && exhausted}
        />
      }
    >
      <LogTable
        empty={t("events.empty")}
        clearHref={filtered ? base : undefined}
        columns={[
          { label: t("events.at") },
          { label: t("events.rule"), className: "max-w-64" },
          { label: t("events.action") },
          { label: t("events.route"), className: "max-w-96" },
          { label: t("events.location") },
          { label: t("events.requestId") },
        ]}
        rows={rows.map((e) => ({
          key: `${e.request_id}-${e.rule}-${e.at}`,
          tone: ACTION_TONE[e.action] ?? "neutral",
          toneLabel: e.action,
          cells: [
            <span key="t" className="text-muted-foreground tabular-nums">
              {date.format(new Date(e.at))}
            </span>,
            <span key="r" title={e.rule}>
              {ruleName.get(e.rule) ?? e.rule}
            </span>,
            <span
              key="a"
              className={e.action === "block" ? "text-destructive" : undefined}
            >
              {e.action}
            </span>,
            <span key="p" title={`${e.method} ${e.route}`}>
              <span className="text-muted-foreground">{e.method}</span>{" "}
              {e.route}
            </span>,
            e.location || "–",
            <Link
              key="i"
              href={withQuery(
                `/t/${tenant}/traffic`,
                query({ request_id: e.request_id })
              )}
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              title={t("traffic.open")}
            >
              {e.request_id.slice(-12)}
            </Link>,
          ],
        }))}
      />
    </LogExplorer>
  )
}
