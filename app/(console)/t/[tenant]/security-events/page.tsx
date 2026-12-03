import { ArrowRightIcon, FilterIcon, SirenIcon } from "lucide-react"
import Link from "next/link"

import { DataTable } from "@/components/page/data-table"
import { PageHeader } from "@/components/page/page-header"
import { ShareBar } from "@/components/page/share-bar"
import { TopListCard } from "@/components/page/top-list"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { topBy } from "@/lib/analytics"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { FirewallRule, SecurityEvent } from "@/lib/types"

const PAGE = 100

const ACTION_COLORS: Record<string, string> = {
  block: "var(--destructive)",
  log: "var(--warning)",
  skip: "var(--chart-2)",
  set_header: "var(--chart-1)",
}

/** What the firewall blocked or logged: shares, top rules and routes, then the events. */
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
        <div className="grid gap-4 xl:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>
                {t("events.summary", { count: count.format(events.length) })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ShareBar
                shares={actions}
                format={(n, share) =>
                  `${count.format(n)} · ${percent.format(share)}`
                }
              />
            </CardContent>
          </Card>
          <TopListCard title={t("events.topRules")} rows={topRules} empty="–" />
          <TopListCard
            title={t("events.topRoutes")}
            rows={topRoutes}
            empty="–"
          />
        </div>
      )}
      <DataTable
        toolbar={
          // A plain GET form: the filter lives in the URL and can be shared.
          <form
            key={query.toString()}
            action=""
            className="flex flex-wrap items-center gap-2"
          >
            <NativeSelect
              name="action"
              aria-label={t("events.action")}
              defaultValue={filter.action ?? ""}
            >
              <NativeSelectOption value="">
                {t("events.allActions")}
              </NativeSelectOption>
              {["block", "log", "skip", "set_header"].map((a) => (
                <NativeSelectOption key={a} value={a}>
                  {a}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Input
              name="rule"
              aria-label={t("events.rule")}
              defaultValue={filter.rule ?? ""}
              placeholder={`${t("events.rule")}: managed:sqli`}
              className="w-60 font-mono"
            />
            <Button type="submit" variant="outline">
              <FilterIcon data-icon="inline-start" />
              {t("events.filter")}
            </Button>
          </form>
        }
        columns={[
          t("events.at"),
          t("events.action"),
          t("events.rule"),
          t("events.location"),
          t("events.route"),
          t("events.requestId"),
        ]}
        empty={t("events.empty")}
        emptyIcon={SirenIcon}
        rows={events.map((e) => ({
          key: `${e.request_id}-${e.rule}-${e.at}`,
          cells: [
            <span key="t" className="whitespace-nowrap tabular-nums">
              {date.format(new Date(e.at))}
            </span>,
            <Badge
              key="a"
              variant={e.action === "block" ? "destructive" : "secondary"}
            >
              {e.action}
            </Badge>,
            <code key="r" className="font-mono text-xs" title={e.rule}>
              {ruleName.get(e.rule) ?? e.rule}
            </code>,
            e.location ? (
              <code key="l" className="font-mono text-xs">
                {e.location}
              </code>
            ) : (
              "–"
            ),
            <span key="p" className="text-xs">
              <span className="text-muted-foreground">{e.method}</span>{" "}
              <code className="font-mono">{e.route}</code>
            </span>,
            <Link
              key="i"
              href={`/t/${tenant}/traffic?request_id=${encodeURIComponent(e.request_id)}`}
              className="font-mono text-xs text-muted-foreground underline-offset-4 hover:underline"
              title={t("traffic.open")}
            >
              {e.request_id.slice(-12)}
            </Link>,
          ],
        }))}
        footer={
          events.length === PAGE && (
            <Button
              variant="outline"
              className="self-start"
              nativeButton={false}
              render={<Link href={`?${older}`} />}
            >
              {t("events.older")}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          )
        }
      />
    </>
  )
}
