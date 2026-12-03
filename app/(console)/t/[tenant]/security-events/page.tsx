import Link from "next/link"

import { DataTable } from "@/components/data-table"
import { NativeSelect } from "@/components/native-select"
import { ShareBar } from "@/components/analytics/share-bar"
import { TopList } from "@/components/analytics/top-list"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { topBy } from "@/lib/analytics"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { FirewallRule, SecurityEvent } from "@/lib/types"

const PAGE = 100

export default async function SecurityEventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ action?: string; rule?: string; before_at?: string }>
}) {
  const [{ tenant }, filter] = await Promise.all([params, searchParams])
  await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const query = new URLSearchParams({ limit: String(PAGE) })
  for (const key of ["action", "rule", "before_at"] as const) {
    const value = filter[key]?.trim()
    if (value) query.set(key, value)
  }
  const [events, rules] = await Promise.all([
    load<SecurityEvent[]>(`/tenants/${tenant}/security-events?${query}`),
    load<FirewallRule[]>(`/tenants/${tenant}/firewall/rules`),
  ])
  // Custom rules are reported by id; show their description.
  const ruleName = new Map(rules.map((r) => [r.id, r.description || r.id]))
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const older = new URLSearchParams(query)
  older.delete("limit")
  const last = events.at(-1)
  // A time cursor: ids of different gateways (data regions, ADR-0042) are not comparable.
  if (last) older.set("before_at", String(Date.parse(last.at)))
  // Summaries of the events on this page, linking into filtered views.
  const link = (key: string, value: string) => {
    const next = new URLSearchParams(query)
    next.delete("limit")
    next.delete("before_at")
    next.set(key, value)
    return `/t/${tenant}/security-events?${next}`
  }
  const count = new Intl.NumberFormat(locale)
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  })
  const ACTION_COLORS: Record<string, string> = {
    block: "var(--chart-5)",
    log: "var(--chart-3)",
    skip: "var(--chart-4)",
    set_header: "var(--chart-1)",
  }
  const actions = Object.entries(
    events.reduce<Record<string, number>>((acc, e) => {
      acc[e.action] = (acc[e.action] ?? 0) + 1
      return acc
    }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .map(([action, n]) => ({
      key: action,
      label: action,
      count: n,
      color: ACTION_COLORS[action] ?? "var(--chart-1)",
      href: link("action", action),
    }))
  const topRules = topBy(events, (e) => e.rule, {
    format: (n) => count.format(n),
    href: (rule) => link("rule", rule),
  }).map((row) => ({ ...row, label: ruleName.get(row.key) ?? row.key }))
  const topRoutes = topBy(events, (e) => e.route, {
    format: (n) => count.format(n),
  })
  return (
    <>
      <PageHeader title={t("events.title")} description={t("events.hint")} />
      {events.length > 0 && (
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-lg border bg-card p-4">
            <h2 className="text-sm font-medium text-muted-foreground">
              {t("events.summary", { count: count.format(events.length) })}
            </h2>
            <ShareBar
              shares={actions}
              format={(n, share) =>
                `${count.format(n)} · ${percent.format(share)}`
              }
            />
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <TopList title={t("events.topRules")} rows={topRules} empty="–" />
            <TopList title={t("events.topRoutes")} rows={topRoutes} empty="–" />
          </div>
        </div>
      )}
      {/* A plain GET form: the filter lives in the URL and can be shared; a new URL resets it. */}
      <form
        key={query.toString()}
        className="flex flex-wrap items-end gap-3"
        action=""
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("events.action")}
          <NativeSelect name="action" defaultValue={filter.action ?? ""}>
            <option value="">{t("events.allActions")}</option>
            <option value="block">block</option>
            <option value="log">log</option>
            <option value="skip">skip</option>
            <option value="set_header">set_header</option>
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("events.rule")}
          <Input
            name="rule"
            defaultValue={filter.rule ?? ""}
            placeholder="managed:sqli"
            className="w-56"
          />
        </label>
        <Button type="submit" variant="outline">
          {t("events.filter")}
        </Button>
      </form>
      <DataTable
        columns={[
          t("events.at"),
          t("events.action"),
          t("events.rule"),
          t("events.location"),
          t("events.route"),
          t("events.requestId"),
        ]}
        empty={t("events.empty")}
        rows={events.map((e) => [
          date.format(new Date(e.at)),
          <Badge
            key="a"
            variant={e.action === "block" ? "destructive" : "secondary"}
          >
            {e.action}
          </Badge>,
          <code key="r" className="text-xs" title={e.rule}>
            {ruleName.get(e.rule) ?? e.rule}
          </code>,
          e.location ? (
            <code key="l" className="text-xs">
              {e.location}
            </code>
          ) : (
            "–"
          ),
          <span key="p" className="text-xs">
            <span className="text-muted-foreground">{e.method}</span>{" "}
            <code>{e.route}</code>
          </span>,
          <Link
            key="i"
            href={`/t/${tenant}/traffic?request_id=${encodeURIComponent(e.request_id)}`}
            className="font-mono text-xs text-muted-foreground hover:underline"
            title={t("traffic.open")}
          >
            {e.request_id.slice(-12)}
          </Link>,
        ])}
      />
      {events.length === PAGE && (
        <Button
          variant="outline"
          className="self-start"
          render={<Link href={`?${older}`} />}
        >
          {t("events.older")}
        </Button>
      )}
    </>
  )
}
