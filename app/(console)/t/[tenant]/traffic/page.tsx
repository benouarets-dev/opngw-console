import { ArrowRightIcon, ScrollTextIcon, XIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { DataTable, SearchField } from "@/components/page/data-table"
import { FilterMenu } from "@/components/page/filter-menu"
import { PageHeader } from "@/components/page/page-header"
import { ShareBar } from "@/components/page/share-bar"
import { type Tone, StatusBadge } from "@/components/page/status-badge"
import { TopListCard } from "@/components/page/top-list"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { percentileMs, statusShares, topBy } from "@/lib/analytics"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { ApiKey, TrafficEntry } from "@/lib/types"

import { eraseCredentialData } from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("traffic.title") }
}

const PAGE = 100
const FILTERS = [
  "status",
  "route",
  "request_id",
  "credential",
  "before_at",
] as const

const STATUS_TONE: Record<number, Tone> = {
  2: "success",
  3: "info",
  4: "warning",
  5: "danger",
}

/**
 * Traffic log of the tenant (ADR-0036): newest requests first, filtered through the URL, so a
 * filtered view can be shared; summaries of the page link into filtered views.
 */
export default async function TrafficPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<Partial<Record<(typeof FILTERS)[number], string>>>
}) {
  const [{ tenant }, filter] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const query = new URLSearchParams({ limit: String(PAGE) })
  for (const key of FILTERS) {
    const value = filter[key]?.trim()
    if (value) query.set(key, value)
  }
  // Auditors read logs but not the configuration: they see key ids instead of names.
  const [entries, keys] = await Promise.all([
    load<TrafficEntry[]>(`/tenants/${tenant}/traffic?${query}`),
    entry.role === "auditor"
      ? Promise.resolve([] as ApiKey[])
      : load<ApiKey[]>(`/tenants/${tenant}/api-keys`),
  ])
  const keyName = new Map(keys.map((k) => [k.id, k.name]))
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const ms = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const older = new URLSearchParams(query)
  older.delete("limit")
  const last = entries.at(-1)
  // A time cursor: ids of different gateways (data regions, ADR-0042) are not comparable.
  if (last) older.set("before_at", String(Date.parse(last.at)))
  const filtered = FILTERS.some((k) => k !== "before_at" && filter[k]?.trim())
  /** This view with one filter changed (and the cursor reset). */
  const link = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(query)
    next.delete("limit")
    next.delete("before_at")
    if (value) next.set(key, value)
    else next.delete(key)
    return `/t/${tenant}/traffic?${next}`
  }
  const keep = (...without: string[]) =>
    Object.fromEntries(
      FILTERS.filter((k) => k !== "before_at" && !without.includes(k)).map(
        (k) => [k, filter[k]?.trim() || undefined]
      )
    )
  const count = new Intl.NumberFormat(locale)
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  })
  const shares = statusShares(entries, (status) => link("status", status))
  const routes = topBy(entries, (e) => e.route, {
    format: (n) => count.format(n),
    href: (route) => link("route", route),
  })
  const clients = topBy(entries, (e) => e.client, {
    format: (n) => count.format(n),
  })
  const durations = entries.map((e) => e.duration_us)
  const p50 = percentileMs(durations, 50)
  const p95 = percentileMs(durations, 95)
  return (
    <>
      <PageHeader title={t("traffic.title")} description={t("traffic.hint")}>
        {/* Erasure on request of the person a key belongs to; the filtered log is the export. */}
        {entry.role === "admin" && filter.credential?.trim() && (
          <ActionForm
            action={eraseCredentialData.bind(
              null,
              tenant,
              filter.credential.trim()
            )}
            submit={t("apiKeys.eraseData")}
            confirm={t("apiKeys.eraseConfirm")}
            variant="outline"
          />
        )}
      </PageHeader>
      {entries.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>
                {t("traffic.summary", { count: count.format(entries.length) })}
              </CardDescription>
              <CardAction className="text-sm text-muted-foreground tabular-nums">
                p50 {p50 === null ? "–" : `${ms.format(p50)} ms`} · p95{" "}
                {p95 === null ? "–" : `${ms.format(p95)} ms`}
              </CardAction>
            </CardHeader>
            <CardContent>
              <ShareBar
                shares={shares}
                format={(n, share) =>
                  `${count.format(n)} · ${percent.format(share)}`
                }
              />
            </CardContent>
          </Card>
          <TopListCard title={t("traffic.topRoutes")} rows={routes} empty="–" />
          <TopListCard
            title={t("traffic.topClients")}
            rows={clients}
            empty="–"
          />
        </div>
      )}
      <DataTable
        toolbar={
          <>
            <SearchField
              name="route"
              placeholder={`${t("traffic.route")}: api.example.com/orders`}
              value={filter.route}
              keep={keep("route")}
            />
            <form action="" key={filter.request_id} className="w-full sm:w-72">
              {Object.entries(keep("request_id")).map(([k, v]) =>
                v ? <input key={k} type="hidden" name={k} value={v} /> : null
              )}
              <Input
                name="request_id"
                aria-label={t("traffic.requestId")}
                placeholder={t("traffic.requestId")}
                defaultValue={filter.request_id ?? ""}
                className="font-mono text-xs"
              />
            </form>
            <FilterMenu
              label={t("filter.title")}
              active={!!filter.status || !!filter.credential}
              groups={[
                {
                  label: t("traffic.status"),
                  items: [
                    {
                      label: t("traffic.allStatuses"),
                      href: link("status", undefined),
                      checked: !filter.status,
                    },
                    ...["2xx", "3xx", "4xx", "5xx"].map((s) => ({
                      label: s,
                      href: link("status", s),
                      checked: filter.status === s,
                    })),
                  ],
                },
                ...(keys.length > 0
                  ? [
                      {
                        label: t("traffic.credential"),
                        items: [
                          {
                            label: t("traffic.allCredentials"),
                            href: link("credential", undefined),
                            checked: !filter.credential,
                          },
                          ...keys.map((k) => ({
                            label: k.name,
                            href: link("credential", k.id),
                            checked: filter.credential === k.id,
                          })),
                        ],
                      },
                    ]
                  : []),
              ]}
            />
            {filtered && (
              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href="?" />}
              >
                <XIcon data-icon="inline-start" />
                {t("traffic.reset")}
              </Button>
            )}
          </>
        }
        columns={[
          t("traffic.at"),
          t("traffic.status"),
          t("traffic.request"),
          { label: t("traffic.duration"), align: "right" },
          t("traffic.caller"),
          t("traffic.client"),
          t("traffic.upstream"),
          t("traffic.requestId"),
        ]}
        empty={t("traffic.empty")}
        emptyIcon={ScrollTextIcon}
        rows={entries.map((e) => ({
          key: e.request_id,
          cells: [
            <span key="t" className="whitespace-nowrap tabular-nums">
              {date.format(new Date(e.at))}
            </span>,
            <StatusBadge
              key="s"
              tone={STATUS_TONE[Math.floor(e.status / 100)] ?? "neutral"}
              className="tabular-nums"
            >
              {e.status}
            </StatusBadge>,
            <span key="r" className="text-xs whitespace-nowrap">
              <span className="text-muted-foreground">{e.method}</span>{" "}
              <code className="font-mono">{e.route}</code>
            </span>,
            `${ms.format(e.duration_us / 1000)} ms`,
            e.credential ? (
              <span key="c" className="flex flex-col">
                {e.auth === "api_key" && keyName.has(e.credential) && (
                  <span>{keyName.get(e.credential)}</span>
                )}
                <code className="font-mono text-xs text-muted-foreground">
                  {e.credential}
                </code>
              </span>
            ) : (
              <span key="c" className="text-muted-foreground">
                {t("traffic.none")}
              </span>
            ),
            <code key="n" className="font-mono text-xs">
              {e.client}
            </code>,
            e.upstream ? (
              <code key="u" className="font-mono text-xs">
                {e.upstream}
              </code>
            ) : (
              "–"
            ),
            <Link
              key="i"
              href={link("request_id", e.request_id)}
              className="font-mono text-xs text-muted-foreground underline-offset-4 hover:underline"
              title={e.request_id}
            >
              {e.request_id.slice(-12)}
            </Link>,
          ],
        }))}
        footer={
          entries.length === PAGE && (
            <Button
              variant="outline"
              className="self-start"
              nativeButton={false}
              render={<Link href={`?${older}`} />}
            >
              {t("traffic.older")}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          )
        }
      />
    </>
  )
}
